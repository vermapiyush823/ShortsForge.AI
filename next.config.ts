import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js auto-detects the workspace root by walking up for a lockfile, and picked
  // /Users/<you>/package-lock.json (a stray, unrelated lockfile in the home directory)
  // instead of this project — which broke native-binary path resolution (ffmpeg-static/
  // ffprobe-static) inside Turbopack. Pinning it explicitly removes the ambiguity.
  turbopack: {
    root: path.resolve(__dirname),
  },
  // ffmpeg-static/ffprobe-static resolve their binary path via `path.join(__dirname, ...)`
  // at module load. When bundled into the route's server bundle, Turbopack rewrites
  // `__dirname` to a synthetic build-root token (surfaces as a bogus "/ROOT/..." path),
  // which breaks that resolution. Marking them external keeps them as plain runtime
  // `require()` calls so `__dirname` resolves to their real location in node_modules.
  serverExternalPackages: ["ffmpeg-static", "ffprobe-static"],
};

export default nextConfig;
