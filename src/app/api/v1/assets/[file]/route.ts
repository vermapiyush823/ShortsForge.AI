import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const STORAGE_DIR = path.join(process.cwd(), 'storage', 'assets');

const MIME_MAP: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ file: string }> }
) {
  try {
    const { file } = await params;

    // Prevent path traversal
    if (file.includes('..') || file.includes('/') || file.includes('\\')) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'Invalid filename.' } },
        { status: 400 }
      );
    }

    const filePath = path.join(STORAGE_DIR, file);

    try {
      await fs.access(filePath);
    } catch {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'File not found.' } },
        { status: 404 }
      );
    }

    const ext = path.extname(file).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';

    const buffer = await fs.readFile(filePath);
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Asset serving error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Failed to serve file.' } },
      { status: 500 }
    );
  }
}
