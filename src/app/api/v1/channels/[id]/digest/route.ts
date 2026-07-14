import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Channel from '@/models/Channel';
import User from '@/models/User';
import { getCurrentUser } from '@/lib/auth';
import { runDigestForChannel } from '@/lib/digest';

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

    const { id: channelId } = await params;
    const channel = await Channel.findOne({ _id: channelId, userId: authPayload.sub });
    if (!channel) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Channel not found.' } },
        { status: 404 }
      );
    }

    const user = await User.findById(authPayload.sub);
    if (!user?.email) {
      return NextResponse.json(
        { error: { code: 'INVALID_STATE', message: 'No email address on file for this account.' } },
        { status: 400 }
      );
    }

    const origin = new URL(request.url).origin;

    try {
      const result = await runDigestForChannel(
        channel,
        { id: user._id.toString(), role: user.role, email: user.email },
        origin
      );
      return NextResponse.json(result);
    } catch (err) {
      console.error('Digest generation error:', err);
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }
  } catch (error: unknown) {
    console.error('Digest error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
