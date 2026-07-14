import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Topic } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';
import { getLLMProvider } from '@/lib/providers/registry';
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

    const { id: channelId } = await params;
    const body = await request.json().catch(() => ({}));
    const count = body.count || 5;

    // Fetch channel to get niche
    const { default: Channel } = await import('@/models/Channel');
    const channel = await Channel.findOne({ _id: channelId, userId: authPayload.sub });
    if (!channel) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Channel not found.' } },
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

    const result = await llm.generate({
      systemPrompt: `You are a content strategist for faceless short-form video channels. Generate engaging topic ideas that perform well on YouTube Shorts, TikTok, and Instagram Reels. Return valid JSON only.`,
      userPrompt: `Generate ${count} topic ideas for a channel in the "${channel.niche}" niche. Each topic should have a title, keywords array, and a relevance score (0-100). Return as a JSON array: [{"title": "...", "keywords": ["..."], "score": 85}]`,
      temperature: 0.8,
    });

    let topics: Array<{ title: string; keywords: string[]; score: number }>;
    try {
      topics = parseLLMJson(result.content);
    } catch {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'Failed to parse LLM response.' } },
        { status: 500 }
      );
    }

    const savedTopics = await Topic.insertMany(
      topics.map((t) => ({
        channelId: channelId,
        title: t.title,
        keywords: t.keywords || [],
        score: t.score || 0,
        status: 'suggested' as const,
      }))
    );

    return NextResponse.json({
      items: savedTopics.map((t) => t.toJSON()),
    });
  } catch (error: unknown) {
    console.error('Topic generation error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
