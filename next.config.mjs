/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Keep builds unblocked for a portfolio demo; run `npm run lint` separately.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
