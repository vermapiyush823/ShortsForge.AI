import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Channel from '@/models/Channel';
import User from '@/models/User';
import { runDigestForChannel } from '@/lib/digest';

/**
 * Fires on a schedule (see vercel.json): picks a fresh topic, runs the full production
 * pipeline, and emails each active channel's owner once their video is ready for review.
 * Not user-authenticated — protected by CRON_SECRET instead, per Vercel's cron convention.
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized.' } }, { status: 401 });
  }

  await dbConnect();

  const origin = new URL(request.url).origin;
  const channels = await Channel.find({ status: 'active' });

  const results: Array<{ channelId: string; ok: boolean; error?: string }> = [];

  for (const channel of channels) {
    try {
      const user = await User.findById(channel.userId);
      if (!user?.email) {
        results.push({ channelId: channel._id.toString(), ok: false, error: 'No email on file for owner.' });
        continue;
      }
      await runDigestForChannel(
        channel,
        { id: user._id.toString(), role: user.role, email: user.email },
        origin
      );
      results.push({ channelId: channel._id.toString(), ok: true });
    } catch (err) {
      console.error(`Digest failed for channel ${channel._id.toString()}:`, err);
      results.push({ channelId: channel._id.toString(), ok: false, error: (err as Error).message });
    }
  }

  return NextResponse.json({ processed: results.length, results });
}
