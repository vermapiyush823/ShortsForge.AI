'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, Loader2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Mock sending reset email
    setTimeout(() => {
      setLoading(false);
      setSuccess(true);
    }, 1500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      {/* Background shapes */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl animate-glow"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl animate-glow" style={{ animationDelay: '-3s' }}></div>

      <div className="w-full max-w-md glass-panel rounded-2xl overflow-hidden relative z-10 p-8 bg-zinc-950/40">
        <div className="mb-8 text-center">
          <div className="inline-flex w-10 h-10 rounded-lg bg-gradient-to-tr from-purple-500 to-cyan-400 items-center justify-center font-bold text-white text-xl mb-4">
            S
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Reset Password</h2>
          <p className="text-zinc-400 text-sm">We&apos;ll send you instructions to reset your password</p>
        </div>

        {success ? (
          <div className="space-y-6">
            <div className="p-6 rounded-lg bg-emerald-950/50 border border-emerald-800/45 text-emerald-400 text-sm text-center">
              Password reset link sent! Please check your email inbox.
            </div>
            <Link
              href="/login"
              className="w-full py-3 bg-zinc-900/80 hover:bg-zinc-800 border border-white/5 text-zinc-300 font-semibold rounded-lg text-sm transition flex items-center justify-center space-x-2"
            >
              <ArrowLeft size={16} />
              <span>Back to Sign In</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Email Address</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500">
                  <Mail size={16} />
                </span>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm placeholder:text-zinc-600 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 active:scale-[0.98] text-white font-semibold rounded-lg text-sm shadow-lg shadow-purple-500/20 hover:shadow-purple-500/30 transition duration-150 flex items-center justify-center space-x-2"
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <span>Send Reset Link</span>
              )}
            </button>

            <Link
              href="/login"
              className="w-full py-3 bg-zinc-900/80 hover:bg-zinc-800 border border-white/5 text-zinc-300 font-semibold rounded-lg text-sm transition flex items-center justify-center space-x-2"
            >
              <ArrowLeft size={16} />
              <span>Back to Sign In</span>
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
