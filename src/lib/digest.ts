import type { HydratedDocument } from 'mongoose';
import type { IChannel } from '@/models/Channel';
import { Topic, Video, Asset, type ITopic } from '@/models/index';
import { generateLLM } from '@/lib/providers/registry';
import { parseLLMJson } from '@/lib/llm-utils';
import { sendEmail } from '@/lib/email';
import { createAccessToken } from '@/lib/auth';

const IDEAS_PER_DIGEST = 3;

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderReadyEmail(opts: {
  channelName: string;
  chosenTitle: string;
  durationSec?: number;
  alternates: Array<{ title: string; score: number }>;
  reviewUrl: string;
}): string {
  const alternatesHtml = opts.alternates
    .map((t) => `<li>${escapeHtml(t.title)} <span style="color:#888">(score ${t.score})</span></li>`)
    .join('');

  return `
    <div style="font-family: -apple-system, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="margin-bottom: 4px;">A new video is ready for review</h2>
      <p style="color: #666; margin-top: 0;">${escapeHtml(opts.channelName)}${opts.durationSec ? ` · ~${opts.durationSec}s` : ''}</p>

      <h3 style="margin-bottom: 16px;">${escapeHtml(opts.chosenTitle)}</h3>

      <p>
        Topic, script, narration, visuals, captions, and thumbnail were generated automatically.
        Preview it and approve or reject before it can be scheduled.
      </p>

      <p style="margin-top: 24px;">
        <a href="${opts.reviewUrl}" style="background: #4f46e5; color: white; padding: 10px 18px; border-radius: 6px; text-decoration: none;">
          Review this video
        </a>
      </p>

      ${alternatesHtml ? `<h4 style="margin-top: 32px;">Other ideas from this batch</h4><ul style="color: #444;">${alternatesHtml}</ul>` : ''}
    </div>
  `;
}

export interface DigestResult {
  video: ReturnType<HydratedDocument<unknown>['toJSON']>;
  topic: ReturnType<HydratedDocument<unknown>['toJSON']>;
  alternateTopics: Array<ReturnType<HydratedDocument<unknown>['toJSON']>>;
  emailSentTo: string;
}

/**
 * Picks a fresh topic for one channel, runs the full production pipeline
 * (script → fact-check → voice → scenes → visuals → captions → render → thumbnail → SEO
 * via /auto-produce), then emails the owner that a video is ready to review.
 * Shared by the authenticated "send now" route and the unauthenticated cron route.
 */
export async function runDigestForChannel(
  channel: HydratedDocument<IChannel>,
  recipientUser: { id: string; role: string; email: string },
  origin: string
): Promise<DigestResult> {
  const { result: topicResult } = await generateLLM({
    systemPrompt: `You are a content strategist for faceless short-form video channels. Generate engaging topic ideas that perform well on YouTube Shorts, TikTok, and Instagram Reels. Return valid JSON only.`,
    userPrompt: `Generate ${IDEAS_PER_DIGEST} topic ideas for a channel in the "${channel.niche}" niche. Each topic should have a title, keywords array, and a relevance score (0-100). Return as a JSON array: [{"title": "...", "keywords": ["..."], "score": 85}]`,
    temperature: 0.8,
  });

  const ideas = parseLLMJson(topicResult.content) as Array<{ title: string; keywords: string[]; score: number }>;
  if (!ideas.length) throw new Error('LLM returned no topic ideas.');

  const savedTopics = await Topic.insertMany(
    ideas.map((t) => ({
      channelId: channel._id,
      title: t.title,
      keywords: t.keywords || [],
      score: t.score || 0,
      status: 'suggested' as const,
    }))
  );

  const sorted = [...savedTopics].sort((a, b) => b.score - a.score) as HydratedDocument<ITopic>[];
  const chosenTopic = sorted[0];
  const alternateTopics = sorted.slice(1);

  chosenTopic.status = 'accepted';
  await chosenTopic.save();

  const video = await Video.create({
    channelId: channel._id,
    topicId: chosenTopic._id,
    title: chosenTopic.title,
    status: 'DRAFT',
  });

  // Internal server-to-server call — mint a short-lived token for the channel's actual
  // owner so /auto-produce (and every stage it calls) authorizes exactly as it would for
  // a real logged-in request, whether this run came from the dashboard button or the cron.
  const internalToken = createAccessToken(recipientUser.id, recipientUser.role);

  const produceRes = await fetch(`${origin}/api/v1/videos/${video._id.toString()}/auto-produce`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${internalToken}`,
    },
    body: JSON.stringify({}),
  });

  if (!produceRes.ok) {
    const body = await produceRes.json().catch(() => ({}));
    throw new Error(body?.error?.message || `Video production failed at stage "${body?.error?.details?.stage || 'unknown'}".`);
  }

  const produced = await produceRes.json();
  const finalVideo = produced.video;

  const finalAsset = finalVideo?.finalAssetId ? await Asset.findById(finalVideo.finalAssetId) : null;
  const durationSec = finalAsset?.durationMs ? Math.round(finalAsset.durationMs / 1000) : undefined;

  const html = renderReadyEmail({
    channelName: channel.name,
    chosenTitle: chosenTopic.title,
    durationSec,
    alternates: alternateTopics.map((t) => ({ title: t.title, score: t.score })),
    reviewUrl: `${origin}/videos/${video._id.toString()}/review`,
  });

  await sendEmail({
    to: recipientUser.email,
    subject: `Ready for review — ${channel.name}: ${chosenTopic.title}`,
    html,
  });

  return {
    video: finalVideo,
    topic: chosenTopic.toJSON(),
    alternateTopics: alternateTopics.map((t) => t.toJSON()),
    emailSentTo: recipientUser.email,
  };
}
