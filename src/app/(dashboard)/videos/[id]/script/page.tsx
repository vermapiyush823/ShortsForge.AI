'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, AlertCircle, Sparkles } from 'lucide-react';

interface Script {
  id: string;
  body: string;
  style: string;
  estDurationSec: number;
  version: number;
  status: string;
}

export default function ScriptPage() {
  const params = useParams();
  const router = useRouter();
  const videoId = params.id as string;

  const [script, setScript] = useState<Script | null>(null);
  const [body, setBody] = useState('');
  const [style, setStyle] = useState('punchy');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [producing, setProducing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchScript = async () => {
      try {
        const res = await api.get(`/videos/${videoId}`);
        if (res.data.script) {
          setScript(res.data.script);
          setBody(res.data.script.body);
          setStyle(res.data.script.style);
        }
      } catch (err: unknown) {
        setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Failed to load.');
      } finally {
        setLoading(false);
      }
    };
    fetchScript();
  }, [videoId]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await api.post(`/videos/${videoId}/script`, { style });
      setScript(res.data.script);
      setBody(res.data.script.body);
    } catch (err: unknown) {
      setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Failed to generate script.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAutoProduce = async () => {
    setProducing(true);
    setError('');
    try {
      await api.post(`/videos/${videoId}/auto-produce`);
      router.push(`/videos/${videoId}/review`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string; details?: { stage?: string } } } } };
      const stage = e.response?.data?.error?.details?.stage;
      setError(
        (e.response?.data?.error?.message || 'Failed to produce video.') +
          (stage ? ` (failed at: ${stage})` : '')
      );
      setProducing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-purple-400" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center space-x-3">
        <button onClick={() => router.back()} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Script Editor</h1>
          <p className="text-zinc-500 text-sm">Generate and edit your video script.</p>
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
          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Style</label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="px-3 py-2 bg-zinc-900/60 border border-white/5 rounded-lg text-zinc-200 text-sm focus:outline-none focus:border-purple-500"
            >
              <option value="punchy">Punchy / Hook-led</option>
              <option value="educational">Educational</option>
              <option value="storytelling">Storytelling</option>
              <option value="controversial">Controversial</option>
              <option value="motivational">Motivational</option>
            </select>
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center space-x-2"
          >
            {generating ? <Loader2 size={14} className="animate-spin" /> : <span>Generate</span>}
          </button>
        </div>

        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={12}
          className="w-full px-4 py-3 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm resize-none font-mono leading-relaxed"
          placeholder="Script will appear here after generation..."
        />

        {script && (
          <div className="flex items-center space-x-4 text-xs text-zinc-500">
            <span>Est. duration: {script.estDurationSec}s</span>
            <span>Version: {script.version}</span>
            <span>Words: {body.split(/\s+/).filter(Boolean).length}</span>
          </div>
        )}

        <button
          onClick={handleAutoProduce}
          disabled={!script || producing}
          className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition flex items-center justify-center space-x-2"
        >
          {producing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          <span>{producing ? 'Producing video… this can take a minute or two' : 'Generate Video'}</span>
        </button>
        <p className="text-xs text-zinc-500 text-center">
          Runs fact-check, voice, visuals, captions, render, thumbnail, and SEO automatically, then lands on the review screen.
        </p>

        <button
          onClick={() => router.push(`/videos/${videoId}/factcheck`)}
          disabled={!script}
          className="w-full py-2 text-zinc-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium transition"
        >
          Or review fact-check first, manually
        </button>
      </div>
    </div>
  );
}
