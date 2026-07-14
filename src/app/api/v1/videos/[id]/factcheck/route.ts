import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Script, FactCheck } from '@/models/index';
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
    if (!video || !video.scriptId) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video or script not found.' } },
        { status: 404 }
      );
    }

    const script = await Script.findById(video.scriptId);
    if (!script) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Script not found.' } },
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

    // Delete old fact checks
    await FactCheck.deleteMany({ scriptId: script._id });

    let result;
    try {
      ({ result } = await generateLLM({
        systemPrompt: `You are a meticulous fact-checker. Extract atomic factual claims from the script. For each, judge verified | review | unsupported with confidence 0-1 and cite sources when confident. Return valid JSON only.`,
        userPrompt: `Script: "${script.body}"\n\nReturn JSON array: [{"claim": "...", "verdict": "verified|review|unsupported", "confidence": 0.9, "sources": [{"title": "...", "url": "..."}]}]`,
        temperature: 0.2,
      }));
    } catch (err) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }

    let claims: Array<{
      claim: string;
      verdict: string;
      confidence: number;
      sources?: Array<{ title: string; url: string }>;
    }>;
    try {
      claims = parseLLMJson(result.content);
    } catch {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'Failed to parse LLM response.' } },
        { status: 500 }
      );
    }

    const factChecks = await FactCheck.insertMany(
      claims.map((c) => ({
        scriptId: script._id,
        claim: c.claim,
        verdict: c.verdict as 'verified' | 'review' | 'unsupported',
        confidence: c.confidence,
        sources: c.sources || [],
      }))
    );

    return NextResponse.json({
      items: factChecks.map((fc) => fc.toJSON()),
    });
  } catch (error: unknown) {
    console.error('Fact check error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
