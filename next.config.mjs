/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['pdf-parse'],
  // O app não usa next/image. Sem isto a rota /_next/image fica no ar assim
  // mesmo, e é nela que apareceram falhas graves do Next.
  images: { unoptimized: true },
};

export default nextConfig;
