// O Next chama isto uma vez, quando o servidor sobe.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { agendar } = await import('./lib/backup-externo.js');
    agendar();
  }
}
