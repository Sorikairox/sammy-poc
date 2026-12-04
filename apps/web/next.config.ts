import type { NextConfig } from "next";

// Static export: the home page is plain HTML/JS, hosted on Netlify's CDN.
const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default config;
