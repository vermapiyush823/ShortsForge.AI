'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, AlertCircle, CheckCircle, XCircle, RefreshCw, Image as ImageIcon } from 'lucide-react';

interface ReviewData {
  video: { id: string; title?: string; status: string };
  topic: { title: string } | null;
  script: { body: string } | null;
  seo: { title: string; description: string; hashtags?: string[] } | null;
  finalVideoUrl: string | null;
}

export default function ReviewPage() {
  const params = useParams();
  const router = useRouter();
  const videoId = params.id as string;

  const [data, setData] = useState<ReviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rerendering, setRerendering] = useState(false);
  const [regeneratingThumb, setRegeneratingThumb] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchVideo = async () => {
      try {
        const res = await api.get(`/videos/${videoId}`);
        setData(res.data);
      } catch (err: unknown) {
        setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Failed to load video.');
      } finally {
        setLoading(false);
      }
    };
    fetchVideo();
  }, [videoId]);

  const refetchVideo = async () => {
    try {
      const res = await api.get(`/videos/${videoId}`);
      setData(res.data);
    } catch {
      // keep showing the last-known data if a post-action refresh fails
    }
  };

  const handleRerender = async () => {
    setRerendering(true);
    setError('');
    try {
      await api.post(`/videos/${videoId}/render`);
      await refetchVideo();
    } catch (err: unknown) {
      setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Re-render failed.');
    } finally {
      setRerendering(false);
    }
  };

  const handleRegenerateThumbnail = async () => {
    setRegeneratingThumb(true);
    setError('');
    try {
      await api.post(`/videos/${videoId}/thumbnail`);
      await refetchVideo();
    } catch (err: unknown) {
      setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Thumbnail regeneration failed.');
    } finally {
      setRegeneratingThumb(false);
    }
  };

  const handleApprove = async () => {
    setActionLoading(true);
    setError('');
    try {
      await api.post(`/videos/${videoId}/approve`);
      router.push('/dashboard');
    } catch (err: unknown) {
      setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Failed to approve.');
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    setActionLoading(true);
    setError('');
    try {
      await api.post(`/videos/${videoId}/reject`);
      router.push('/dashboard');
    } catch (err: unknown) {
      setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Failed to reject.');
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-purple-400" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6">
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm">
          Video not found.
        </div>
      </div>
    );
  }

  const { video, topic, script, seo, finalVideoUrl } = data;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center space-x-3">
        <button onClick={() => router.back()} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Review & Approve</h1>
          <p className="text-zinc-500 text-sm">Preview your uploaded video before publishing.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Video Preview */}
        <div className="glass-panel rounded-xl p-6">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Video Preview</h3>

          <div className="aspect-[9/16] bg-zinc-900 rounded-lg overflow-hidden">
            {finalVideoUrl ? (
              <video src={finalVideoUrl} controls className="w-full h-full object-contain" />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm text-zinc-500">No video rendered yet</p>
              </div>
            )}
          </div>

          <div className="flex space-x-2 mt-4">
            <button
              onClick={handleRerender}
              disabled={rerendering}
              className="flex-1 py-2 bg-zinc-800/60 hover:bg-zinc-800 border border-white/5 text-zinc-300 text-xs font-medium rounded-lg transition flex items-center justify-center space-x-1.5"
            >
              {rerendering ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
              <span>Re-render video</span>
            </button>
            <button
              onClick={handleRegenerateThumbnail}
              disabled={regeneratingThumb}
              className="flex-1 py-2 bg-zinc-800/60 hover:bg-zinc-800 border border-white/5 text-zinc-300 text-xs font-medium rounded-lg transition flex items-center justify-center space-x-1.5"
            >
              {regeneratingThumb ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
              <span>Regenerate thumbnail</span>
            </button>
          </div>
        </div>

        {/* Details */}
        <div className="space-y-4">
          {topic && (
            <div className="glass-panel rounded-xl p-5">
              <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Topic</h3>
              <p className="text-sm text-white">{topic.title}</p>
            </div>
          )}

          {script && (
            <div className="glass-panel rounded-xl p-5">
              <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Script</h3>
              <p className="text-sm text-zinc-300 whitespace-pre-wrap line-clamp-6">{script.body}</p>
            </div>
          )}

          {seo && (
            <div className="glass-panel rounded-xl p-5">
              <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">SEO</h3>
              <p className="text-sm font-medium text-white mb-1">{seo.title}</p>
              <p className="text-xs text-zinc-400 line-clamp-3">{seo.description}</p>
              {seo.hashtags && seo.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {seo.hashtags.map((tag) => (
                    <span key={tag} className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 text-xs">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="glass-panel rounded-xl p-5">
            <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Status</h3>
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-yellow-500/20 text-yellow-400">
              {video.status}
            </span>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex space-x-4">
        <button
          onClick={handleReject}
          disabled={actionLoading}
          className="flex-1 py-3 bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-400 font-semibold rounded-lg transition flex items-center justify-center space-x-2"
        >
          <XCircle size={16} />
          <span>Reject</span>
        </button>
        <button
          onClick={handleApprove}
          disabled={actionLoading || !finalVideoUrl}
          className="flex-1 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition flex items-center justify-center space-x-2"
        >
          {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
          <span>Approve</span>
        </button>
      </div>
    </div>
  );
}
