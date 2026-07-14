import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Channel from '@/models/Channel';
import { Video, Upload } from '@/models/index';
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

    const userId = authPayload.sub;

    const channels = await Channel.find({ userId });
    const channelIds = channels.map((c) => c._id);

    const [totalChannels, videosPendingReview, videosPublished30d, videosInPipeline] =
      await Promise.all([
        Channel.countDocuments({ userId }),
        Video.countDocuments({ channelId: { $in: channelIds }, status: 'PENDING_REVIEW' }),
        Video.countDocuments({
          channelId: { $in: channelIds },
          status: 'PUBLISHED',
          updatedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        }),
        Video.find({ channelId: { $in: channelIds }, status: { $in: ['DRAFT', 'GENERATING', 'PENDING_REVIEW'] } })
          .populate('channelId', 'name')
          .sort({ updatedAt: -1 })
          .limit(10),
      ]);

    const scheduledUploads = await Upload.countDocuments({
      channelId: { $in: channelIds },
      status: 'SCHEDULED',
    });

    return NextResponse.json({
      kpis: {
        totalChannels,
        videosPendingReview,
        videosPublished30d,
        scheduledUploads,
      },
      inProgress: videosInPipeline.map((v) => ({
        id: v._id.toString(),
        title: v.title || 'Untitled',
        channel: (v.channelId as unknown as { name: string })?.name || 'Unknown',
        status: v.status,
        updatedAt: v.updatedAt,
      })),
    });
  } catch (error: unknown) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
