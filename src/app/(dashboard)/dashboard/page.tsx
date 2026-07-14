'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  Tv,
  Eye,
  Clock,
  Upload,
  ArrowRight,
  Zap,
  TrendingUp,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface DashboardKPIs {
  totalChannels: number;
  videosPendingReview: number;
  videosPublished30d: number;
  scheduledUploads: number;
}

interface InProgressVideo {
  id: string;
  title: string;
  channel: string;
  status: string;
  updatedAt: string;
}

const statusColors: Record<string, string> = {
  DRAFT: 'bg-zinc-500/20 text-zinc-400',
  GENERATING: 'bg-blue-500/20 text-blue-400',
  PENDING_REVIEW: 'bg-yellow-500/20 text-yellow-400',
  FAILED: 'bg-red-500/20 text-red-400',
};

const statusRoute: Record<string, string> = {
  DRAFT: 'script',
  GENERATING: 'produce',
  PENDING_REVIEW: 'review',
  FAILED: 'script',
};

export default function DashboardPage() {
  const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
  const [inProgress, setInProgress] = useState<InProgressVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get('/dashboard');
        setKpis(res.data.kpis);
        setInProgress(res.data.inProgress);
      } catch (err: unknown) {
        const e = err as { response?: { data?: { error?: { message?: string } } } };
        setError(e.response?.data?.error?.message || 'Failed to load dashboard.');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-purple-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-zinc-500 text-sm mt-1">Welcome back. Here&apos;s your overview.</p>
        </div>
        <Link
          href="/channels"
          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center space-x-2"
        >
          <Zap size={14} />
          <span>Create Video</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Channels',
            value: kpis?.totalChannels ?? 0,
            icon: Tv,
            color: 'from-purple-500 to-purple-700',
          },
          {
            label: 'Pending Review',
            value: kpis?.videosPendingReview ?? 0,
            icon: Eye,
            color: 'from-yellow-500 to-orange-600',
          },
          {
            label: 'Published (30d)',
            value: kpis?.videosPublished30d ?? 0,
            icon: TrendingUp,
            color: 'from-green-500 to-emerald-600',
          },
          {
            label: 'Scheduled',
            value: kpis?.scheduledUploads ?? 0,
            icon: Clock,
            color: 'from-cyan-500 to-blue-600',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="glass-panel p-5 rounded-xl"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                {kpi.label}
              </span>
              <div
                className={`w-8 h-8 rounded-lg bg-gradient-to-br ${kpi.color} flex items-center justify-center`}
              >
                <kpi.icon size={14} className="text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold text-white">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* In-Progress Videos */}
      <div className="glass-panel rounded-xl">
        <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
            Videos In Progress
          </h2>
          <Upload size={16} className="text-zinc-500" />
        </div>
        {inProgress.length === 0 ? (
          <div className="p-8 text-center text-zinc-500 text-sm">
            No videos in the pipeline. Start by creating a new video.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {inProgress.map((video) => (
              <Link
                key={video.id}
                href={`/videos/${video.id}/${statusRoute[video.status] || 'script'}`}
                className="flex items-center justify-between px-6 py-3 hover:bg-white/[0.02] transition group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate group-hover:text-purple-400 transition">
                    {video.title}
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">{video.channel}</p>
                </div>
                <div className="flex items-center space-x-3 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      statusColors[video.status] || 'bg-zinc-500/20 text-zinc-400'
                    }`}
                  >
                    {video.status.replace(/_/g, ' ')}
                  </span>
                  <ArrowRight
                    size={14}
                    className="text-zinc-600 group-hover:text-purple-400 transition"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
