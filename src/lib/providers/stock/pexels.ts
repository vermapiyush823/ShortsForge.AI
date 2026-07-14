import { ProviderError, type StockMediaProvider, type StockMediaRequest, type StockMediaResponse } from '../base';

interface PexelsVideoFile {
  link: string;
  quality: 'hd' | 'sd' | string;
  width: number;
  height: number;
  fps?: number;
}

interface PexelsVideoResult {
  video_files: PexelsVideoFile[];
}

interface PexelsPhotoResult {
  src: { original: string; large2x: string; large: string; medium: string };
  width: number;
  height: number;
}

function pickBestVideoFile(files: PexelsVideoFile[], orientation: string): PexelsVideoFile | null {
  const portrait = files.filter((f) => orientation !== 'portrait' || f.height > f.width);
  const pool = portrait.length ? portrait : files;
  const hd = pool.filter((f) => f.quality === 'hd');
  const candidates = hd.length ? hd : pool;
  return candidates.sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
}

export class PexelsStockProvider implements StockMediaProvider {
  name = 'pexels';

  async search(request: StockMediaRequest): Promise<StockMediaResponse> {
    const apiKey = process.env.PEXELS_API_KEY;
    if (!apiKey) throw new Error('PEXELS_API_KEY not configured');

    const headers = { Authorization: apiKey };
    const query = encodeURIComponent(request.query);
    const wantsVideo = request.kind !== 'image';

    if (wantsVideo) {
      const videoRes = await fetch(
        `https://api.pexels.com/v1/videos/search?query=${query}&orientation=${request.orientation}&per_page=5`,
        { headers }
      );
      if (!videoRes.ok && videoRes.status !== 404) {
        throw new ProviderError(`Pexels video search error: ${videoRes.status}`, videoRes.status);
      }
      if (videoRes.ok) {
        const data = (await videoRes.json()) as { videos: PexelsVideoResult[] };
        for (const video of data.videos || []) {
          const file = pickBestVideoFile(video.video_files, request.orientation);
          if (!file) continue;
          const fileRes = await fetch(file.link);
          if (!fileRes.ok) continue;
          const buffer = Buffer.from(await fileRes.arrayBuffer());
          return { buffer, mime: 'video/mp4', kind: 'video', width: file.width, height: file.height };
        }
      }
      if (request.kind === 'video') {
        throw new ProviderError(`No Pexels video results for query "${request.query}"`);
      }
    }

    // No usable video result (or a static image was explicitly requested) — use a photo.
    const photoRes = await fetch(
      `https://api.pexels.com/v1/search?query=${query}&orientation=${request.orientation}&per_page=5`,
      { headers }
    );
    if (!photoRes.ok) {
      throw new ProviderError(`Pexels photo search error: ${photoRes.status}`, photoRes.status);
    }
    const photoData = (await photoRes.json()) as { photos: PexelsPhotoResult[] };
    const photo = photoData.photos?.[0];
    if (!photo) {
      throw new ProviderError(`No Pexels results (photo or video) for query "${request.query}"`);
    }

    const imgRes = await fetch(photo.src.large2x || photo.src.large || photo.src.original);
    if (!imgRes.ok) {
      throw new ProviderError(`Failed to download Pexels photo: ${imgRes.status}`, imgRes.status);
    }
    const buffer = Buffer.from(await imgRes.arrayBuffer());
    return { buffer, mime: 'image/jpeg', kind: 'image', width: photo.width, height: photo.height };
  }
}
