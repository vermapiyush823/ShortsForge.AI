import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Script, Voice, Asset } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';
import { getTTSProvider, synthesizeTTS } from '@/lib/providers/registry';
import fs from 'fs/promises';
import path from 'path';
import { probe } from '@/lib/ffmpeg';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const body = await request.json().catch(() => ({}));
    const { voice_id = 'rachel', speed = 1.0, emotion } = body;

    const video = await Video.findById(videoId);
    if (!video || !video.scriptId) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video or script not found.' } },
        { status: 404 }
      );
    }

    const script = await Script.findById(video.scriptId);
    if (!script) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Script not found.' } },
        { status: 404 }
      );
    }

    const tts = getTTSProvider();
    if (!tts) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'No TTS provider configured.' } },
        { status: 503 }
      );
    }

    let result;
    let providerName;
    try {
      ({ result, providerName } = await synthesizeTTS({
        text: script.body,
        voiceId: voice_id,
        speed,
        emotion,
      }));
    } catch (err) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }

    const storageDir = path.join(process.cwd(), 'storage', 'assets');
    await fs.mkdir(storageDir, { recursive: true });
    const filename = `voice-${videoId}-${Date.now()}.mp3`;
    const filePath = path.join(storageDir, filename);
    await fs.writeFile(filePath, result.audioBuffer);

    // Measure real duration from the encoded file rather than trusting the
    // provider's word-count estimate — scene/caption timing alignment depends on it.
    let durationSec = Math.round(result.durationMs / 1000);
    try {
      const info = await probe(filePath);
      if (info.durationSec > 0) durationSec = info.durationSec;
    } catch {
      // fall back to the estimate if ffprobe can't read the file
    }

    const asset = await Asset.create({
      channelId: video.channelId,
      type: 'audio',
      provider: providerName,
      storageKey: filename,
      mime: 'audio/mpeg',
      durationMs: Math.round(durationSec * 1000),
      sizeBytes: result.audioBuffer.length,
    });

    const voice = await Voice.create({
      scriptId: script._id,
      videoId: video._id,
      provider: providerName,
      voiceName: voice_id,
      speed,
      emotion: emotion || null,
      audioAssetId: asset._id,
      durationSec,
      status: 'completed',
    });

    video.voiceId = voice._id;
    await video.save();

    return NextResponse.json({ voice: voice.toJSON(), audioFile: `/api/v1/assets/${filename}` });
  } catch (error: unknown) {
    console.error('Voice generation error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
