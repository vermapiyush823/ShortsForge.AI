import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import dbConnect from '@/lib/db';
import { Video, Asset } from '@/models/index';
import { getCurrentUser } from '@/lib/auth';

const ALLOWED_MIME = new Set(['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska']);
const MAX_SIZE_BYTES = 500 * 1024 * 1024; // 500MB

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await dbConnect();

    const authPayload = await getCurrentUser(request);
    if (!authPayload) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
        { status: 401 }
      );
    }

    const { id: videoId } = await params;
    const video = await Video.findById(videoId);
    if (!video) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Video not found.' } },
        { status: 404 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('video');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'No video file provided (expected form field "video").' } },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: `Unsupported file type: ${file.type}. Upload an MP4, MOV, WebM, or MKV.` } },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'File too large (max 500MB).' } },
        { status: 400 }
      );
    }

    const storageDir = path.join(process.cwd(), 'storage', 'assets');
    await fs.mkdir(storageDir, { recursive: true });

    const ext = file.type === 'video/quicktime' ? 'mov' : file.type.split('/')[1] || 'mp4';
    const filename = `final-${videoId}-${Date.now()}.${ext}`;
    const filePath = path.join(storageDir, filename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(filePath, buffer);

    const asset = await Asset.create({
      channelId: video.channelId,
      type: 'final',
      provider: 'manual-upload',
      storageKey: filename,
      mime: file.type,
      sizeBytes: buffer.length,
    });

    video.finalAssetId = asset._id;
    video.status = 'PENDING_REVIEW';
    await video.save();

    return NextResponse.json({ video: video.toJSON(), asset: asset.toJSON() });
  } catch (error: unknown) {
    console.error('Final video upload error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}
