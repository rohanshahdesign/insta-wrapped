import type { NextConfig } from "next";

// Static export: the whole app is HTML/JS/CSS with no server. Uploaded
// archives are processed in the visitor's browser and never transmitted.
const nextConfig: NextConfig = {
  output: "export",
  reactStrictMode: true,
  images: { unoptimized: true },
};

export default nextConfig;
