import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { APIKey } from '@/models/index';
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

    const keys = await APIKey.find().populate('providerId').sort({ createdAt: -1 });
    return NextResponse.json({
      items: keys.map((k) => k.toJSON()),
    });
  } catch (error: unknown) {
    console.error('Keys list error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
