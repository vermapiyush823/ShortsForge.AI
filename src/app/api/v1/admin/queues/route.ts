import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Job } from '@/models/index';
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

    const [queued, running, succeeded, failed, deadLetter] = await Promise.all([
      Job.countDocuments({ status: 'QUEUED' }),
      Job.countDocuments({ status: 'RUNNING' }),
      Job.countDocuments({ status: 'SUCCEEDED' }),
      Job.countDocuments({ status: 'FAILED' }),
      Job.countDocuments({ status: 'DEAD_LETTER' }),
    ]);

    return NextResponse.json({
      queues: { queued, running, succeeded, failed, deadLetter },
    });
  } catch (error: unknown) {
    console.error('Queues error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
