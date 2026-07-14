import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Job } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';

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
    const body = await request.json();
    const { platform = 'youtube', scheduled_at, visibility = 'public' } = body;

    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    if (video.status !== 'APPROVED') {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'Video must be APPROVED before uploading.' } },
        { status: 400 }
      );
    }

    const { Upload } = await import('@/models/index');

    const upload = await Upload.create({
      videoId,
      channelId: video.channelId,
      platform,
      scheduledAt: scheduled_at || null,
      visibility,
      status: scheduled_at ? 'SCHEDULED' : 'UPLOADING',
    });

    // Create an upload job
    await Job.create({
      type: 'video.upload',
      status: 'QUEUED',
      priority: 1,
      payload: {
        videoId: videoId,
        uploadId: upload._id.toString(),
        platform,
        scheduledAt: scheduled_at || null,
      },
      relatedVideoId: video._id,
    });

    video.status = 'SCHEDULED';
    await video.save();

    return NextResponse.json({ upload: upload.toJSON() });
  } catch (error: unknown) {
    console.error('Upload create error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
