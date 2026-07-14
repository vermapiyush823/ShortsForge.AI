import { NextResponse, NextRequest } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import Channel from '@/models/Channel';
import { OAuthCredential } from '@/models/index';
import { createAccessToken, createRefreshToken } from '@/lib/auth';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI;

function getRedirectUri(requestUrl: string): string {
  if (GOOGLE_REDIRECT_URI) return GOOGLE_REDIRECT_URI;
  return `${new URL(requestUrl).origin}/api/v1/auth/google/callback`;
}

function errorRedirect(requestUrl: string, message: string, channelId?: string): NextResponse {
  if (channelId) {
    return NextResponse.redirect(
      new URL(`/channels/${channelId}?error=${encodeURIComponent(message)}`, requestUrl)
    );
  }
  return NextResponse.redirect(
    new URL(`/login?error=${encodeURIComponent(message)}`, requestUrl)
  );
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const stateParam = searchParams.get('state');

    // Parse state to determine if this is a YouTube channel connection or user login
    let isYouTubeConnect = false;
    let channelId = '';
    if (stateParam) {
      try {
        const state = JSON.parse(stateParam);
        if (state.channelId) {
          isYouTubeConnect = true;
          channelId = state.channelId;
        }
      } catch {
        // Not JSON or missing fields — treat as normal login
      }
    }

    if (error) {
      console.error('Google OAuth error param:', error);
      return errorRedirect(request.url, error, channelId || undefined);
    }

    // Step 1: No code yet — redirect to Google consent screen
    if (!code) {
      if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
        console.error('Google OAuth not configured — missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET');
        return errorRedirect(
          request.url,
          'Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local',
          channelId || undefined
        );
      }

      const redirectUri = getRedirectUri(request.url);
      const scope = 'openid email profile';
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${GOOGLE_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(scope)}&access_type=offline&prompt=consent`;

      return NextResponse.redirect(authUrl);
    }

    // Step 2: Exchange authorization code for tokens
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      return errorRedirect(request.url, 'Google OAuth not configured', channelId || undefined);
    }

    const redirectUri = getRedirectUri(request.url);

    let tokenRes: Response;
    try {
      tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
    } catch (fetchErr) {
      console.error('Failed to reach Google token endpoint:', fetchErr);
      return errorRedirect(
        request.url,
        'Could not reach Google. Check your network connection.',
        channelId || undefined
      );
    }

    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      console.error('Google token exchange failed:', tokenRes.status, body);
      return errorRedirect(
        request.url,
        'Token exchange failed: ' + tokenRes.status,
        channelId || undefined
      );
    }

    const tokenData = await tokenRes.json();

    // Step 3: Get user info from Google
    let userInfoRes: Response;
    try {
      userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
    } catch (fetchErr) {
      console.error('Failed to reach Google userinfo endpoint:', fetchErr);
      return errorRedirect(
        request.url,
        'Could not fetch user info from Google',
        channelId || undefined
      );
    }

    if (!userInfoRes.ok) {
      const body = await userInfoRes.text();
      console.error('Google userinfo failed:', userInfoRes.status, body);
      return errorRedirect(
        request.url,
        'Failed to fetch user info',
        channelId || undefined
      );
    }

    const googleUser = await userInfoRes.json();

    // Step 4: Upsert user in DB
    try {
      await dbConnect();
    } catch (dbErr) {
      console.error('MongoDB connection failed during Google callback:', dbErr);
      return errorRedirect(
        request.url,
        'Database connection failed',
        channelId || undefined
      );
    }

    let user = await User.findOne({ googleId: googleUser.id });
    if (!user) {
      user = await User.findOne({ email: googleUser.email.toLowerCase() });
      if (user) {
        user.googleId = googleUser.id;
        await user.save();
      } else {
        user = await User.create({
          email: googleUser.email.toLowerCase(),
          displayName: googleUser.name || googleUser.email.split('@')[0],
          googleId: googleUser.id,
          emailVerified: true,
        });
      }
    }

    // Step 5: Issue tokens and redirect
    const userId = user._id.toString();
    const accessToken = createAccessToken(userId, user.role);
    const refreshToken = createRefreshToken(userId);

    // If this was a YouTube channel connection, save OAuth credential and update channel
    if (isYouTubeConnect && tokenData.access_token) {
      try {
        // Fetch the user's YouTube channel ID
        let youtubeChannelId = '';
        try {
          const ytRes = await fetch(
            'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true',
            { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
          );
          if (ytRes.ok) {
            const ytData = await ytRes.json();
            youtubeChannelId = ytData.items?.[0]?.id || '';
          }
        } catch {
          console.warn('Could not fetch YouTube channel ID — token may lack youtube.readonly scope');
        }

        // Save OAuth credential
        const oauthCred = await OAuthCredential.create({
          userId: user._id,
          provider: 'youtube',
          accessTokenEnc: tokenData.access_token,
          refreshTokenEnc: tokenData.refresh_token || undefined,
          scope: tokenData.scope || '',
          expiresAt: tokenData.expires_in
            ? new Date(Date.now() + tokenData.expires_in * 1000)
            : undefined,
        });

        // Update the channel
        const credId = (oauthCred as { _id: { toString(): string } })._id.toString();
        await Channel.findByIdAndUpdate(channelId, {
          youtubeChannelId: youtubeChannelId || undefined,
          oauthCredentialId: credId,
          status: youtubeChannelId ? 'active' : 'draft',
        });

        return NextResponse.redirect(
          new URL(`/channels/${channelId}?success=youtube_connected`, request.url)
        );
      } catch (connectErr) {
        console.error('Failed to save YouTube connection:', connectErr);
        return NextResponse.redirect(
          new URL(`/channels/${channelId}?error=Failed+to+save+YouTube+connection`, request.url)
        );
      }
    }

    // Normal user login flow
    const clientUrl = new URL('/login', request.url);
    clientUrl.searchParams.set('access_token', accessToken);
    clientUrl.searchParams.set('refresh_token', refreshToken);

    return NextResponse.redirect(clientUrl);
  } catch (error: unknown) {
    console.error('Google OAuth callback error:', error);
    const searchParams = new URL(request.url).searchParams;
    const stateParam = searchParams.get('state');
    let channelId = '';
    try {
      const state = stateParam ? JSON.parse(stateParam) : {};
      channelId = state.channelId || '';
    } catch { /* ignore */ }
    if (channelId) {
      return NextResponse.redirect(
        new URL(`/channels/${channelId}?error=Authentication+failed`, request.url)
      );
    }
    return NextResponse.redirect(
      new URL('/login?error=Authentication+failed', request.url)
    );
  }
}
