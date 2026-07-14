import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import { Analytics, Video } from '@/models/index';
import Channel from '@/models/Channel';
import { getCurrentUser } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    await dbConnect();

    const authPayload = await getCurrentUser(request);
    if (!authPayload) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const channelId = searchParams.get('channel_id');
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const userChannels = await Channel.find({ userId: authPayload.sub });
    const channelIds: mongoose.Types.ObjectId[] = userChannels.map(
      (c) => c._id as mongoose.Types.ObjectId
    );

    const query: Record<string, unknown> = {};
    if (channelId) {
      query.channelId = channelId;
    }

    if (from || to) {
      query.date = {};
      if (from) (query.date as Record<string, string>).$gte = from;
      if (to) (query.date as Record<string, string>).$lte = to;
    }

    const analytics = await Analytics.find(query).sort({ date: -1 }).limit(100);

    const topVideos = await Video.find({ channelId: { $in: channelIds }, status: 'PUBLISHED' })
      .sort({ updatedAt: -1 })
      .limit(5);

    return NextResponse.json({
      items: analytics.map((a) => a.toJSON()),
      topVideos: topVideos.map((v) => ({
        id: v._id.toString(),
        title: v.title || 'Untitled',
        channelId: v.channelId.toString(),
      })),
    });
  } catch (error: unknown) {
    console.error('Analytics error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
