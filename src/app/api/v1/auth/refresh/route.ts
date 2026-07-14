import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { verifyToken, createAccessToken, createRefreshToken } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    await dbConnect();

    const body = await request.json();
    const { refresh_token } = body;

    if (!refresh_token) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Refresh token is required.' } },
        { status: 400 }
      );
    }

    const payload = verifyToken(refresh_token);
    if (!payload || payload.type !== 'refresh') {
      return NextResponse.json(
        { error: { code: 'INVALID_TOKEN', message: 'Invalid or expired refresh token.' } },
        { status: 401 }
      );
    }

    const user = await User.findById(payload.sub);
    if (!user || user.status !== 'active') {
      return NextResponse.json(
        { error: { code: 'USER_NOT_FOUND', message: 'User no longer exists or is inactive.' } },
        { status: 401 }
      );
    }

    const userId = user._id.toString();
    const newAccessToken = createAccessToken(userId, user.role);
    const newRefreshToken = createRefreshToken(userId);

    return NextResponse.json({
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
      expires_in: 1800,
      token_type: 'bearer',
    });
  } catch (error: unknown) {
    console.error('Token refresh error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
