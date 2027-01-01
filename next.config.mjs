import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      // pages are saved from the editor together with their new images
      bodySizeLimit: '4mb',
    },
  },
  async redirects() {
    // URLs of the previous GitBook wiki
    return [
      { source: '/support-us', destination: '/docs/support-us', permanent: true },
      {
        source: '/:section(navigation|modpacks|mods|external-mods)/:path+',
        destination: '/docs/:section/:path+',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/docs/:path*.md',
        destination: '/llms.mdx/docs/:path*.md',
      },
      {
        source: '/docs/:path*.txt',
        destination: '/llms.mdx/docs/:path*.txt',
      },
    ];
  },
};

export default withMDX(config);
