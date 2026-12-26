// Sobe o servidor dentro do Fluxo.app.
//
// O aplicativo segura a ponta de escrita do stdin. Se ele fechar, travar ou for
// encerrado à força, o stdin acaba e o servidor sai junto: sem isto sobraria um
// processo invisível ocupando a porta.
process.stdin.on('end', () => process.exit(0));
process.stdin.on('error', () => process.exit(0));
process.stdin.resume();

await import('./app/server.js');
