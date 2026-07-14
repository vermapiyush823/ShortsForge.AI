'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { BarChart3, Loader2, AlertCircle } from 'lucide-react';

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await api.get('/analytics');
        setAnalytics(res.data.items);
      } catch (err: unknown) {
        const e = err as { response?: { data?: { error?: { message?: string } } } };
        setError(e.response?.data?.error?.message || 'Failed to load analytics.');
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-purple-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="text-zinc-500 text-sm mt-1">Cross-channel performance metrics.</p>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {analytics.length === 0 ? (
        <div className="glass-panel rounded-xl p-12 text-center">
          <BarChart3 size={48} className="mx-auto text-zinc-700 mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">No Analytics Data</h3>
          <p className="text-zinc-500 text-sm">
            Analytics will appear here once videos are published and metrics are synced.
          </p>
        </div>
      ) : (
        <div className="glass-panel rounded-xl">
          <div className="p-6">
            <p className="text-sm text-zinc-400">{analytics.length} data points found.</p>
          </div>
        </div>
      )}
    </div>
  );
}
