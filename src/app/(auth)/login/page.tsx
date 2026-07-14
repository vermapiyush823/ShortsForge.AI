'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth, isAuthenticated } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, router]);

  // Handle OAuth callback: pick up tokens from URL params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const authError = params.get('error');

    if (authError) {
      setError(decodeURIComponent(authError));
      window.history.replaceState({}, '', '/login');
      return;
    }

    if (accessToken && refreshToken) {
      setLoading(true);
      // Fetch user info using the access token
      api
        .get('/auth/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
        .then((res) => {
          setAuth(res.data.user, accessToken, refreshToken);
          router.push('/dashboard');
        })
        .catch(() => {
          setError('Failed to complete Google sign-in. Please try again.');
        })
        .finally(() => {
          setLoading(false);
          // Clean up URL params
          window.history.replaceState({}, '', '/login');
        });
    }
  }, [router, setAuth]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/auth/login', { email, password });
      const { user, access_token, refresh_token } = res.data;
      setAuth(user, access_token, refresh_token);
      router.push('/dashboard');
    } catch (err: unknown) {
      console.error(err);
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setError(e.response?.data?.error?.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    // Initiate OAuth flow by calling redirect endpoint
    window.location.href = '/api/v1/auth/google/callback';
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      {/* Background shapes */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl animate-glow"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl animate-glow" style={{ animationDelay: '-3s' }}></div>

      <div className="w-full max-w-5xl grid md:grid-cols-2 glass-panel rounded-2xl overflow-hidden relative z-10">

        {/* Brand Side */}
        <div className="hidden md:flex flex-col justify-between p-12 bg-gradient-to-br from-purple-900/40 via-zinc-950/80 to-cyan-950/40 border-r border-white/5">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-500 to-cyan-400 flex items-center justify-center font-bold text-white text-lg">
              S
            </div>
            <span className="font-bold text-xl tracking-wider text-white">ShortsForge AI</span>
          </div>

          <div className="my-auto space-y-6">
            <h1 className="text-4xl font-extrabold tracking-tight text-white leading-tight">
              Create Faceless <br />
              <span className="text-gradient">Shorts in Minutes.</span>
            </h1>
            <p className="text-zinc-400 text-sm leading-relaxed max-w-sm">
              Automate topic research, copywriting, voice synthesis, video editing, caption generation, and publishing — all with human approval.
            </p>
          </div>

          <div className="text-xs text-zinc-500">
            &copy; {new Date().getFullYear()} ShortsForge AI. All rights reserved.
          </div>
        </div>

        {/* Form Side */}
        <div className="p-8 md:p-12 flex flex-col justify-center bg-zinc-950/40">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">Welcome Back</h2>
            <p className="text-zinc-400 text-sm">Enter your details to access your account</p>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-950/50 border border-red-800/45 text-red-400 text-xs leading-relaxed">
              {error}
            </div>
          )}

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

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider">Password</label>
                <Link href="/forgot-password" className="text-xs text-purple-400 hover:text-purple-300 transition">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500">
                  <Lock size={16} />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-3 bg-zinc-900/60 border border-white/5 rounded-lg focus:outline-none focus:border-purple-500 text-zinc-200 text-sm placeholder:text-zinc-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-500 hover:text-zinc-300"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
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
                <span>Sign In</span>
              )}
            </button>
          </form>

          <div className="relative flex py-5 items-center">
            <div className="flex-grow border-t border-white/5"></div>
            <span className="flex-shrink mx-4 text-zinc-600 text-xs uppercase tracking-wider">or</span>
            <div className="flex-grow border-t border-white/5"></div>
          </div>

          <button
            onClick={handleGoogleLogin}
            type="button"
            className="w-full py-3 bg-zinc-900/80 hover:bg-zinc-800 border border-white/5 text-zinc-300 font-semibold rounded-lg text-sm transition flex items-center justify-center space-x-2 active:scale-[0.98]"
          >
            {/* <Chrome size={16} /> */}
            <span>Continue with Google</span>
          </button>

          <p className="mt-8 text-center text-zinc-500 text-xs">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="text-purple-400 hover:text-purple-300 transition font-semibold">
              Sign Up
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
}
