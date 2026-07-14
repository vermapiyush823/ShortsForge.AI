import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video } from '@/models/index';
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
    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    if (video.status !== 'PENDING_REVIEW') {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'Video must be in PENDING_REVIEW status to approve.' } },
        { status: 400 }
      );
    }

    video.status = 'APPROVED';
    video.approvedBy = new (await import('mongoose')).default.Types.ObjectId(authPayload.sub);
    video.approvedAt = new Date();
    await video.save();

    return NextResponse.json({ video: video.toJSON() });
  } catch (error: unknown) {
    console.error('Video approve error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
