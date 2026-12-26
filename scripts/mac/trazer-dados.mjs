// Copia os dados de outra instalação do Fluxo para o Fluxo.app.
//
//   node trazer-dados.mjs <origem> <pasta de dados do app>
//
// <origem> pode ser a pasta do projeto, a pasta data/ ou um arquivo .db (backup).
// Quem chama é o Fluxo.swift, com o servidor do app PARADO. A última linha da
// saída é um JSON: { ok, lancamentos } ou { erro }.
//
// A origem é aberta só para leitura e nunca é alterada, mesmo que o Fluxo antigo
// esteja aberto. O app só troca de banco depois de a cópia estar pronta e
// conferida; se já tinha dados, eles vão antes para backups/.

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

class Recusa extends Error {}

const VARIAVEIS = ['NEXT_PUBLIC_FLUXO_LOCALE', 'NEXT_PUBLIC_FLUXO_CURRENCY', 'FLUXO_DATA_DIR'];

/** Só as três variáveis do Fluxo: o .env.local pode ter credenciais de terceiros. */
function lerEnv(pasta) {
  const env = {};
  for (const nome of ['.env.local', '.env']) {
    let texto = '';
    try { texto = fs.readFileSync(path.join(pasta, nome), 'utf8'); } catch { continue; }
    for (const linha of texto.split(/\r?\n/)) {
      const [, chave, bruto] = linha.match(/^\s*(?:export\s+)?([A-Z_]+)\s*=\s*(.*)$/) || [];
      if (!VARIAVEIS.includes(chave) || chave in env) continue;
      const valor = bruto.match(/^(["'])(.*?)\1/)?.[2] ?? bruto.replace(/\s+#.*$/, '').trim();
      if (valor) env[chave] = valor;
    }
  }
  return env;
}

/** Acha o banco e, quando houver, o .env da instalação dona dele. */
function localizar(origem) {
  if (fs.statSync(origem, { throwIfNoEntry: false })?.isFile()) return { banco: origem, env: {} };
  const env = lerEnv(origem);
  const candidatos = [
    env.FLUXO_DATA_DIR && [path.resolve(origem, env.FLUXO_DATA_DIR, 'fluxo.db'), env],
    [path.join(origem, 'data', 'fluxo.db'), env],
    // apontaram direto para data/: o .env mora na pasta de cima
    [path.join(origem, 'fluxo.db'), lerEnv(path.dirname(origem))],
  ].filter(Boolean);
  const achado = candidatos.find(([b]) => fs.existsSync(b));
  if (!achado) throw new Recusa('nao-encontrado');
  return { banco: achado[0], env: achado[1] };
}

const contar = (db) => db.prepare('SELECT COUNT(*) AS n FROM transactions').get().n;
const resumo = (db) => JSON.stringify(
  db.prepare('SELECT COUNT(*) AS n, SUM(amount_cents) AS s, MAX(id) AS m FROM transactions').get());

function conferir(db) {
  let tabelas;
  try {
    tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name);
  } catch {
    throw new Recusa('nao-e-fluxo'); // não é um arquivo SQLite
  }
  if (!['transactions', 'categories', 'batches', 'rules'].every(n => tabelas.includes(n))) {
    throw new Recusa('nao-e-fluxo');
  }
  if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Recusa('danificado');
}

function trazer(origem, destino) {
  const { banco, env } = localizar(path.resolve(origem));
  const atual = path.join(destino, 'fluxo.db');
  if (fs.existsSync(atual) && fs.realpathSync(banco) === fs.realpathSync(atual)) throw new Recusa('mesma-pasta');
  // O SQLite responde "não consegui abrir" para tudo; aqui dá para saber se foi
  // o macOS que negou o acesso à pasta.
  fs.closeSync(fs.openSync(banco, 'r'));

  const carimbo = new Date().toISOString().replace(/[-:.TZ]/g, '');
  fs.mkdirSync(path.join(destino, 'backups'), { recursive: true, mode: 0o700 });
  const nova = path.join(destino, `trazendo-${carimbo}.db`);
  try {
    // VACUUM INTO, e não copiar o arquivo: os lançamentos recentes podem estar
    // ainda no fluxo.db-wal, e a cópia sairia sem eles.
    const fonte = new DatabaseSync(banco, { readOnly: true });
    const esperado = [];
    try {
      fonte.exec('PRAGMA busy_timeout = 5000');
      conferir(fonte);
      // Antes e depois: o Fluxo antigo pode gravar algo enquanto a cópia é feita.
      esperado.push(resumo(fonte));
      fonte.prepare('VACUUM INTO ?').run(nova);
      esperado.push(resumo(fonte));
    } finally { fonte.close(); }
    fs.chmodSync(nova, 0o600);

    const copia = new DatabaseSync(nova);
    let lancamentos;
    try {
      conferir(copia);
      if (!esperado.includes(resumo(copia))) throw new Error('a cópia não confere com a origem');
      lancamentos = contar(copia);
      // Idioma e moeda declarados no .env não estão no banco. Sem isto, uma
      // instalação em pesos abriria aqui mostrando os mesmos números em reais.
      copia.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
      const semear = copia.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
      if (env.NEXT_PUBLIC_FLUXO_LOCALE) semear.run('locale', env.NEXT_PUBLIC_FLUXO_LOCALE);
      if (env.NEXT_PUBLIC_FLUXO_CURRENCY) semear.run('currency', env.NEXT_PUBLIC_FLUXO_CURRENCY);
    } finally { copia.close(); }

    if (fs.existsSync(atual)) {
      const velho = new DatabaseSync(atual);
      try {
        velho.prepare('VACUUM INTO ?').run(path.join(destino, 'backups', `fluxo-antes-de-trazer-${carimbo}.db`));
      } finally { velho.close(); }
      fs.chmodSync(path.join(destino, 'backups', `fluxo-antes-de-trazer-${carimbo}.db`), 0o600);
    }
    // Um -wal do banco antigo seria aplicado sobre o novo e o corromperia.
    for (const resto of ['-wal', '-shm']) fs.rmSync(atual + resto, { force: true });
    fs.renameSync(nova, atual);
    return lancamentos;
  } finally {
    for (const resto of ['', '-wal', '-shm', '-journal']) fs.rmSync(nova + resto, { force: true });
  }
}

const [origem, destino] = process.argv.slice(2);
try {
  if (!origem || !destino) throw new Error('uso: trazer-dados.mjs <origem> <destino>');
  console.log(JSON.stringify({ ok: true, lancamentos: trazer(origem, destino) }));
} catch (e) {
  console.error(e.stack);
  const semPermissao = e.code === 'EPERM' || e.code === 'EACCES';
  console.log(JSON.stringify({ erro: e instanceof Recusa ? e.message : semPermissao ? 'sem-permissao' : 'falhou' }));
  process.exitCode = 1;
}
