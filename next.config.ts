import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pure static export: no server, no API routes, no serverless functions.
  output: "export",
  // Emit folder/index.html so every static host (not just Vercel/Netlify) resolves /app, /privacy etc.
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
