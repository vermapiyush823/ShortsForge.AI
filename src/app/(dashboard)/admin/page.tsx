'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Loader2, AlertCircle, Shield } from 'lucide-react';

export default function AdminPage() {
  const [queues, setQueues] = useState<Record<string, number> | null>(null);
  const [providers, setProviders] = useState<Array<{ id: string; name: string; kind: string; enabled: boolean; priority: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAdmin = async () => {
      try {
        const [queuesRes, providersRes] = await Promise.all([
          api.get('/admin/queues').catch(() => ({ data: null })),
          api.get('/admin/providers').catch(() => ({ data: { items: [] } })),
        ]);
        setQueues(queuesRes.data?.queues);
        setProviders(providersRes.data?.items || []);
      } catch (err: unknown) {
        const e = err as { response?: { data?: { error?: { message?: string } } } };
        setError(e.response?.data?.error?.message || 'Failed to load admin data.');
      } finally {
        setLoading(false);
      }
    };
    fetchAdmin();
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
      <div className="flex items-center space-x-2">
        <Shield size={20} className="text-purple-400" />
        <h1 className="text-2xl font-bold text-white">Admin Console</h1>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Queue Health */}
      <div className="glass-panel rounded-xl p-6">
        <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Queue Health</h3>
        {queues ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {Object.entries(queues).map(([key, value]) => (
              <div key={key} className="p-3 rounded-lg bg-zinc-900/40 border border-white/5 text-center">
                <p className="text-2xl font-bold text-white">{value as number}</p>
                <p className="text-xs text-zinc-500 capitalize mt-1">{key.replace(/([A-Z])/g, ' $1')}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-zinc-500">No queue data available.</p>
        )}
      </div>

      {/* Providers */}
      <div className="glass-panel rounded-xl p-6">
        <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">AI Providers</h3>
        {providers.length === 0 ? (
          <p className="text-sm text-zinc-500">No providers configured. Add them via the database.</p>
        ) : (
          <div className="space-y-2">
            {providers.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-zinc-900/40 border border-white/5">
                <div>
                  <p className="text-sm font-medium text-white">{p.name}</p>
                  <p className="text-xs text-zinc-500 capitalize">{p.kind}</p>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${p.enabled ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                    {p.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <span className="text-xs text-zinc-500">Priority: {p.priority}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
