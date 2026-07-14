import { NextResponse } from 'next/server';

export async function POST() {
  // JWTs are stateless — logout is handled client-side by clearing tokens.
  // In a production system you'd add the token to a blocklist in Redis.
  return NextResponse.json({ status: 'success', message: 'Logged out successfully.' });
}
