import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Script, Asset } from '@/models/index';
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
    const body = await request.json().catch(() => ({}));
    const { style = 'default' } = body;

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

    let result;
    let providerName;
    try {
      ({ result, providerName } = await generateLLM({
        systemPrompt: `You are a caption generator for short-form vertical video. Generate word-level timed captions with keyword emphasis. Return valid JSON only. Keep output compact — use abbreviated keys if needed.`,
        userPrompt: `Script: "${script.body}"\nDuration: ${script.estDurationSec}s\nCaption style: ${style}\n\nGroup words into short phrases (2-5 words each) with start/end timestamps. Return JSON: {"phrases": [{"text": "Here are", "start_ms": 0, "end_ms": 800, "keywords": ["three"]}], "style": {"font": "Montserrat", "highlight_color": "#FFD700", "position": "bottom"}}`,
        temperature: 0.3,
        maxTokens: 8192,
      }));
    } catch (err) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }

    let parsed: { phrases: Array<{ text: string; start_ms: number; end_ms: number; keywords?: string[] }>; style?: Record<string, unknown> };
    try {
      parsed = parseLLMJson(result.content);
    } catch (parseErr) {
      console.error('Caption JSON parse failed. Raw LLM output:', result.content, parseErr);
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'Failed to parse LLM response.' } },
        { status: 500 }
      );
    }

    const asset = await Asset.create({
      channelId: video.channelId,
      type: 'subtitle',
      provider: providerName,
      storageKey: `captions-${videoId}-${Date.now()}.json`,
      mime: 'application/json',
      sizeBytes: JSON.stringify(parsed).length,
      meta: { phrases: parsed.phrases, style: parsed.style || {} },
    });

    // Persist the actual JSON alongside the Asset record so the render step can read it back.
    const fs = await import('fs/promises');
    const path = await import('path');
    const storageDir = path.join(process.cwd(), 'storage', 'assets');
    await fs.mkdir(storageDir, { recursive: true });
    await fs.writeFile(path.join(storageDir, asset.storageKey), JSON.stringify(parsed));

    video.captionsAssetId = asset._id;
    await video.save();

    return NextResponse.json({ captions: parsed, assetId: asset._id.toString() });
  } catch (error: unknown) {
    console.error('Caption generation error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
