import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import type { HydratedDocument } from 'mongoose';
import dbConnect from '@/lib/db';
import { Video, Job, Asset, Voice, Scene, type IJob } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';
import {
  runFFmpeg,
  probe,
  makeTempDir,
  cleanupTempDir,
  writeConcatList,
  writeSrtFile,
  escapeFilterPath,
  FFmpegError,
  type CaptionPhrase,
} from '@/lib/ffmpeg';

const TARGET_WIDTH = 1080;
const TARGET_HEIGHT = 1920;
const TARGET_FPS = 30;
// Scene/caption timings come from an LLM estimate; allow real narration length
// some slack before rejecting the render outright.
const MAX_DURATION_SEC = 75;
const MIN_DURATION_SEC = 3;

const assetPath = (storageKey: string) => path.join(process.cwd(), 'storage', 'assets', storageKey);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let job: HydratedDocument<IJob> | null = null;
  let tempDir: string | null = null;

  try {
    await dbConnect();

    const authPayload = await getCurrentUser(request);
    if (!authPayload) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
        { status: 401 }
      );
    }

    const { id: videoId } = await params;
    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    // --- Preconditions: narration + every scene must have a completed visual ---
    if (!video.voiceId) {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'Generate voice narration before rendering.' } },
        { status: 400 }
      );
    }
    const voice = await Voice.findById(video.voiceId);
    if (!voice || !voice.audioAssetId) {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'Narration audio is missing or incomplete.' } },
        { status: 400 }
      );
    }
    const narrationAsset = await Asset.findById(voice.audioAssetId);
    if (!narrationAsset) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Narration audio asset not found.' } },
        { status: 404 }
      );
    }
    const narrationFileOk = await fs.access(assetPath(narrationAsset.storageKey)).then(() => true).catch(() => false);
    if (!narrationFileOk) {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'Narration audio file is missing on disk. Regenerate voice before rendering.' } },
        { status: 400 }
      );
    }

    const scenes = await Scene.find({ videoId: video._id }).sort({ sequenceNo: 1 });
    if (!scenes.length) {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'Plan scenes before rendering.' } },
        { status: 400 }
      );
    }
    const incomplete = scenes.filter((s) => !s.assetId || s.status !== 'completed');
    if (incomplete.length) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_STATE',
            message: `Scenes missing a visual: ${incomplete.map((s) => s.sequenceNo).join(', ')}.`,
          },
        },
        { status: 400 }
      );
    }

    const sceneAssetIds = scenes
      .map((s) => s.assetId)
      .filter((id): id is NonNullable<typeof id> => Boolean(id));
    const sceneAssets = await Asset.find({ _id: { $in: sceneAssetIds } });
    const assetById = new Map(sceneAssets.map((a) => [a._id.toString(), a]));

    const missingFiles: number[] = [];
    for (const scene of scenes) {
      const asset = assetById.get(scene.assetId!.toString());
      const ok = asset
        ? await fs.access(assetPath(asset.storageKey)).then(() => true).catch(() => false)
        : false;
      if (!ok) missingFiles.push(scene.sequenceNo);
    }
    if (missingFiles.length) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_STATE',
            message: `Scene visual files are missing on disk despite being marked complete: ${missingFiles.join(', ')}. Re-fetch visuals for these scenes.`,
          },
        },
        { status: 400 }
      );
    }

    let captionPhrases: CaptionPhrase[] = [];
    if (video.captionsAssetId) {
      const captionsAsset = await Asset.findById(video.captionsAssetId);
      const meta = captionsAsset?.meta as { phrases?: CaptionPhrase[] } | undefined;
      if (meta?.phrases?.length) captionPhrases = meta.phrases;
    }

    // --- Start the render job ---
    job = await Job.create({
      type: 'video.render',
      status: 'RUNNING',
      priority: 2,
      payload: { videoId },
      relatedVideoId: video._id,
      startedAt: new Date(),
    });
    video.renderJobId = job._id;
    video.status = 'RENDERING';
    await video.save();

    tempDir = await makeTempDir(videoId);

    // Real narration length (measured, not the LLM's estimate) drives the timeline.
    const narrationPath = assetPath(narrationAsset.storageKey);
    const narrationProbe = await probe(narrationPath);
    const narrationDurationSec = narrationProbe.durationSec || voice.durationSec || 45;

    const plannedTotalMs = scenes[scenes.length - 1].endMs || 1;
    const scale = (narrationDurationSec * 1000) / plannedTotalMs;

    // --- Render each scene to its own silent clip, scaled to fill the vertical frame ---
    const sceneClipPaths: string[] = [];
    for (const scene of scenes) {
      const asset = assetById.get(scene.assetId!.toString());
      if (!asset) throw new Error(`Missing asset for scene ${scene.sequenceNo}`);

      const durationSec = Math.max(0.3, ((scene.endMs - scene.startMs) * scale) / 1000);
      const clipPath = path.join(tempDir, `scene-${scene.sequenceNo}.mp4`);
      const isVideoAsset = asset.mime.startsWith('video/');
      const scaleFilter = `scale=${TARGET_WIDTH}:${TARGET_HEIGHT}:force_original_aspect_ratio=increase,crop=${TARGET_WIDTH}:${TARGET_HEIGHT},fps=${TARGET_FPS}`;

      if (isVideoAsset) {
        await runFFmpeg([
          '-stream_loop', '-1',
          '-i', assetPath(asset.storageKey),
          '-t', durationSec.toFixed(2),
          '-vf', scaleFilter,
          '-an',
          '-pix_fmt', 'yuv420p',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
          clipPath,
        ]);
      } else {
        await runFFmpeg([
          '-loop', '1',
          '-i', assetPath(asset.storageKey),
          '-t', durationSec.toFixed(2),
          '-vf', scaleFilter,
          '-pix_fmt', 'yuv420p',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
          clipPath,
        ]);
      }
      sceneClipPaths.push(clipPath);
    }

    // --- Concatenate scenes, then mix in narration with loudness normalization ---
    const concatListPath = await writeConcatList(tempDir, sceneClipPaths);
    const concatPath = path.join(tempDir, 'scenes_concat.mp4');
    await runFFmpeg(['-f', 'concat', '-safe', '0', '-i', concatListPath, '-c', 'copy', concatPath]);

    const withAudioPath = path.join(tempDir, 'with_audio.mp4');
    await runFFmpeg([
      '-i', concatPath,
      '-i', narrationPath,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'copy',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
      '-c:a', 'aac', '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      withAudioPath,
    ]);

    // --- Burn in captions if they were generated for this video ---
    let renderedPath = withAudioPath;
    if (captionPhrases.length) {
      const scaledPhrases = captionPhrases.map((p) => ({
        ...p,
        start_ms: p.start_ms * scale,
        end_ms: p.end_ms * scale,
      }));
      const srtPath = await writeSrtFile(tempDir, scaledPhrases);
      const captionedPath = path.join(tempDir, 'captioned.mp4');
      const style = "FontName=Arial,FontSize=20,PrimaryColour=&H00FFFFFF&,OutlineColour=&H00000000&,BorderStyle=1,Outline=2,Alignment=2,MarginV=90";
      await runFFmpeg([
        '-i', withAudioPath,
        '-vf', `subtitles=${escapeFilterPath(srtPath)}:force_style='${style}'`,
        '-c:a', 'copy',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        captionedPath,
      ]);
      renderedPath = captionedPath;
    }

    // --- QC: verify the output is actually a valid, in-bounds vertical Short ---
    const finalProbe = await probe(renderedPath);
    if (
      finalProbe.durationSec < MIN_DURATION_SEC ||
      finalProbe.durationSec > MAX_DURATION_SEC ||
      finalProbe.width !== TARGET_WIDTH ||
      finalProbe.height !== TARGET_HEIGHT
    ) {
      throw new Error(
        `QC failed: duration=${finalProbe.durationSec.toFixed(1)}s resolution=${finalProbe.width}x${finalProbe.height}`
      );
    }

    // --- Promote the final artifact to permanent storage ---
    const storageDir = path.join(process.cwd(), 'storage', 'assets');
    await fs.mkdir(storageDir, { recursive: true });
    const filename = `final-${videoId}-${Date.now()}.mp4`;
    const finalDest = path.join(storageDir, filename);
    await fs.copyFile(renderedPath, finalDest);
    const stat = await fs.stat(finalDest);

    const asset = await Asset.create({
      channelId: video.channelId,
      type: 'final',
      provider: 'ffmpeg',
      storageKey: filename,
      mime: 'video/mp4',
      width: finalProbe.width,
      height: finalProbe.height,
      durationMs: Math.round(finalProbe.durationSec * 1000),
      sizeBytes: stat.size,
    });

    video.finalAssetId = asset._id;
    video.status = 'PENDING_REVIEW';
    await video.save();

    job.status = 'SUCCEEDED';
    job.finishedAt = new Date();
    await job.save();

    await cleanupTempDir(tempDir);

    return NextResponse.json({
      job_id: job._id.toString(),
      status: 'PENDING_REVIEW',
      durationSec: finalProbe.durationSec,
      captioned: captionPhrases.length > 0,
      message: 'Render complete. Video is ready for review.',
    });
  } catch (error: unknown) {
    if (tempDir) await cleanupTempDir(tempDir);

    const message = error instanceof FFmpegError
      ? `${error.message}${error.stderr ? ` — ${error.stderr.slice(-500)}` : ''}`
      : error instanceof Error ? error.message : 'Unknown render error';
    console.error('Render error:', message);

    if (job) {
      job.status = 'FAILED';
      job.lastError = message.slice(0, 2000);
      job.finishedAt = new Date();
      await job.save().catch(() => undefined);

      const { id: videoId } = await params;
      await Video.findByIdAndUpdate(videoId, { status: 'FAILED' }).catch(() => undefined);
    }

    return NextResponse.json(
      {
        error: {
          code: 'RENDER_FAILED',
          message: 'Video rendering failed.',
          details: { stage: 'render', reason: message },
          retryable: true,
        },
      },
      { status: 500 }
    );
  }
}
