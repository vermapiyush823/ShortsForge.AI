import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { AIProvider } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    await dbConnect();
    const authPayload = await getCurrentUser(request);
    if (!authPayload || authPayload.role !== 'admin') {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Admin access required.' } },
        { status: 403 }
      );
    }

    const providers = await AIProvider.find().sort({ kind: 1, priority: 1 });
    return NextResponse.json({ items: providers.map((p) => p.toJSON()) });
  } catch (error: unknown) {
    console.error('Providers list error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await dbConnect();
    const authPayload = await getCurrentUser(request);
    if (!authPayload || authPayload.role !== 'admin') {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Admin access required.' } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { id, enabled, priority } = body;

    if (!id) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Provider ID required.' } },
        { status: 400 }
      );
    }

    const update: Record<string, unknown> = {};
    if (typeof enabled === 'boolean') update.enabled = enabled;
    if (typeof priority === 'number') update.priority = priority;

    const provider = await AIProvider.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!provider) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Provider not found.' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ provider: provider.toJSON() });
  } catch (error: unknown) {
    console.error('Provider update error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
