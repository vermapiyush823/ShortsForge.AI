import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Topic, Script } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';
import { getLLMProvider, generateLLM } from '@/lib/providers/registry';
import { parseLLMJson } from '@/lib/llm-utils';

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

    const { id: videoId } = await params;
    const body = await request.json();
    const { style = 'punchy', target_seconds = 45 } = body;

    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    const topic = await Topic.findById(video.topicId);
    if (!topic) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Topic not found.' } },
        { status: 404 }
      );
    }

    const llm = getLLMProvider();
    if (!llm) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'No LLM provider configured.' } },
        { status: 503 }
      );
    }

    let result;
    try {
      ({ result } = await generateLLM({
        systemPrompt: `You are a scriptwriter for faceless short-form video Shorts. Write for spoken narration, ${target_seconds} seconds. Start with a 1-line hook that creates curiosity; end with a clear CTA. No on-screen presenter references. Voice: ${style}. Plain language (grade <= 7). Return valid JSON only.`,
        userPrompt: `Topic: "${topic.title}". Keywords: ${topic.keywords.join(', ')}. Return JSON only: {"hook": "...", "body": "...", "cta": "...", "est_duration_sec": number}`,
        temperature: 0.7,
      }));
    } catch (err) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }

    let parsed: { hook: string; body: string; cta: string; est_duration_sec: number };
    try {
      parsed = parseLLMJson(result.content);
    } catch {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'Failed to parse LLM response.' } },
        { status: 500 }
      );
    }

    const fullBody = `${parsed.hook}\n\n${parsed.body}\n\n${parsed.cta}`;
    const wordCount = fullBody.split(/\s+/).length;
    const estDuration = parsed.est_duration_sec || Math.round((wordCount / 150) * 60);

    const existingScript = await Script.findOne({ videoId, topicId: topic._id });
    const version = existingScript ? existingScript.version + 1 : 1;

    const script = await Script.create({
      videoId,
      topicId: topic._id,
      style,
      body: fullBody,
      estDurationSec: estDuration,
      version,
      status: 'draft',
    });

    video.scriptId = script._id;
    video.status = 'GENERATING';
    await video.save();

    return NextResponse.json({ script: script.toJSON() });
  } catch (error: unknown) {
    console.error('Script generation error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
