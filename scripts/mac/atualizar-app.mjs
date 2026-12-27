// Troca o Fluxo.app por uma versão nova já baixada. Quem chama é o Atualizacao.swift.
//
//   node atualizar-app.mjs preparar <dmg> <sha256> <versão> <Fluxo.app instalado>
//   node atualizar-app.mjs trocar <Fluxo.app instalado> <pasta de dados> <versão atual>
//
// São duas etapas para o Fluxo ficar fora do ar o mínimo possível: `preparar`
// roda com o servidor aberto e deixa a versão nova conferida ao lado da atual;
// `trocar` roda com o servidor parado e só renomeia. A última linha da saída é
// um JSON: { ok } ou { erro }.
//
// A versão anterior fica guardada até a nova abrir de verdade (é ela que apaga).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

class Recusa extends Error {}

// Na mesma pasta do app: renomear só é instantâneo dentro do mesmo disco.
const vizinho = (app, nome) => path.join(path.dirname(app), nome);
const nova = (app) => vizinho(app, '.Fluxo-atualizando.app');
const anterior = (app) => vizinho(app, '.Fluxo-anterior.app');

const plist = (app, chave) => execFileSync('/usr/bin/plutil',
  ['-extract', chave, 'raw', '-o', '-', path.join(app, 'Contents', 'Info.plist')], { encoding: 'utf8' }).trim();

/** Time de desenvolvimento da assinatura, ou null se ela for só local. */
function equipe(app) {
  const r = spawnSync('/usr/bin/codesign', ['-dv', app], { encoding: 'utf8' });
  const id = `${r.stderr}`.match(/^TeamIdentifier=(.+)$/m)?.[1];
  return id && id !== 'not set' ? id : null;
}

function preparar(dmg, sha256, versao, app) {
  const soma = createHash('sha256').update(fs.readFileSync(dmg)).digest('hex');
  if (soma !== sha256.toLowerCase()) throw new Recusa('nao-confere');

  const ponto = fs.mkdtempSync(path.join(os.tmpdir(), 'fluxo-dmg-'));
  let montado = false;
  let pronta = false;
  try {
    execFileSync('/usr/bin/hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', ponto, dmg]);
    montado = true;
    const origem = path.join(ponto, 'Fluxo.app');
    if (!fs.existsSync(origem)) throw new Recusa('nao-confere');

    fs.rmSync(nova(app), { recursive: true, force: true });
    execFileSync('/usr/bin/ditto', [origem, nova(app)]);

    // Confere a CÓPIA, que é o que vai rodar.
    if (spawnSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', nova(app)]).status !== 0) throw new Recusa('nao-confere');
    if (plist(nova(app), 'CFBundleIdentifier') !== 'com.fluxo.app') throw new Recusa('nao-confere');
    if (plist(nova(app), 'CFBundleShortVersionString') !== versao) throw new Recusa('nao-confere');
    // Depois que o Fluxo tiver assinatura da Apple, só aceita a mesma.
    const atual = equipe(app);
    if (atual && equipe(nova(app)) !== atual) throw new Recusa('nao-confere');
    // Pega Mac de outra arquitetura ou macOS antigo demais antes da troca.
    if (spawnSync(path.join(nova(app), 'Contents', 'Resources', 'node'), ['-v']).status !== 0) throw new Recusa('incompativel');
    pronta = true;
  } finally {
    if (montado) spawnSync('/usr/bin/hdiutil', ['detach', '-quiet', '-force', ponto]);
    // rmdir, e não rm: se o disco não desmontou, falha em vez de apagar algo.
    try { fs.rmdirSync(ponto); } catch {}
    if (!pronta) fs.rmSync(nova(app), { recursive: true, force: true });
  }
}

function trocar(app, dados, versaoAtual) {
  const banco = path.join(dados, 'fluxo.db');
  if (fs.existsSync(banco)) {
    // A versão nova pode mudar o formato do banco; esta cópia permite voltar.
    const pasta = path.join(dados, 'backups');
    fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
    const carimbo = new Date().toISOString().replace(/[-:.TZ]/g, '');
    const copia = path.join(pasta, `fluxo-antes-de-atualizar-${versaoAtual.replace(/\W/g, '-')}-${carimbo}.db`);
    const db = new DatabaseSync(banco);
    try { db.prepare('VACUUM INTO ?').run(copia); } finally { db.close(); }
    fs.chmodSync(copia, 0o600);
  }

  fs.rmSync(anterior(app), { recursive: true, force: true });
  fs.renameSync(app, anterior(app));
  try {
    fs.renameSync(nova(app), app);
  } catch (e) {
    fs.renameSync(anterior(app), app); // nunca deixar a pessoa sem aplicativo
    throw e;
  }
}

const [etapa, ...args] = process.argv.slice(2);
try {
  if (etapa === 'preparar') preparar(...args);
  else if (etapa === 'trocar') trocar(...args);
  else throw new Error(`etapa desconhecida: ${etapa}`);
  console.log(JSON.stringify({ ok: true }));
} catch (e) {
  console.error(e.stack);
  const semPermissao = ['EPERM', 'EACCES', 'EROFS'].includes(e.code);
  console.log(JSON.stringify({ erro: e instanceof Recusa ? e.message : semPermissao ? 'sem-permissao' : 'falhou' }));
  process.exitCode = 1;
}
