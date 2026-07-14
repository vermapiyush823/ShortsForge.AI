import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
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

    const channels = await Channel.find({ userId: authPayload.sub }).sort({ updatedAt: -1 });

    return NextResponse.json({ items: channels.map((c) => c.toJSON()) });
  } catch (error: unknown) {
    console.error('Channels list error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();

    const authPayload = await getCurrentUser(request);
    if (!authPayload) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { name, niche, description } = body;

    if (!name || !niche) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Name and niche are required.' } },
        { status: 400 }
      );
    }

    const channel = await Channel.create({
      userId: authPayload.sub,
      name,
      niche,
      description: description || '',
    });

    return NextResponse.json(
      { status: 'success', channel: channel.toJSON() },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error('Channel create error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
