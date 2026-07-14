import { execFile } from 'child_process';
import path from 'path';
import fs from 'fs/promises';
import ffmpegPath from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';

const FFMPEG_BIN = ffmpegPath as unknown as string;
const FFPROBE_BIN = ffprobeStatic.path;

export class FFmpegError extends Error {
  constructor(message: string, public readonly stderr: string) {
    super(message);
    this.name = 'FFmpegError';
  }
}

async function run(bin: string, args: string[]): Promise<string> {
  try {
    await fs.access(bin);
  } catch {
    throw new FFmpegError(
      `${path.basename(bin)} binary not found on disk at ${bin}. ` +
        `This usually means "npm install" hasn't been run in this project's own terminal since ` +
        `ffmpeg-static/ffprobe-static were added — run it there (not through an AI tool), then restart "npm run dev".`,
      ''
    );
  }
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 1024 * 1024 * 64 }, (error, stdout, stderr) => {
      if (error) {
        reject(new FFmpegError(`${path.basename(bin)} failed: ${error.message}`, stderr));
        return;
      }
      resolve(stdout || stderr);
    });
  });
}

export function runFFmpeg(args: string[]): Promise<string> {
  return run(FFMPEG_BIN, ['-y', ...args]);
}

export interface ProbeResult {
  durationSec: number;
  width: number;
  height: number;
}

export async function probe(filePath: string): Promise<ProbeResult> {
  const out = await run(FFPROBE_BIN, [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height:format=duration',
    '-of', 'json',
    filePath,
  ]);
  const data = JSON.parse(out);
  const stream = data.streams?.[0] || {};
  return {
    durationSec: parseFloat(data.format?.duration || '0'),
    width: Number(stream.width) || 0,
    height: Number(stream.height) || 0,
  };
}

export async function makeTempDir(videoId: string): Promise<string> {
  const dir = path.join(process.cwd(), 'storage', 'temp', videoId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function cleanupTempDir(dir: string): Promise<void> {
  await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
}

/** Escape a path for use inside an ffconcat "file '...'" directive. */
function escapeConcatPath(p: string): string {
  return p.replace(/'/g, "'\\''");
}

export async function writeConcatList(dir: string, files: string[]): Promise<string> {
  const listPath = path.join(dir, 'concat.txt');
  const content = files.map((f) => `file '${escapeConcatPath(f)}'`).join('\n');
  await fs.writeFile(listPath, content, 'utf8');
  return listPath;
}

export interface CaptionPhrase {
  text: string;
  start_ms: number;
  end_ms: number;
  keywords?: string[];
}

function srtTimestamp(ms: number): string {
  const totalMs = Math.max(0, Math.round(ms));
  const h = Math.floor(totalMs / 3600000);
  const m = Math.floor((totalMs % 3600000) / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const msec = totalMs % 1000;
  const pad = (n: number, len = 2) => n.toString().padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(msec, 3)}`;
}

export async function writeSrtFile(dir: string, phrases: CaptionPhrase[]): Promise<string> {
  const srtPath = path.join(dir, 'captions.srt');
  const body = phrases
    .map((p, i) => `${i + 1}\n${srtTimestamp(p.start_ms)} --> ${srtTimestamp(p.end_ms)}\n${p.text}\n`)
    .join('\n');
  await fs.writeFile(srtPath, body, 'utf8');
  return srtPath;
}

/**
 * Escape and quote a filesystem path for safe use inside an ffmpeg filtergraph string.
 * Filtergraph option values are comma/colon-delimited, so a path with spaces, colons,
 * or commas (e.g. a project directory with a space in its name) must be wrapped in its
 * own quotes — otherwise the filter parser splits on those characters and fails to find
 * the file, even though it exists on disk.
 */
export function escapeFilterPath(p: string): string {
  const escaped = p.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/:/g, '\\:');
  return `'${escaped}'`;
}
