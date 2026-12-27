#!/usr/bin/env node
// Testes da troca de versão do Fluxo.app: `node scripts/testes/testar-atualizar-app.mjs`.
// Usa aplicativos e discos de mentira em /tmp; nunca toca num Fluxo instalado.
//
// O que se protege: a pessoa nunca fica sem aplicativo, nem com um que não é o
// publicado, nem sem uma cópia dos dados de antes da troca.

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

if (process.platform !== 'darwin') {
  console.log('pulado — só existe no macOS');
  process.exit(0);
}

const SCRIPT = path.resolve(import.meta.dirname, '..', 'mac', 'atualizar-app.mjs');
const TMP = fs.mkdtempSync('/tmp/fluxo-teste-atualizar-');

let pass = 0;
const fails = [];
const eq = (nome, a, e) => {
  if (JSON.stringify(a) === JSON.stringify(e)) { pass++; return; }
  fails.push(`${nome}\n      esperado: ${JSON.stringify(e)}\n      obtido:   ${JSON.stringify(a)}`);
};

function criarApp(pasta, versao, { id = 'com.fluxo.app', node = '#!/bin/sh\necho v24\n' } = {}) {
  const app = path.join(pasta, 'Fluxo.app');
  fs.mkdirSync(path.join(app, 'Contents', 'MacOS'), { recursive: true });
  fs.mkdirSync(path.join(app, 'Contents', 'Resources'));
  fs.writeFileSync(path.join(app, 'Contents', 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>${id}</string>
<key>CFBundleExecutable</key><string>Fluxo</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>${versao}</string></dict></plist>`);
  // Um binário, como o de verdade: a assinatura de um script fica fora do arquivo
  // e se perderia ao criar o disco.
  fs.copyFileSync('/usr/bin/true', path.join(app, 'Contents', 'MacOS', 'Fluxo'));
  fs.writeFileSync(path.join(app, 'Contents', 'Resources', 'node'), node, { mode: 0o755 });
  execFileSync('codesign', ['--force', '-s', '-', app], { stdio: 'ignore' });
  return app;
}

let n = 0;
function criarDmg(versao, opcoes = {}) {
  const nome = `disco${++n}`;
  const pasta = path.join(TMP, nome);
  fs.mkdirSync(pasta);
  const app = criarApp(pasta, versao, opcoes);
  if (opcoes.adulterar) fs.appendFileSync(path.join(app, 'Contents', 'Resources', 'node'), '# mudou depois de assinar\n');
  const dmg = path.join(TMP, `${nome}.dmg`);
  // O mesmo comando do montar-app.sh. Um por vez: com vários ao mesmo tempo, o
  // hdiutil às vezes não solta o disco que criou, e ninguém mais consegue abri-lo.
  execFileSync('hdiutil', ['create', '-quiet', '-ov', '-volname', nome, '-srcfolder', pasta, '-format', 'UDZO', dmg], { stdio: 'ignore' });
  return { dmg, soma: createHash('sha256').update(fs.readFileSync(dmg)).digest('hex') };
}

const rodar = (...args) => JSON.parse(spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', process.env.VERBOSO ? 'inherit' : 'ignore'] })
  .stdout.trim().split('\n').pop());
const versaoDe = (app) => execFileSync('plutil',
  ['-extract', 'CFBundleShortVersionString', 'raw', '-o', '-', path.join(app, 'Contents', 'Info.plist')], { encoding: 'utf8' }).trim();

try {
  const casa = path.join(TMP, 'Aplicativos'); // pasta de "Aplicativos" de mentira
  fs.mkdirSync(casa);
  const app = criarApp(casa, '1.0.0');
  const dados = path.join(TMP, 'dados');
  fs.mkdirSync(dados);
  const db = new DatabaseSync(path.join(dados, 'fluxo.db'));
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE t (x); INSERT INTO t VALUES ('meu dado')");
  const bom = criarDmg('1.1.0');
  const adulterado = criarDmg('1.1.0', { adulterar: true });
  const outroApp = criarDmg('1.1.0', { id: 'com.outro.app' });
  const incompativel = criarDmg('1.1.0', { node: '#!/bin/sh\nexit 86\n' });

  // ── recusas: o app instalado fica como está, sem sobras ────────────────────
  const recusas = {
    'arquivo diferente do publicado': [bom, '0'.repeat(64), '1.1.0', 'nao-confere'],
    'versão diferente da anunciada': [bom, null, '1.2.0', 'nao-confere'],
    'app alterado depois de assinado': [adulterado, null, '1.1.0', 'nao-confere'],
    'outro aplicativo': [outroApp, null, '1.1.0', 'nao-confere'],
    'não roda neste Mac': [incompativel, null, '1.1.0', 'incompativel'],
  };
  for (const [nome, [d, soma, versao, erro]] of Object.entries(recusas)) {
    eq(`recusa: ${nome}`, rodar('preparar', d.dmg, soma ?? d.soma, versao, app), { erro });
  }
  eq('depois das recusas, só o app de antes', fs.readdirSync(casa), ['Fluxo.app']);
  eq('na versão de antes', versaoDe(app), '1.0.0');

  // ── troca sem versão preparada: devolve o app ao lugar ─────────────────────
  eq('troca sem nada preparado falha', rodar('trocar', app, dados, '1.0.0').erro, 'falhou');
  eq('e o app continua no lugar', versaoDe(app), '1.0.0');

  // ── pasta sem permissão de escrita ─────────────────────────────────────────
  if (process.getuid() !== 0) {
    fs.chmodSync(casa, 0o500);
    eq('pasta trancada: não prepara', 'erro' in rodar('preparar', bom.dmg, bom.soma, '1.1.0', app), true);
    fs.chmodSync(casa, 0o700);
  }

  // ── caminho feliz ──────────────────────────────────────────────────────────
  eq('prepara a versão nova', rodar('preparar', bom.dmg, bom.soma, '1.1.0', app), { ok: true });
  eq('sem mexer na que está em uso', versaoDe(app), '1.0.0');
  fs.rmSync(path.join(dados, 'backups'), { recursive: true, force: true });
  eq('troca', rodar('trocar', app, dados, '1.0.0'), { ok: true });
  eq('o app agora é o novo', versaoDe(app), '1.1.0');
  eq('e o anterior fica guardado até o novo abrir', versaoDe(path.join(casa, '.Fluxo-anterior.app')), '1.0.0');
  const [copia, ...outras] = fs.readdirSync(path.join(dados, 'backups'));
  eq('uma cópia dos dados', outras.length, 0);
  eq('com nome que o app aceita restaurar', /^fluxo-[A-Za-z0-9-]+\.db$/.test(copia), true);
  const c = new DatabaseSync(path.join(dados, 'backups', copia), { readOnly: true });
  eq('completa, inclusive o que estava no -wal', c.prepare('SELECT x FROM t').get().x, 'meu dado');
  c.close();
  db.close();
  eq('nenhum disco ficou montado', execFileSync('hdiutil', ['info'], { encoding: 'utf8' }).includes(TMP), false);
} finally {
  fs.rmSync(TMP, { recursive: true, force: true });
}

if (fails.length) {
  console.log(`${fails.length} falha(s) de ${pass + fails.length} verificações:\n`);
  fails.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  process.exit(1);
}
console.log(`tudo certo — ${pass} verificações`);
