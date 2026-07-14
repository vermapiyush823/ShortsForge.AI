import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Topic, Video } from '@/models/index';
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

    const { id: topicId } = await params;
    const topic = await Topic.findById(topicId);
    if (!topic) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Topic not found.' } },
        { status: 404 }
      );
    }

    topic.status = 'accepted';
    await topic.save();

    const video = await Video.create({
      channelId: topic.channelId,
      topicId: topic._id,
      title: topic.title,
      status: 'DRAFT',
    });

    return NextResponse.json({
      video: video.toJSON(),
      topic: topic.toJSON(),
    });
  } catch (error: unknown) {
    console.error('Topic accept error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
