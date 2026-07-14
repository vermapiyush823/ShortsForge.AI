'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';

interface FactCheckItem {
  id: string;
  claim: string;
  verdict: string;
  confidence: number;
  sources: Array<{ title: string; url: string }>;
}

const verdictColors: Record<string, string> = {
  verified: 'bg-green-500/20 text-green-400',
  review: 'bg-yellow-500/20 text-yellow-400',
  unsupported: 'bg-red-500/20 text-red-400',
};

export default function FactCheckPage() {
  const params = useParams();
  const router = useRouter();
  const videoId = params.id as string;

  const [claims, setClaims] = useState<FactCheckItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchExisting = async () => {
      try {
        const res = await api.get(`/videos/${videoId}`);
        if (res.data.factChecks?.length > 0) {
          setClaims(res.data.factChecks);
        }
      } catch {
        // ignore
      } finally {
        setInitialLoading(false);
      }
    };
    fetchExisting();
  }, [videoId]);

  const handleRun = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post(`/videos/${videoId}/factcheck`);
      setClaims(res.data.items);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Failed to run fact check.');
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-purple-400" />
      </div>
    );
  }

  const flaggedCount = claims.filter((c) => c.verdict === 'review' || c.verdict === 'unsupported').length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center space-x-3">
        <button onClick={() => router.back()} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Fact Checker</h1>
          <p className="text-zinc-500 text-sm">Extract and verify factual claims from your script.</p>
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
            <ShieldCheck size={18} className="text-purple-400" />
            <span className="text-sm font-semibold text-white">
              {claims.length > 0 ? `${claims.length} claims found` : 'No claims analyzed yet'}
            </span>
            {flaggedCount > 0 && (
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-yellow-500/20 text-yellow-400">
                {flaggedCount} flagged
              </span>
            )}
          </div>
          <button
            onClick={handleRun}
            disabled={loading}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition flex items-center space-x-2"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <span>Run Check</span>}
          </button>
        </div>

        {claims.length > 0 && (
          <div className="space-y-3">
            {claims.map((claim) => (
              <div key={claim.id} className="p-4 rounded-lg bg-zinc-900/40 border border-white/5">
                <div className="flex items-start justify-between space-x-3">
                  <p className="text-sm text-zinc-200 flex-1">{claim.claim}</p>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium shrink-0 ${verdictColors[claim.verdict] || ''}`}>
                    {claim.verdict}
                  </span>
                </div>
                <div className="flex items-center space-x-3 mt-2 text-xs text-zinc-500">
                  <span>Confidence: {(claim.confidence * 100).toFixed(0)}%</span>
                  {claim.sources?.length > 0 && (
                    <span>{claim.sources.length} source(s)</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => router.push(`/videos/${videoId}/produce`)}
          className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-lg transition"
        >
          Continue to Produce
        </button>
      </div>
    </div>
  );
}
