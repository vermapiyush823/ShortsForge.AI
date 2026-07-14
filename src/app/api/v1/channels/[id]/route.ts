import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Channel from '@/models/Channel';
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

    const { id } = await params;
    const channel = await Channel.findOne({ _id: id, userId: authPayload.sub });
    if (!channel) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Channel not found.' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ channel: channel.toJSON() });
  } catch (error: unknown) {
    console.error('Channel get error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}

export async function PATCH(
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

    const { id } = await params;
    const body = await request.json();

    const channel = await Channel.findOneAndUpdate(
      { _id: id, userId: authPayload.sub },
      { $set: body },
      { new: true, runValidators: true }
    );

    if (!channel) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Channel not found.' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ channel: channel.toJSON() });
  } catch (error: unknown) {
    console.error('Channel update error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    const { id } = await params;
    const channel = await Channel.findOneAndUpdate(
      { _id: id, userId: authPayload.sub },
      { $set: { status: 'disabled' } },
      { new: true }
    );

    if (!channel) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Channel not found.' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ status: 'success', message: 'Channel disabled.' });
  } catch (error: unknown) {
    console.error('Channel delete error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
