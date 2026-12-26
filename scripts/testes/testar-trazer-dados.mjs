#!/usr/bin/env node
// Testes da cópia de dados para o Fluxo.app: `node scripts/testes/testar-trazer-dados.mjs`.
// Só pastas descartáveis em /tmp; nunca abre data/fluxo.db.
//
// O que está em jogo é o histórico financeiro inteiro de alguém, então cada caso
// confere os DOIS lados: o que chegou no app e que a origem não mudou um byte.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'mac', 'trazer-dados.mjs');
const TMP = fs.mkdtempSync('/tmp/fluxo-teste-trazer-');

let pass = 0;
const fails = [];
const eq = (nome, a, e) => {
  if (JSON.stringify(a) === JSON.stringify(e)) { pass++; return; }
  fails.push(`${nome}\n      esperado: ${JSON.stringify(e)}\n      obtido:   ${JSON.stringify(a)}`);
};

/** Cria uma instalação com o esquema REAL do app e `n` lançamentos. */
function instalacao(nome, n, { env, dados = 'data' } = {}) {
  const pasta = path.join(TMP, nome);
  const dir = path.join(pasta, dados);
  fs.mkdirSync(dir, { recursive: true });
  if (env) fs.writeFileSync(path.join(pasta, '.env.local'), env);
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
    const { getDb } = await import(${JSON.stringify(path.join(ROOT, 'lib/db.js'))});
    const ins = getDb().prepare("INSERT INTO transactions (date, description, amount_cents, category, source, hash) VALUES ('2026-01-15', ?, ?, 'food', 'manual', ?)");
    for (let i = 1; i <= ${n}; i++) ins.run('${nome} ' + i, -100 * i, '${nome}' + i);
  `], { env: { PATH: process.env.PATH, FLUXO_DATA_DIR: dir, NODE_NO_WARNINGS: '1' }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return pasta;
}

function trazer(origem, destino) {
  const r = spawnSync(process.execPath, [SCRIPT, origem, destino],
    { env: { PATH: process.env.PATH, NODE_NO_WARNINGS: '1' }, encoding: 'utf8' });
  return { ...JSON.parse(r.stdout.trim().split('\n').pop()), saida: r.status };
}

const ler = (arquivo, sql) => {
  const db = new DatabaseSync(arquivo, { readOnly: true });
  try { return db.prepare(sql).all().map(l => Object.values(l)[0]); } finally { db.close(); }
};
const descricoes = (pasta) => ler(path.join(pasta, 'fluxo.db'), 'SELECT description FROM transactions ORDER BY id');
const ajustes = (pasta) => ler(path.join(pasta, 'fluxo.db'), "SELECT key || '=' || value FROM settings ORDER BY key");
const digital = (arquivo) => createHash('sha256').update(fs.readFileSync(arquivo)).digest('hex');
const novoDestino = (nome) => { const d = path.join(TMP, nome); fs.mkdirSync(d); return d; };

try {
  // ── instalação comum, app ainda vazio ──────────────────────────────────────
  {
    const origem = instalacao('comum', 3);
    const banco = path.join(origem, 'data', 'fluxo.db');
    const antes = digital(banco);
    const destino = novoDestino('app-comum');
    eq('traz da pasta do projeto', trazer(origem, destino), { ok: true, lancamentos: 3, saida: 0 });
    eq('com as descrições certas', descricoes(destino), ['comum 1', 'comum 2', 'comum 3']);
    eq('a origem não mudou um byte', digital(banco), antes);
    eq('não sobra arquivo temporário', fs.readdirSync(destino).filter(f => f.startsWith('trazendo')), []);
    eq('o banco fica só para o dono', (fs.statSync(path.join(destino, 'fluxo.db')).mode & 0o777).toString(8), '600');
    eq('a versão do esquema vem junto',
      ler(path.join(destino, 'fluxo.db'), 'PRAGMA user_version'), ler(banco, 'PRAGMA user_version'));
  }

  // ── Fluxo antigo ABERTO, com lançamento que só existe no -wal ───────────────
  {
    const origem = instalacao('aberto', 2);
    const banco = path.join(origem, 'data', 'fluxo.db');
    const vivo = new DatabaseSync(banco);
    vivo.exec('PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0');
    vivo.exec("INSERT INTO transactions (date, description, amount_cents, category, source, hash) VALUES ('2026-01-16', 'so no wal', -5, 'food', 'manual', 'wal1')");
    const antes = [digital(banco), digital(`${banco}-wal`)];
    const destino = novoDestino('app-aberto');
    eq('traz com o Fluxo antigo aberto', trazer(origem, destino), { ok: true, lancamentos: 3, saida: 0 });
    eq('inclui o que ainda estava no -wal', descricoes(destino).at(-1), 'so no wal');
    eq('sem tocar no banco nem no -wal em uso', [digital(banco), digital(`${banco}-wal`)], antes);
    vivo.exec("INSERT INTO transactions (date, description, amount_cents, category, source, hash) VALUES ('2026-01-17', 'depois', -5, 'food', 'manual', 'wal2')");
    vivo.close();
    eq('o antigo continua gravando normalmente', descricoes(path.join(origem, 'data')).at(-1), 'depois');
    eq('e o app não muda junto', descricoes(destino).length, 3);
  }

  // ── idioma e moeda que só existem no .env.local ────────────────────────────
  {
    const env = 'SEGREDO_CLIENT=nao-copiar\nNEXT_PUBLIC_FLUXO_LOCALE="es-AR" # idioma\nexport NEXT_PUBLIC_FLUXO_CURRENCY=USD\n';
    const origem = instalacao('argentina', 1, { env });
    let destino = novoDestino('app-argentina');
    trazer(origem, destino);
    eq('leva idioma e moeda do .env.local, e nada além', ajustes(destino), ['currency=USD', 'locale=es-AR']);

    destino = novoDestino('app-argentina-data');
    trazer(path.join(origem, 'data'), destino);
    eq('também quando apontam direto para data/', ajustes(destino), ['currency=USD', 'locale=es-AR']);

    const db = new DatabaseSync(path.join(origem, 'data', 'fluxo.db'));
    db.exec("INSERT INTO settings VALUES ('locale', 'pt-BR')");
    db.close();
    destino = novoDestino('app-escolheu');
    trazer(origem, destino);
    eq('a escolha feita na tela vence o .env', ajustes(destino), ['currency=USD', 'locale=pt-BR']);
  }

  // ── banco em outro lugar e arquivo de backup avulso ────────────────────────
  {
    const origem = instalacao('fora', 2, { env: 'FLUXO_DATA_DIR=./meus-dados\n', dados: 'meus-dados' });
    eq('segue o FLUXO_DATA_DIR', trazer(origem, novoDestino('app-fora')).lancamentos, 2);
    eq('aceita um arquivo .db avulso',
      trazer(path.join(origem, 'meus-dados', 'fluxo.db'), novoDestino('app-avulso')).lancamentos, 2);
  }

  // ── app que já tinha dados: nada se perde ──────────────────────────────────
  {
    const origem = instalacao('nova', 4);
    const destino = path.join(instalacao('jatinha', 2), 'data');
    eq('substitui os dados do app', trazer(origem, destino), { ok: true, lancamentos: 4, saida: 0 });
    eq('pelos da origem', descricoes(destino)[0], 'nova 1');
    const copias = fs.readdirSync(path.join(destino, 'backups'));
    eq('com uma cópia dos antigos', copias.length, 1);
    eq('que o app aceita restaurar (mesmo padrão de nome da API)', /^fluxo-[A-Za-z0-9-]+\.db$/.test(copias[0]), true);
    eq('e que está completa',
      ler(path.join(destino, 'backups', copias[0]), 'SELECT description FROM transactions'), ['jatinha 1', 'jatinha 2']);

    // ── recusas: o app tem de ficar exatamente como estava ───────────────────
    const intacto = digital(path.join(destino, 'fluxo.db'));
    const vazia = path.join(TMP, 'vazia'); fs.mkdirSync(vazia);
    const texto = path.join(TMP, 'texto.db'); fs.writeFileSync(texto, 'isto não é um banco de dados, só um texto qualquer '.repeat(40));
    const outro = path.join(TMP, 'outro.db');
    const o = new DatabaseSync(outro); o.exec('CREATE TABLE receitas (id INTEGER)'); o.close();
    const ruim = path.join(TMP, 'ruim.db');
    const bytes = fs.readFileSync(path.join(origem, 'data', 'fluxo.db'));
    fs.writeFileSync(ruim, bytes.subarray(0, Math.floor(bytes.length / 2)));
    const trancado = path.join(instalacao('trancada', 1), 'data', 'fluxo.db');
    fs.chmodSync(trancado, 0o000);

    eq('pasta sem Fluxo', trazer(vazia, destino).erro, 'nao-encontrado');
    eq('pasta que não existe', trazer(path.join(TMP, 'nada'), destino).erro, 'nao-encontrado');
    eq('arquivo que não é banco', trazer(texto, destino).erro, 'nao-e-fluxo');
    eq('banco de outro programa', trazer(outro, destino).erro, 'nao-e-fluxo');
    eq('banco cortado pela metade', ['danificado', 'nao-e-fluxo', 'falhou'].includes(trazer(ruim, destino).erro), true);
    if (process.getuid?.() !== 0) eq('sem permissão de leitura', trazer(trancado, destino).erro, 'sem-permissao');
    eq('a própria pasta do app', trazer(destino, destino).erro, 'mesma-pasta');
    fs.chmodSync(trancado, 0o600);

    eq('nenhuma recusa mexeu nos dados do app', digital(path.join(destino, 'fluxo.db')), intacto);
    eq('nem deixou sobras', fs.readdirSync(destino).filter(f => f.startsWith('trazendo')), []);
  }
} finally {
  fs.rmSync(TMP, { recursive: true, force: true });
}

if (fails.length) {
  console.log(`${fails.length} falha(s) de ${pass + fails.length} verificações:\n`);
  fails.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  process.exit(1);
}
console.log(`tudo certo — ${pass} verificações`);
