/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // pdf-parse relies on Node's `fs` and must stay external to the bundle
    // so Next.js doesn't try to trace/bundle its test assets.
    serverComponentsExternalPackages: ["pdf-parse"],
  },
};

export default nextConfig;
