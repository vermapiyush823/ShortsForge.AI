import { ProviderError, type LLMProvider, type LLMRequest, type LLMResponse } from '../base';

// NVIDIA's API catalog (build.nvidia.com) exposes an OpenAI-compatible endpoint with a
// far more generous free tier than Gemini's (40 req/min vs. 20 req/day) — used first.
export class NvidiaLLMProvider implements LLMProvider {
  name = 'nvidia';

  async generate(request: LLMRequest): Promise<LLMResponse> {
    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey) throw new Error('NVIDIA_API_KEY not configured');

    const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.NVIDIA_MODEL || 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: request.systemPrompt },
          { role: 'user', content: request.userPrompt },
        ],
        temperature: request.temperature ?? 0.7,
        top_p: 1,
        max_tokens: request.maxTokens ?? 4096,
        stream: false,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new ProviderError(`NVIDIA API error: ${response.status} - ${err}`, response.status);
    }

    const data = await response.json();
    const choice = data.choices?.[0];

    return {
      content: choice?.message?.content || '',
      tokensUsed: data.usage?.total_tokens || 0,
      model: data.model || 'openai/gpt-oss-120b',
    };
  }
}
