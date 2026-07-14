import { ProviderError, type LLMProvider, type TTSProvider, type StockMediaProvider, type LLMRequest, type LLMResponse, type TTSRequest, type TTSResponse, type StockMediaRequest, type StockMediaResponse } from './base';
import { OpenAILLMProvider } from './llm/openai';
import { GeminiLLMProvider } from './llm/gemini';
import { NvidiaLLMProvider } from './llm/nvidia';
import { EdgeTTSProvider } from './tts/edge-tts';
import { PexelsStockProvider } from './stock/pexels';

let llmProviders: LLMProvider[] | null = null;
let ttsProviders: TTSProvider[] | null = null;
let stockProviders: StockMediaProvider[] | null = null;

function getLLMProviders(): LLMProvider[] {
  if (!llmProviders) {
    llmProviders = [];
    // NVIDIA's free tier (40 req/min) is far more generous than Gemini's (20 req/day),
    // so it goes first when configured — Gemini and OpenAI remain as fallbacks.
    if (process.env.NVIDIA_API_KEY) {
      llmProviders.push(new NvidiaLLMProvider());
    }
    if (process.env.GEMINI_API_KEY) {
      llmProviders.push(new GeminiLLMProvider());
    }
    if (process.env.OPENAI_API_KEY) {
      llmProviders.push(new OpenAILLMProvider());
    }
  }
  return llmProviders;
}

function getTTSProviders(): TTSProvider[] {
  if (!ttsProviders) {
    ttsProviders = [new EdgeTTSProvider()];
  }
  return ttsProviders;
}

function getStockProviders(): StockMediaProvider[] {
  if (!stockProviders) {
    stockProviders = [];
    if (process.env.PEXELS_API_KEY) {
      stockProviders.push(new PexelsStockProvider());
    }
  }
  return stockProviders;
}

export function getLLMProvider(): LLMProvider | null {
  const providers = getLLMProviders();
  return providers.length > 0 ? providers[0] : null;
}

export function getTTSProvider(): TTSProvider | null {
  const providers = getTTSProviders();
  return providers.length > 0 ? providers[0] : null;
}

export function getStockProvider(): StockMediaProvider | null {
  const providers = getStockProviders();
  return providers.length > 0 ? providers[0] : null;
}

// --- Retry + fallback orchestration ---
//
// A single provider call can fail transiently (rate limit, 5xx, network blip).
// Rather than surfacing that straight to the creator, retry with backoff, and
// if a provider is exhausted, fall over to the next configured provider for
// that capability before giving up.

function isRetryableStatus(status?: number): boolean {
  return status === undefined || status === 429 || status >= 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ProviderOutcome<R> {
  result: R;
  providerName: string;
}

async function withRetryAndFallback<P extends { name: string }, R>(
  providers: P[],
  call: (provider: P) => Promise<R>,
  opts: { retriesPerProvider?: number; baseDelayMs?: number } = {}
): Promise<ProviderOutcome<R>> {
  if (providers.length === 0) {
    throw new ProviderError('No provider configured for this capability.');
  }

  const retries = opts.retriesPerProvider ?? 2;
  const baseDelayMs = opts.baseDelayMs ?? 600;
  let lastError: unknown;

  for (const provider of providers) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return { result: await call(provider), providerName: provider.name };
      } catch (err) {
        lastError = err;
        const status = err instanceof ProviderError ? err.status : undefined;
        if (!isRetryableStatus(status)) break; // fatal for this provider — try the next one
        if (attempt < retries) {
          await sleep(baseDelayMs * 2 ** attempt + Math.random() * 200);
        }
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All providers failed.');
}

export function generateLLM(request: LLMRequest): Promise<ProviderOutcome<LLMResponse>> {
  return withRetryAndFallback(getLLMProviders(), (p) => p.generate(request));
}

export function synthesizeTTS(request: TTSRequest): Promise<ProviderOutcome<TTSResponse>> {
  return withRetryAndFallback(getTTSProviders(), (p) => p.synthesize(request));
}

export function searchStockMedia(request: StockMediaRequest): Promise<ProviderOutcome<StockMediaResponse>> {
  return withRetryAndFallback(getStockProviders(), (p) => p.search(request));
}
