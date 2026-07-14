import { ProviderError, type LLMProvider, type LLMRequest, type LLMResponse } from '../base';

export class GeminiLLMProvider implements LLMProvider {
  name = 'gemini';

  async generate(request: LLMRequest): Promise<LLMResponse> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY not configured');

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gemini-3.5-flash',
          messages: [
            { role: 'system', content: request.systemPrompt },
            { role: 'user', content: request.userPrompt },
          ],
          temperature: request.temperature ?? 0.7,
          max_tokens: request.maxTokens ?? 2048,
        }),
      }
    );

    if (!response.ok) {
      const err = await response.text();
      throw new ProviderError(`Gemini API error: ${response.status} - ${err}`, response.status);
    }

    const data = await response.json();
    const choice = data.choices?.[0];

    return {
      content: choice?.message?.content || '',
      tokensUsed: data.usage?.total_tokens || 0,
      model: data.model || 'gemini-2.0-flash',
    };
  }
}
