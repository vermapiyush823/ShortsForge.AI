'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, AlertCircle, Search } from 'lucide-react';

interface SEO {
  title: string;
  description: string;
  hashtags: string[];
  tags: string[];
}

export default function SEOPage() {
  const params = useParams();
  const router = useRouter();
  const videoId = params.id as string;

  const [seo, setSeo] = useState<SEO | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post(`/videos/${videoId}/seo`);
      setSeo(res.data.seo);
    } catch (err: unknown) {
      setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Failed to generate SEO.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center space-x-3">
        <button onClick={() => router.back()} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">SEO Generator</h1>
          <p className="text-zinc-500 text-sm">Generate optimized metadata for maximum reach.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="glass-panel rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Search size={18} className="text-purple-400" />
            <span className="text-sm font-semibold text-white">SEO Metadata</span>
          </div>
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center space-x-2"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <span>Generate</span>}
          </button>
        </div>

        {seo && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Title</label>
              <p className="text-sm text-white">{seo.title}</p>
              <p className="text-xs text-zinc-500 mt-0.5">{seo.title.length}/100 characters</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Description</label>
              <p className="text-sm text-zinc-300">{seo.description}</p>
              <p className="text-xs text-zinc-500 mt-0.5">{seo.description.length}/500 characters</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Hashtags</label>
              <div className="flex flex-wrap gap-1.5">
                {seo.hashtags.map((h) => (
                  <span key={h} className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-xs">
                    #{h}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Tags</label>
              <div className="flex flex-wrap gap-1.5">
                {seo.tags.map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded bg-zinc-500/20 text-zinc-400 text-xs">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={() => router.push(`/videos/${videoId}/review`)}
          className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition"
        >
          Continue to Review
        </button>
      </div>
    </div>
  );
}
