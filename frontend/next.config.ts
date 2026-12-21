import type { NextConfig } from "next";
const config: NextConfig = {
  distDir: process.env.DALLAS_BUILD === "1" ? ".next-build" : ".next",
  async redirects() {
    return [
      "/home",
      "/home/duplicate",
      "/home-duplicate",
      "/design/home-layout",
    ].map((source) => ({ source, destination: "/", permanent: false }));
  },
  async rewrites() {
    return [
      { source: "/graphql", destination: "http://127.0.0.1:4100/graphql" },
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:4100/api/:path*",
      },
      {
        source: "/files/:path*",
        destination: "http://127.0.0.1:4100/files/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/games/word-association",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
      {
        source: "/assets/word-association/turbo-preview-worker.js",
        headers: [
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
      {
        source: "/assets/moonshine/:path*",
        headers: [
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
};
export default config;
