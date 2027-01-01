/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  images: { unoptimized: true },
  serverExternalPackages: ['@prisma/client', 'prisma', 'exceljs'],
  experimental: {
    serverActions: { bodySizeLimit: '10mb' },
  },
}

export default nextConfig
