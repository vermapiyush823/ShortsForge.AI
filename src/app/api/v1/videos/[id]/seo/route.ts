import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Topic, Script, SEOMetadata } from '@/models/index';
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
    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    const topic = await Topic.findById(video.topicId);
    const script = video.scriptId ? await Script.findById(video.scriptId) : null;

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
        systemPrompt: `You are an SEO specialist for YouTube Shorts, TikTok, and Instagram Reels. Generate optimized metadata for maximum reach. Return valid JSON only.`,
        userPrompt: `Topic: "${topic?.title || video.title || 'Unknown'}"\nKeywords: ${topic?.keywords?.join(', ') || 'none'}\nScript preview: "${script?.body?.slice(0, 200) || 'N/A'}..."\n\nReturn JSON: {"title": "...(max 100 chars)", "description": "...(max 500 chars)", "hashtags": ["...", "..."], "tags": ["...", "..."]}`,
        temperature: 0.5,
      }));
    } catch (err) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }

    let parsed: { title: string; description: string; hashtags: string[]; tags: string[] };
    try {
      parsed = parseLLMJson(result.content);
    } catch {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'Failed to parse LLM response.' } },
        { status: 500 }
      );
    }

    // Upsert SEO metadata
    await SEOMetadata.findOneAndDelete({ videoId });
    const seo = await SEOMetadata.create({
      videoId,
      title: parsed.title.slice(0, 100),
      description: parsed.description.slice(0, 500),
      hashtags: parsed.hashtags || [],
      tags: parsed.tags || [],
    });

    return NextResponse.json({ seo: seo.toJSON() });
  } catch (error: unknown) {
    console.error('SEO generation error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
