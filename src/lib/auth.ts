import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-me';
const ACCESS_TOKEN_EXPIRE = '30m';
const REFRESH_TOKEN_EXPIRE = '30d';

// Password utilities
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(plain: string, hashed: string): Promise<boolean> {
  return bcrypt.compare(plain, hashed);
}

// Token utilities
export interface TokenPayload {
  sub: string;
  role: string;
  type: 'access' | 'refresh';
}

export function createAccessToken(userId: string, role: string): string {
  return jwt.sign(
    { sub: userId, role, type: 'access' } satisfies TokenPayload,
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRE }
  );
}

export function createRefreshToken(userId: string): string {
  return jwt.sign(
    { sub: userId, role: '', type: 'refresh' } satisfies TokenPayload,
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRE }
  );
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as TokenPayload;
    return payload;
  } catch {
    return null;
  }
}

// Extract bearer token from Authorization header
export function extractToken(authHeader: string | null): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7);
}

// Get current user from request headers
export async function getCurrentUser(request: Request) {
  const authHeader = request.headers.get('authorization');
  const token = extractToken(authHeader);
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload || payload.type !== 'access') return null;

  return payload;
}
