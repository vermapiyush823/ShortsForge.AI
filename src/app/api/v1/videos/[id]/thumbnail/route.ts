import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Asset, SEOMetadata, Topic } from '@/models/index';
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

    const stockProvider = getStockProvider();
    if (!stockProvider) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'No stock media provider configured (requires PEXELS_API_KEY).' } },
        { status: 503 }
      );
    }

    const seo = await SEOMetadata.findOne({ videoId: video._id });
    const topic = video.topicId ? await Topic.findById(video.topicId) : null;
    const query = seo?.title || topic?.title || video.title || 'faceless short video';

    let result;
    let providerName;
    try {
      ({ result, providerName } = await searchStockMedia({
        query,
        orientation: 'landscape',
        kind: 'image',
      }));
    } catch (err) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }

    const storageDir = path.join(process.cwd(), 'storage', 'assets');
    await fs.mkdir(storageDir, { recursive: true });

    const filename = `thumbnail-${videoId}-${Date.now()}.jpg`;
    const filePath = path.join(storageDir, filename);
    await fs.writeFile(filePath, result.buffer);

    const asset = await Asset.create({
      channelId: video.channelId,
      type: 'thumbnail',
      provider: providerName,
      storageKey: filename,
      mime: result.mime,
      width: result.width,
      height: result.height,
      sizeBytes: result.buffer.length,
    });

    video.thumbnailAssetId = asset._id;
    await video.save();

    return NextResponse.json({ asset: asset.toJSON() });
  } catch (error: unknown) {
    console.error('Thumbnail generation error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
