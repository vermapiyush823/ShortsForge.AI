import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Script, Topic, FactCheck, SEOMetadata, Asset } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';

export async function GET(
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

    const [topic, script, factChecks, seo, finalAsset] = await Promise.all([
      video.topicId ? Topic.findById(video.topicId) : null,
      video.scriptId ? Script.findById(video.scriptId) : null,
      video.scriptId ? FactCheck.find({ scriptId: video.scriptId }) : [],
      SEOMetadata.findOne({ videoId }),
      video.finalAssetId ? Asset.findById(video.finalAssetId) : null,
    ]);

    const finalVideoUrl = finalAsset ? `/api/v1/assets/${finalAsset.storageKey}` : null;

    return NextResponse.json({
      video: video.toJSON(),
      topic: topic?.toJSON() || null,
      script: script?.toJSON() || null,
      factChecks: factChecks.map((fc) => fc.toJSON()),
      seo: seo?.toJSON() || null,
      finalVideoUrl,
    });
  } catch (error: unknown) {
    console.error('Video get error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
