// Gera, a partir do app/icon.svg, os ícones que não podem ser SVG. Rode no Mac
// (usa o sips) sempre que o desenho mudar:
//   node scripts/gerar-icones.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'fluxo-icones-'));
const svg = fs.readFileSync(path.join(raiz, 'app', 'icon.svg'), 'utf8');

/** PNG quadrado. Desenha grande e reduz: direto em 16 px o sips serrilha. */
function png(desenho, lado) {
  const origem = path.join(temp, 'i.svg'), grande = path.join(temp, 'g.png'), saida = path.join(temp, 's.png');
  fs.writeFileSync(origem, desenho);
  execFileSync('sips', ['-s', 'format', 'png', '-Z', '1024', origem, '--out', grande], { stdio: 'ignore' });
  execFileSync('sips', ['-z', String(lado), String(lado), grande, '--out', saida], { stdio: 'ignore' });
  return fs.readFileSync(saida);
}

/** .ico com PNGs dentro, para o navegador que não aceita favicon em SVG. */
function ico(lados) {
  const imagens = lados.map(l => png(svg, l));
  const topo = Buffer.alloc(6 + 16 * lados.length);
  topo.writeUInt16LE(1, 2);
  topo.writeUInt16LE(lados.length, 4);
  let posicao = topo.length;
  imagens.forEach((img, i) => {
    const e = 6 + 16 * i;
    topo.writeUInt8(lados[i], e);
    topo.writeUInt8(lados[i], e + 1);
    topo.writeUInt16LE(1, e + 4);
    topo.writeUInt16LE(32, e + 6);
    topo.writeUInt32LE(img.length, e + 8);
    topo.writeUInt32LE(posicao, e + 12);
    posicao += img.length;
  });
  return Buffer.concat([topo, ...imagens]);
}

try {
  fs.writeFileSync(path.join(raiz, 'public', 'icon-192.png'), png(svg, 192));
  // O iPhone arredonda sozinho: com o canto já redondo, sobraria uma borda.
  fs.writeFileSync(path.join(raiz, 'app', 'apple-icon.png'), png(svg.replace(' rx="116"', ''), 180));
  // Em public, e não em app: assim ele não disputa com o SVG, que é mais nítido.
  fs.writeFileSync(path.join(raiz, 'public', 'favicon.ico'), ico([16, 32, 48]));
  console.log('✅ public/icon-192.png, public/favicon.ico e app/apple-icon.png');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
