'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, AlertCircle, UploadCloud, CheckCircle } from 'lucide-react';

interface Script {
  body: string;
  estDurationSec: number;
}

export default function ProducePage() {
  const params = useParams();
  const router = useRouter();
  const videoId = params.id as string;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [script, setScript] = useState<Script | null>(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchVideo = async () => {
      try {
        const res = await api.get(`/videos/${videoId}`);
        setScript(res.data.script);
        setVideoTitle(res.data.video?.title || '');
        setUploaded(Boolean(res.data.finalVideoUrl));
      } catch (err: unknown) {
        setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Failed to load.');
      } finally {
        setLoading(false);
      }
    };
    fetchVideo();
  }, [videoId]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('video', file);
      await api.post(`/videos/${videoId}/final-video`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploaded(true);
    } catch (err: unknown) {
      setError(((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message) || 'Upload failed.');
    } finally {
      setUploading(false);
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
          <h1 className="text-2xl font-bold text-white">Produce & Upload</h1>
          <p className="text-zinc-500 text-sm">Make the video yourself, then hand the finished file back here.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="glass-panel rounded-xl p-6 space-y-4">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{videoTitle || 'Script'}</h3>
        {script ? (
          <div className="space-y-2">
            <p className="text-sm text-zinc-300 whitespace-pre-wrap">{script.body}</p>
            <p className="text-xs text-zinc-500">Est. duration: {script.estDurationSec}s</p>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">No script found for this video yet.</p>
        )}
      </div>

      <div className="glass-panel rounded-xl p-6 space-y-4">
        <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Finished video</h3>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/x-matroska"
          onChange={handleFileSelected}
          className="hidden"
        />

        {uploaded ? (
          <div className="flex items-center space-x-2 text-sm text-emerald-400">
            <CheckCircle size={16} />
            <span>Video uploaded — ready for review.</span>
          </div>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="w-full py-8 border-2 border-dashed border-white/10 rounded-lg flex flex-col items-center justify-center space-y-2 text-zinc-400 hover:border-purple-500/50 hover:text-purple-400 transition disabled:opacity-50"
          >
            {uploading ? <Loader2 size={22} className="animate-spin" /> : <UploadCloud size={22} />}
            <span className="text-sm">{uploading ? 'Uploading…' : 'Click to upload your finished MP4/MOV/WebM (max 500MB)'}</span>
          </button>
        )}

        <button
          onClick={() => router.push(`/videos/${videoId}/seo`)}
          disabled={!uploaded}
          className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition"
        >
          Continue to SEO
        </button>
      </div>
    </div>
  );
}
