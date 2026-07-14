import { Communicate } from 'edge-tts-universal';
import type { TTSProvider, TTSRequest, TTSResponse } from '../base';

const VOICE_MAP: Record<string, string> = {
  'rachel': 'en-US-JennyNeural',
  'jenny': 'en-US-JennyNeural',
  'guy': 'en-US-GuyNeural',
  'aria': 'en-US-AriaNeural',
  'davis': 'en-US-DavisNeural',
  'tony': 'en-US-TonyNeural',
  'nancy': 'en-US-NancyNeural',
  'default': 'en-US-JennyNeural',
};

function resolveVoice(voiceId: string): string {
  const lower = voiceId.toLowerCase();
  return VOICE_MAP[lower] || (lower.includes('neural') ? voiceId : 'en-US-JennyNeural');
}

function rateString(speed: number): string {
  if (speed === 1) return '+0%';
  return speed > 1 ? `+${Math.round((speed - 1) * 100)}%` : `${Math.round((speed - 1) * 100)}%`;
}

export class EdgeTTSProvider implements TTSProvider {
  name = 'edge-tts';

  async synthesize(request: TTSRequest): Promise<TTSResponse> {
    const voice = resolveVoice(request.voiceId || 'default');
    const rate = rateString(request.speed ?? 1.0);

    const communicate = new Communicate(request.text, {
      voice,
      rate,
    });

    const audioChunks: Buffer[] = [];

    for await (const chunk of communicate.stream()) {
      if (chunk.type === 'audio' && chunk.data) {
        audioChunks.push(chunk.data);
      }
    }

    if (audioChunks.length === 0) {
      throw new Error('Edge TTS returned no audio data');
    }

    const audioBuffer = Buffer.concat(audioChunks);
    const wordCount = request.text.split(/\s+/).length;
    const durationMs = Math.round((wordCount / 150) * 60 * 1000);

    return {
      audioBuffer,
      durationMs,
      model: `edge-tts:${voice}`,
    };
  }
}
