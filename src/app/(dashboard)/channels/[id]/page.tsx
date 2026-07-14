'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  ArrowLeft,
  ArrowRight,
  Save,
  Loader2,
  Video,
  AlertCircle,
  Link as LinkIcon,
  Zap,
  Mail,
} from 'lucide-react';

interface Channel {
  id: string;
  name: string;
  niche: string;
  description?: string;
  youtubeChannelId?: string;
  status: string;
  uploadSchedule?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
}

export default function ChannelSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const channelId = params.id as string;

  const [channel, setChannel] = useState<Channel | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [name, setName] = useState('');
  const [niche, setNiche] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const urlError = searchParams.get('error');
    const urlSuccess = searchParams.get('success');
    if (urlError) setError(urlError);
    if (urlSuccess === 'youtube_connected') setSuccess('YouTube channel connected successfully!');

    // Clean URL params
    if (urlError || urlSuccess) {
      window.history.replaceState({}, '', `/channels/${channelId}`);
    }

    const fetchChannel = async () => {
      try {
        const res = await api.get(`/channels/${channelId}`);
        const ch = res.data.channel;
        setChannel(ch);
        setName(ch.name);
        setNiche(ch.niche);
        setDescription(ch.description || '');
      } catch (err: unknown) {
        const e = err as { response?: { data?: { error?: { message?: string } } } };
        setError(e.response?.data?.error?.message || 'Failed to load channel.');
      } finally {
        setLoading(false);
      }
    };
    fetchChannel();
  }, [channelId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.patch(`/channels/${channelId}`, { name, niche, description });
      setSuccess('Channel updated successfully.');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const handleConnectYouTube = async () => {
    setConnecting(true);
    setError('');
    try {
      const res = await api.post(`/channels/${channelId}/connect-youtube`);
      window.location.href = res.data.auth_url;
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Failed to initiate YouTube connection.');
      setConnecting(false);
    }
  };

  const handleSendDigest = async () => {
    setSendingDigest(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.post(`/channels/${channelId}/digest`);
      setSuccess(`Sent! Check your inbox for "${res.data.topic?.title}".`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Failed to send digest.');
    } finally {
      setSendingDigest(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-purple-400" />
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="p-6">
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm">
          Channel not found.
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center space-x-3">
        <button
          onClick={() => router.back()}
          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">{channel.name}</h1>
          <p className="text-zinc-500 text-sm">Channel Settings</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-lg bg-green-950/50 border border-green-800/45 text-green-400 text-sm">
          {success}
        </div>
      )}

      {/* Basic Info */}
      <form onSubmit={handleSave} className="glass-panel rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
          Basic Information
        </h3>
        <div>
          <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
            Channel Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
            Niche
          </label>
          <input
            type="text"
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            className="w-full px-4 py-2.5 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="w-full px-4 py-2.5 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm resize-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center space-x-2"
        >
          {saving ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Save size={14} />
          )}
          <span>Save Changes</span>
        </button>
      </form>

      {/* YouTube Connection */}
      <div className="glass-panel rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
          YouTube Connection
        </h3>
        {channel.youtubeChannelId ? (
          <div className="flex items-center space-x-3 p-3 rounded-lg bg-green-950/30 border border-green-800/30">
            <Video size={18} className="text-green-400" />
            <div>
              <p className="text-sm font-medium text-green-400">Connected</p>
              <p className="text-xs text-zinc-500">Channel ID: {channel.youtubeChannelId}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-zinc-400">
              Connect your YouTube channel to enable automatic uploads.
            </p>
            <button
              onClick={handleConnectYouTube}
              disabled={connecting}
              className="px-4 py-2.5 bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-400 text-sm font-semibold rounded-lg transition flex items-center space-x-2"
            >
              {connecting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <LinkIcon size={14} />
              )}
              <span>Connect YouTube Account</span>
            </button>
          </div>
        )}
      </div>

      {/* Email Digest */}
      <div className="glass-panel rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white uppercase tracking-wider flex items-center space-x-2">
          <Mail size={14} className="text-purple-400" />
          <span>Idea + Script Digest</span>
        </h3>
        <p className="text-sm text-zinc-500">
          Runs automatically on schedule, or send yourself a fresh topic and script right now.
        </p>
        <button
          onClick={handleSendDigest}
          disabled={sendingDigest}
          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center space-x-2"
        >
          {sendingDigest ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
          <span>Send me new ideas now</span>
        </button>
      </div>

      {/* Start a Video manually */}
      <Link
        href={`/channels/${channelId}/topics`}
        className="glass-panel rounded-xl p-6 flex items-center justify-between hover:bg-white/[0.02] transition group"
      >
        <div>
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            Or Browse Topic Ideas Manually
          </h3>
          <p className="text-sm text-zinc-500 mt-1">
            Generate and pick topics yourself instead of waiting for a digest.
          </p>
        </div>
        <ArrowRight size={18} className="text-zinc-600 group-hover:text-purple-400 transition" />
      </Link>

      {/* Channel Defaults */}
      <div className="glass-panel rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white uppercase tracking-wider flex items-center space-x-2">
          <Zap size={14} className="text-purple-400" />
          <span>Channel Defaults</span>
        </h3>
        <p className="text-sm text-zinc-500">
          Set default voice, visual style, and script style for new videos. (Coming soon)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {['Voice', 'Visual Style', 'Script Style'].map((label) => (
            <div
              key={label}
              className="p-3 rounded-lg bg-zinc-900/40 border border-white/5 text-center"
            >
              <p className="text-xs text-zinc-500">{label}</p>
              <p className="text-sm text-zinc-400 mt-1">Default</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
