#!/usr/bin/env node
// Verificador de i18n: roda com `node scripts/testes/verificar-i18n.mjs`.
//
// Por que existe: `t()` cai no dicionário pt-BR quando a chave falta no locale
// ativo. Isso evita tela quebrada, mas esconde tradução esquecida: quem usa o
// app em espanhol veria uma frase em português no meio da tela e pensaria que é
// assim mesmo. Este script transforma esse silêncio em erro de CI.
//
// Confere:
//   1. toda chave usada no código existe em todos os dicionários
//   2. os dicionários têm exatamente o mesmo conjunto de chaves
//   3. as 12 categorias canônicas têm nome em todos os locales
//   4. nenhuma tradução ficou idêntica ao português (cópia esquecida)
//   5. nenhum voseo nem palavra da Argentina no es-ES
//
// Exit 1 se algo falhar.

import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const rel = (p) => path.relative(ROOT, p);

const LOCALES = ['pt-BR', 'es-ES'];
const dicts = {};
for (const loc of LOCALES) {
  dicts[loc] = (await import(path.join(ROOT, 'lib/i18n', `${loc}.js`))).default;
}
const { CATEGORY_SEED } = await import(path.join(ROOT, 'lib/categories.js'));

// ── coleta das chaves usadas no código ─────────────────────────────────────
const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      // os dicionários em si não são "uso" de chave
      if (!/node_modules|\.next|lib\/i18n/.test(p)) walk(p);
    } else if (e.name.endsWith('.js')) files.push(p);
  }
}
['app', 'components', 'lib'].forEach(d => walk(path.join(ROOT, d)));

const used = new Map(); // chave → primeiro arquivo que a usa
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\bt\(\s*'([^']+)'/g)) {
    if (!used.has(m[1])) used.set(m[1], f);
  }
  // tn(n, 'chave') expande para chave.one / chave.other
  for (const m of src.matchAll(/\btn\(\s*[^,]+,\s*'([^']+)'/g)) {
    for (const s of ['one', 'other']) {
      if (!used.has(`${m[1]}.${s}`)) used.set(`${m[1]}.${s}`, f);
    }
  }
}

// ── verificações ───────────────────────────────────────────────────────────
const falhas = [];
const avisos = [];

for (const loc of LOCALES) {
  for (const [key, file] of used) {
    if (!(key in dicts[loc])) {
      falhas.push(`chave '${key}' usada em ${rel(file)} não existe em ${loc}`);
    }
  }
}

const [a, ...outros] = LOCALES;
for (const b of outros) {
  for (const k of Object.keys(dicts[a])) {
    if (!(k in dicts[b])) falhas.push(`chave '${k}' existe em ${a} mas falta em ${b}`);
  }
  for (const k of Object.keys(dicts[b])) {
    if (!(k in dicts[a])) falhas.push(`chave '${k}' existe em ${b} mas falta em ${a}`);
  }
}

// Os {marcadores} também: um "{n}" esquecido some com o número na tela.
const marcadores = (s) => [...new Set(String(s).match(/\{\w+\}/g) || [])].sort().join(' ');
for (const [k, v] of Object.entries(dicts['es-ES'])) {
  if (marcadores(v) !== marcadores(dicts['pt-BR'][k])) {
    falhas.push(`'${k}' em es-ES não tem os mesmos {marcadores} de pt-BR`);
  }
}

for (const [key] of CATEGORY_SEED.map(s => [s[0]])) {
  for (const loc of LOCALES) {
    if (!dicts[loc][`cat.${key}`]) falhas.push(`categoria '${key}' sem nome em ${loc}`);
  }
}

// Tradução idêntica ao português: pode ser legítima (nome próprio, "Total",
// "Transporte") — daí ser AVISO, não falha. Uma lista de exceções conhecidas
// evita ruído.
const IGUAL_OK = new Set([
  'app.name', 'export.csvHead', 'bank.generic.ofx', 'bank.generic.csv',
]);
const iguaisEsperados = /^(cat\.|month\.|bank\.)/;
for (const [k, v] of Object.entries(dicts['pt-BR'])) {
  if (IGUAL_OK.has(k) || iguaisEsperados.test(k)) continue;
  if (typeof v === 'string' && dicts['es-ES'][k] === v && v.length > 3) {
    avisos.push(`'${k}' idêntica nos dois idiomas: ${JSON.stringify(v.slice(0, 50))}`);
  }
}

// O es-ES nasceu do espanhol da Argentina. Palavra ou voseo de lá é FALHA, não
// aviso: apareceria na tela de quem está na Espanha.
const ACENTO_OK = new Set(['está', 'aquí', 'ahí', 'así', 'qué', 'más', 'además', 'demás',
  'después', 'atrás', 'través', 'estás', 'interés', 'portugués', 'creará', 'pedirá', 'ignorará', 'esté', 'sí']);
const ARGENTINO = new RegExp('(?<!\\p{L})(vos|sos|acá|computadoras?|egresos?|resumen|resúmenes|respaldos?|' +
  'promedios?|plata|cuotas?(?! de autónomos)|expensas|monotributo|salteados?|períodos?|pendrives?|impagas?|' +
  'centavos|cotización|caja de ahorro|cargad[oa]s?|agregar|prende[rd]?|celular|presets?|rollover)(?!\\p{L})', 'iu');
for (const [k, v] of Object.entries(dicts['es-ES'])) {
  const achado = String(v).match(ARGENTINO)?.[0] ??
    (String(v).match(/\p{L}+[áéí]s?(?!\p{L})/gu) || []).find(p => !ACENTO_OK.has(p.toLowerCase()));
  if (achado) falhas.push(`'${k}' em es-ES usa "${achado}", que é da Argentina: ${JSON.stringify(String(v).slice(0, 80))}`);
}

// ── relatório ──────────────────────────────────────────────────────────────
const nChaves = Object.keys(dicts['pt-BR']).length;
console.log(`chaves usadas no código: ${used.size}`);
LOCALES.forEach(l => console.log(`dicionário ${l}: ${Object.keys(dicts[l]).length} chaves`));

if (avisos.length) {
  console.log(`\navisos (${avisos.length}) — não falham o build, revise com olho humano:`);
  console.log('  · "idêntica nos dois idiomas" costuma ser cognato legítimo (Total, Saldo).');
  avisos.forEach(m => console.log('  ~', m));
}
if (falhas.length) {
  console.log(`\nFALHAS (${falhas.length}):`);
  falhas.forEach(m => console.log('  ✗', m));
  process.exit(1);
}
console.log(`\nOK — ${used.size} chaves usadas, ${nChaves} definidas nos ${LOCALES.length} idiomas, nenhuma faltando.`);
