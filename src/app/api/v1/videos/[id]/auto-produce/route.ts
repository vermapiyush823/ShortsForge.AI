import { NextResponse } from 'next/server';
import type { HydratedDocument } from 'mongoose';
import dbConnect from '@/lib/db';
import { Video, Job, type IJob } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';

// Runs the full pipeline for a video in one call: script → fact-check → voice → scenes →
// visuals → captions → render → thumbnail → SEO. Each stage is the same route a user could
// trigger manually from the review screen — this just calls them in sequence server-side,
// so "Generate Video" is one action instead of clicking through seven pages.
const STAGES = ['script', 'factcheck', 'voice', 'scenes', 'visuals', 'captions', 'render', 'thumbnail', 'seo'] as const;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let job: HydratedDocument<IJob> | null = null;

  try {
    await dbConnect();

    const authHeader = request.headers.get('authorization');
    const authPayload = await getCurrentUser(request);
    if (!authPayload) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
        { status: 401 }
      );
    }

    const { id: videoId } = await params;
    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    const origin = new URL(request.url).origin;

    job = await Job.create({
      type: 'video.auto_produce',
      status: 'RUNNING',
      priority: 1,
      payload: { videoId, stage: STAGES[0] },
      relatedVideoId: video._id,
      startedAt: new Date(),
    });

    for (const stage of STAGES) {
      job.payload = { videoId, stage };
      await job.save();

      const res = await fetch(`${origin}/api/v1/videos/${videoId}/${stage}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const message = body?.error?.message || `Stage "${stage}" failed with status ${res.status}.`;

        job.status = 'FAILED';
        job.lastError = message;
        job.finishedAt = new Date();
        await job.save();

        return NextResponse.json(
          { error: { code: 'PIPELINE_FAILED', message, details: { stage }, retryable: Boolean(body?.error?.retryable) } },
          { status: res.status >= 400 && res.status < 600 ? res.status : 502 }
        );
      }
    }

    job.status = 'SUCCEEDED';
    job.finishedAt = new Date();
    await job.save();

    const finalVideo = await Video.findById(videoId);

    return NextResponse.json({
      job_id: job._id.toString(),
      video: finalVideo?.toJSON(),
      message: 'Video produced and ready for review.',
    });
  } catch (error: unknown) {
    console.error('Auto-produce error:', error);
    if (job) {
      job.status = 'FAILED';
      job.lastError = error instanceof Error ? error.message : 'Unknown error';
      job.finishedAt = new Date();
      await job.save().catch(() => undefined);
    }
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
