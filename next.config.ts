import type { NextConfig } from "next";
/** @type {import('next').NextConfig} */

const nextConfig: NextConfig = {
};

module.exports = {
    experimental: {
      serverActions: {
        bodySizeLimit: '5mb',
      },
    },
}


export default nextConfig;
