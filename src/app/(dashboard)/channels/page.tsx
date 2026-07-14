'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  Plus,
  Tv,
  ArrowRight,
  Loader2,
  AlertCircle,
  Video,
  Settings,
  Trash2,
} from 'lucide-react';

interface Channel {
  id: string;
  name: string;
  niche: string;
  description?: string;
  youtubeChannelId?: string;
  status: string;
}

const statusColors: Record<string, string> = {
  draft: 'bg-zinc-500/20 text-zinc-400',
  active: 'bg-green-500/20 text-green-400',
  warning: 'bg-yellow-500/20 text-yellow-400',
  disabled: 'bg-red-500/20 text-red-400',
};

export default function ChannelsPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNiche, setNewNiche] = useState('');
  const [newDesc, setNewDesc] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/channels');
        setChannels(res.data.items);
      } catch (err: unknown) {
        const e = err as { response?: { data?: { error?: { message?: string } } } };
        setError(e.response?.data?.error?.message || 'Failed to load channels.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/channels', {
        name: newName,
        niche: newNiche,
        description: newDesc,
      });
      setNewName('');
      setNewNiche('');
      setNewDesc('');
      setShowCreate(false);
      const res = await api.get('/channels');
      setChannels(res.data.items);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Failed to create channel.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to disable this channel?')) return;
    try {
      await api.delete(`/channels/${id}`);
      const res = await api.get('/channels');
      setChannels(res.data.items);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Failed to delete channel.');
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Channels</h1>
          <p className="text-zinc-500 text-sm mt-1">Manage your YouTube channels.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center space-x-2"
        >
          <Plus size={14} />
          <span>New Channel</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Create Channel Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Create New Channel</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Channel Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Tech Facts Daily"
                  className="w-full px-4 py-2.5 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Niche
                </label>
                <input
                  type="text"
                  required
                  value={newNiche}
                  onChange={(e) => setNewNiche(e.target.value)}
                  placeholder="e.g. technology, finance, cooking"
                  className="w-full px-4 py-2.5 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Optional channel description"
                  rows={3}
                  className="w-full px-4 py-2.5 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm placeholder:text-zinc-600 resize-none"
                />
              </div>
              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center justify-center space-x-2"
                >
                  {creating ? <Loader2 size={14} className="animate-spin" /> : <span>Create</span>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Channel List */}
      {channels.length === 0 ? (
        <div className="glass-panel rounded-xl p-12 text-center">
          <Tv size={48} className="mx-auto text-zinc-700 mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">No channels yet</h3>
          <p className="text-zinc-500 text-sm mb-6">
            Create your first channel to start generating content.
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition inline-flex items-center space-x-2"
          >
            <Plus size={14} />
            <span>Create Channel</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {channels.map((channel) => (
            <div
              key={channel.id}
              className="glass-panel rounded-xl p-5 flex items-center justify-between hover:border-purple-500/20 transition group"
            >
              <div className="flex items-center space-x-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600/20 to-cyan-600/20 border border-white/5 flex items-center justify-center shrink-0">
                  <Tv size={20} className="text-purple-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white group-hover:text-purple-400 transition truncate">
                    {channel.name}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5 truncate">{channel.niche}</p>
                </div>
              </div>

              <div className="flex items-center space-x-3 shrink-0">
                {channel.youtubeChannelId ? (
                  <span className="flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-medium bg-red-500/20 text-red-400">
                    <Video size={12} />
                    <span>Connected</span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-zinc-500/20 text-zinc-400">
                    Not linked
                  </span>
                )}

                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${
                    statusColors[channel.status] || 'bg-zinc-500/20 text-zinc-400'
                  }`}
                >
                  {channel.status}
                </span>

                <Link
                  href={`/channels/${channel.id}`}
                  className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition"
                >
                  <Settings size={14} />
                </Link>

                <button
                  onClick={() => handleDelete(channel.id)}
                  className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/5 transition"
                >
                  <Trash2 size={14} />
                </button>

                <Link
                  href={`/channels/${channel.id}`}
                  className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition"
                >
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
