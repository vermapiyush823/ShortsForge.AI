import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { verifyPassword, createAccessToken, createRefreshToken } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    await dbConnect();

    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Email and password are required.' } },
        { status: 400 }
      );
    }

    // Find user by email (include passwordHash which is excluded from toJSON)
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: { code: 'AUTH_FAILED', message: 'Invalid email or password.' } },
        { status: 401 }
      );
    }

    // Check account status
    if (user.status !== 'active') {
      return NextResponse.json(
        { error: { code: 'ACCOUNT_LOCKED', message: 'Account is locked or disabled.' } },
        { status: 403 }
      );
    }

    // Verify password
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: { code: 'AUTH_FAILED', message: 'Invalid email or password.' } },
        { status: 401 }
      );
    }

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Issue tokens
    const userId = user._id.toString();
    const accessToken = createAccessToken(userId, user.role);
    const refreshToken = createRefreshToken(userId);

    return NextResponse.json({
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 1800,
      token_type: 'bearer',
      user: user.toJSON(),
    });
  } catch (error: unknown) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
