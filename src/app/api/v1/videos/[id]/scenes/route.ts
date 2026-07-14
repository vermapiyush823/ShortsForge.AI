import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { Video, Script, Scene } from '@/models/index';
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

    // Delete old scenes
    await Scene.deleteMany({ videoId: video._id });

    let result;
    try {
      ({ result } = await generateLLM({
        systemPrompt: `You are a scene planner for short-form vertical video (9:16). Break a script into 3-6 timed scenes. Each scene's visual_prompt must be a short, literal stock-footage SEARCH QUERY (2-5 concrete keywords describing a real thing a camera could film — e.g. "laptop typing code closeup", "city skyline sunset drone") — not a stylistic or generative-art description, since it will be used to search a stock video/photo library, not to generate an image. Return valid JSON only.`,
        userPrompt: `Script (${script.estDurationSec}s total): "${script.body}"\n\nReturn JSON array: [{"sequence_no": 1, "text_segment": "...", "start_ms": 0, "end_ms": 8000, "visual_prompt": "short literal stock search keywords"}]`,
        temperature: 0.5,
      }));
    } catch (err) {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: (err as Error).message, retryable: true } },
        { status: 502 }
      );
    }

    let scenes: Array<{
      sequence_no: number;
      text_segment: string;
      start_ms: number;
      end_ms: number;
      visual_prompt: string;
    }>;
    try {
      scenes = parseLLMJson(result.content);
    } catch {
      return NextResponse.json(
        { error: { code: 'PROVIDER_ERROR', message: 'Failed to parse LLM response.' } },
        { status: 500 }
      );
    }

    const savedScenes = await Scene.insertMany(
      scenes.map((s) => ({
        scriptId: script._id,
        videoId: video._id,
        sequenceNo: s.sequence_no,
        textSegment: s.text_segment,
        startMs: s.start_ms,
        endMs: s.end_ms,
        visualPrompt: s.visual_prompt,
        visualType: 'stock' as const,
        status: 'pending' as const,
      }))
    );

    return NextResponse.json({
      items: savedScenes.map((s) => s.toJSON()),
    });
  } catch (error: unknown) {
    console.error('Scene planning error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
