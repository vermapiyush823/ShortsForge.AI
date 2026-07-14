export interface LLMRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LLMResponse {
  content: string;
  tokensUsed: number;
  model: string;
}

export interface TTSRequest {
  text: string;
  voiceId: string;
  speed?: number;
  emotion?: string;
}

export interface TTSResponse {
  audioBuffer: Buffer;
  durationMs: number;
  model: string;
}

export interface StockMediaRequest {
  query: string;
  orientation: 'portrait' | 'landscape' | 'square';
  /** Restrict to a specific media kind — e.g. thumbnails must be a static image, never a video file. */
  kind?: 'image' | 'video';
}

export interface StockMediaResponse {
  buffer: Buffer;
  mime: string;
  kind: 'image' | 'video';
  width?: number;
  height?: number;
}

export class ProviderError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = 'ProviderError';
  }
}

export interface LLMProvider {
  name: string;
  generate(request: LLMRequest): Promise<LLMResponse>;
}

export interface TTSProvider {
  name: string;
  synthesize(request: TTSRequest): Promise<TTSResponse>;
}

export interface StockMediaProvider {
  name: string;
  search(request: StockMediaRequest): Promise<StockMediaResponse>;
}
