/**
 * Robustly extract JSON from an LLM response that may contain
 * markdown code fences, extra commentary, or nested JSON.
 */
export function parseLLMJson<T = Record<string, unknown>>(raw: string): T {
  let text = raw.trim();

  // Strip markdown code fences (```json ... ``` or ``` ... ```)
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  // Try direct parse first
  try {
    return JSON.parse(text) as T;
  } catch {
    // continue
  }

  // Find the outermost JSON object or array
  const jsonMatch = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (jsonMatch) {
    return JSON.parse(jsonMatch[1]) as T;
  }

  throw new Error('No valid JSON found in LLM response');
}
