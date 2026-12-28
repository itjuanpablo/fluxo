/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['pdf-parse'],
  // O app não usa next/image. Sem isto a rota /_next/image fica no ar assim
  // mesmo, e é nela que apareceram falhas graves do Next.
  images: { unoptimized: true },
  // Só para o Fluxo.app (scripts/mac/montar-app.sh): junta o servidor e as
  // dependências numa pasta que roda sem npm install.
  ...(process.env.FLUXO_EMPACOTAR && {
    output: 'standalone',
    // O Next guardaria respostas prontas dentro do Fluxo.app, e qualquer arquivo
    // novo ali invalida a assinatura. O cache fica só na memória.
    experimental: { isrFlushToDisk: false },
    outputFileTracingExcludes: { '*': ['node_modules/sharp/**', 'node_modules/@img/**'] },
  }),
};

export default nextConfig;
