'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, AlertCircle, Zap, Check } from 'lucide-react';

interface Topic {
  id: string;
  title: string;
  keywords: string[];
  score: number;
  status: string;
}

export default function TopicsPage() {
  const params = useParams();
  const router = useRouter();
  const channelId = params.id as string;

  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTopics = async () => {
      try {
        setLoading(true);
        const res = await api.post(`/channels/${channelId}/topics`, { count: 5 });
        setTopics(res.data.items);
      } catch (err: unknown) {
        const e = err as { response?: { data?: { error?: { message?: string } } } };
        setError(e.response?.data?.error?.message || 'Failed to generate topics.');
      } finally {
        setLoading(false);
      }
    };
    fetchTopics();
  }, [channelId]);

  const handleAccept = async (topicId: string) => {
    try {
      const res = await api.post(`/topics/${topicId}/accept`);
      router.push(`/videos/${res.data.video.id}/script`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Failed to accept topic.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center space-x-3">
        <button onClick={() => router.back()} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Topic Research</h1>
          <p className="text-zinc-500 text-sm">AI-generated topic ideas for your channel.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center h-48 space-y-3">
          <Loader2 size={24} className="animate-spin text-purple-400" />
          <p className="text-zinc-500 text-sm">Generating topics...</p>
        </div>
      ) : (
        <div className="space-y-3">
          {topics.map((topic) => (
            <div key={topic.id} className="glass-panel rounded-xl p-5 flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-white">{topic.title}</h3>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {topic.keywords.map((kw) => (
                    <span key={kw} className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-xs">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center space-x-3 shrink-0 ml-4">
                <span className="text-xs font-medium text-zinc-400">Score: {topic.score}</span>
                <button
                  onClick={() => handleAccept(topic.id)}
                  className="p-2 rounded-lg bg-green-500/20 text-green-400 hover:bg-green-500/30 transition"
                >
                  <Check size={16} />
                </button>
              </div>
            </div>
          ))}
          <button
            onClick={async () => {
              try {
                setLoading(true);
                const res = await api.post(`/channels/${channelId}/topics`, { count: 5 });
                setTopics(res.data.items);
              } catch (err: unknown) {
                const e = err as { response?: { data?: { error?: { message?: string } } } };
                setError(e.response?.data?.error?.message || 'Failed to generate topics.');
              } finally {
                setLoading(false);
              }
            }}
            className="w-full py-3 glass-panel rounded-xl text-sm font-medium text-zinc-400 hover:text-white transition flex items-center justify-center space-x-2"
          >
            <Zap size={14} />
            <span>Regenerate Topics</span>
          </button>
        </div>
      )}
    </div>
  );
}
