import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Scene, Asset } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';
import { getStockProvider, searchStockMedia } from '@/lib/providers/registry';
import path from 'path';
import fs from 'fs/promises';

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
    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    const scenes = await Scene.find({ videoId: video._id }).sort({ sequenceNo: 1 });
    if (!scenes.length) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'No scenes found. Run scene planning first.' } },
        { status: 404 }
      );
    }

    const stockProvider = getStockProvider();
    if (!stockProvider) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'No stock media provider configured (requires PEXELS_API_KEY).' } },
        { status: 503 }
      );
    }

    const storageDir = path.join(process.cwd(), 'storage', 'assets');
    await fs.mkdir(storageDir, { recursive: true });

    const results = [];

    for (const scene of scenes) {
      if (scene.status === 'completed' && scene.assetId) {
        const existingAsset = await Asset.findById(scene.assetId);
        const existingFileOk = existingAsset
          ? await fs.access(path.join(storageDir, existingAsset.storageKey)).then(() => true).catch(() => false)
          : false;
        if (existingFileOk) {
          results.push({ sceneId: scene._id, assetId: scene.assetId, status: 'skipped' });
          continue;
        }
        // The DB says this scene is done but its file is gone (e.g. lost between write and
        // now) — fall through and re-fetch instead of leaving it permanently broken.
        console.warn(`Scene ${scene.sequenceNo} marked completed but its asset file is missing — refetching.`);
      }

      try {
        const { result, providerName } = await searchStockMedia({
          query: scene.visualPrompt,
          orientation: 'portrait',
        });

        const ext = result.kind === 'video' ? 'mp4' : 'jpg';
        const filename = `visual-${videoId}-${scene.sequenceNo}-${Date.now()}.${ext}`;
        const filePath = path.join(storageDir, filename);
        await fs.writeFile(filePath, result.buffer);

        const asset = await Asset.create({
          channelId: video.channelId,
          type: result.kind === 'video' ? 'video' : 'image',
          provider: providerName,
          storageKey: filename,
          mime: result.mime,
          width: result.width,
          height: result.height,
          sizeBytes: result.buffer.length,
        });

        scene.assetId = asset._id;
        scene.status = 'completed';
        await scene.save();

        results.push({ sceneId: scene._id, assetId: asset._id.toString(), status: 'completed' });
      } catch (err) {
        console.error(`Visual search failed for scene ${scene.sequenceNo}:`, err);
        scene.status = 'failed';
        await scene.save();
        results.push({ sceneId: scene._id, status: 'failed', error: (err as Error).message });
      }
    }

    return NextResponse.json({ results });
  } catch (error: unknown) {
    console.error('Visual search error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
