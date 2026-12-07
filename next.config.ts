import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  // The dev server only serves its JS to localhost by default; without this, opening
  // http://127.0.0.1:3001 never hydrates and stays on "Checking your session…".
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
