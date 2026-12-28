#!/usr/bin/env node
// Testes da troca de idioma em runtime: `node scripts/testes/testar-idioma.mjs`.
// Exit 1 se algo falhar. Roda sobre um banco descartável em /tmp — nunca toca
// data/fluxo.db.
//
// O que está sendo protegido aqui:
//
//  1. Trocar o idioma muda texto, mês e ordem de data — mas NÃO a moeda. Os
//     valores no banco são centavos sem moeda; se a moeda seguisse o idioma, um
//     saldo de R$ 1.000 viraria $ 1.000 em pesos sem conversão nenhuma. É o erro
//     mais caro que esta funcionalidade poderia introduzir.
//  2. Nada de formatação pode ser calculado na carga do módulo. Um `const` com
//     Intl no topo do arquivo passa nos testes na primeira execução e mente na
//     segunda — por isso os testes abaixo trocam o locale VÁRIAS vezes e
//     conferem o resultado a cada troca.
//  3. Idioma inválido no banco cai no padrão em vez de quebrar a tela.

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const TMP = fs.mkdtempSync('/tmp/fluxo-teste-idioma-');
process.env.FLUXO_DATA_DIR = path.join(TMP, 'data');
fs.mkdirSync(process.env.FLUXO_DATA_DIR, { recursive: true });

const DB_REAL = path.join(ROOT, 'data', 'fluxo.db');
const antes = fs.existsSync(DB_REAL) ? fs.statSync(DB_REAL) : null;

const { getDb, setSetting, getSetting, localeSettings, localeWasChosen } =
  await import(path.join(ROOT, 'lib/db.js'));
const { t } = await import(path.join(ROOT, 'lib/i18n/index.js'));
const { fmtMoney, fmtMoneyIn, fmtMonthLong, fmtDate, currencySymbol } =
  await import(path.join(ROOT, 'lib/format.js'));
const { categorize } = await import(path.join(ROOT, 'lib/categorizer.js'));
const { resolveLocale, resolveCurrency, DEFAULT_LOCALE, localeFromAcceptLanguage, currencyFromAcceptLanguage } =
  await import(path.join(ROOT, 'lib/config.js'));
const { setBrowserLocale } = await import(path.join(ROOT, 'lib/locale-state.js'));

// Lido do próprio db.js: o teste da migração v7 fixava o número 7 e passou a
// falhar na v8 sem que nada estivesse errado. Um teste que quebra a cada
// esquema novo treina a pessoa a ignorá-lo.
const SCHEMA_ATUAL = Number(
  fs.readFileSync(path.join(ROOT, 'lib/db.js'), 'utf8')
    .match(/const SCHEMA_VERSION = (\d+)/)[1]);

let pass = 0;
const fails = [];

// O Intl separa símbolo e número com ESPAÇO NÃO SEPARÁVEL (U+00A0), e algumas
// versões do ICU usam o estreito (U+202F). Comparar com espaço comum falha por
// um caractere invisível — erro que custa meia hora para enxergar. Normaliza-se
// só o espaço; o resto é comparado literalmente.
const norm = (v) => typeof v === 'string' ? v.replace(/[  ]/g, ' ') : v;

const eq = (nome, a, e) => {
  if (norm(a) === norm(e)) { pass++; return; }
  fails.push(`${nome}\n      esperado: ${JSON.stringify(e)}\n      obtido:   ${JSON.stringify(a)}`);
};
const ok = (nome, cond, detalhe = '') => {
  if (cond) { pass++; return; }
  fails.push(nome + (detalhe ? `\n      ${detalhe}` : ''));
};
const sec = (s) => console.log(`\n\x1b[1m${s}\x1b[0m`);

const db = getDb();

sec('Estado inicial');
// A instalação nova nasce SEM idioma gravado. A ausência é o que permite seguir
// o navegador; gravar o padrão no primeiro boot transformaria palpite em
// decisão e obrigaria quem fala espanhol a desfazer na mão.
ok('não grava idioma no primeiro boot', getSetting(db, 'locale') == null);
ok('não grava moeda no primeiro boot', getSetting(db, 'currency') == null);
ok('e sabe que ninguém escolheu ainda', localeWasChosen(db) === false);
eq('sem nada, cai no padrão', resolveLocale(), DEFAULT_LOCALE);
eq('e a moeda acompanha o padrão', resolveCurrency(), 'BRL');

sec('Accept-Language → idioma');
const al = localeFromAcceptLanguage;
eq('exato', al('es-ES,es;q=0.9,en;q=0.8'), 'es-ES');
eq('caixa alta/baixa não importa', al('ES-es'), 'es-ES');
eq('espanhol de outro país cai no espanhol que existe', al('es-MX,es;q=0.9'), 'es-ES');
eq('espanhol genérico também', al('es'), 'es-ES');
eq('Espanha abre na moeda do idioma', currencyFromAcceptLanguage('es-ES,es;q=0.9'), null);
eq('espanhol de fora continua em pesos', currencyFromAcceptLanguage('es-AR,es;q=0.9'), 'ARS');
eq('português não mexe na moeda', currencyFromAcceptLanguage('pt-BR,es;q=0.5'), null);
eq('português de Portugal cai no português que existe', al('pt-PT'), 'pt-BR');
// Peso (q=) manda: o navegador diz o que prefere, e a ordem do texto pode mentir.
eq('respeita o peso q=, não a ordem', al('en;q=0.5,es-ES;q=0.9'), 'es-ES');
eq('idioma não suportado não vira palpite', al('en-US,en;q=0.9'), null);
eq('curinga é ignorado', al('*'), null);
eq('cabeçalho vazio', al(''), null);
eq('cabeçalho ausente', al(undefined), null);

sec('Detecção na primeira execução');
setBrowserLocale('es-ES', 'ARS');
eq('sem escolha gravada, o navegador decide', localeSettings(db).locale, 'es-ES');
eq('e a moeda vem junto', localeSettings(db).currency, 'ARS');
setBrowserLocale('es-ES');
eq('da Espanha, em euros', localeSettings(db).currency, 'EUR');
ok('texto sai em espanhol', t('dash.income') === 'Ingresos', t('dash.income'));
ok('ainda assim nada foi gravado', localeWasChosen(db) === false);

// O ponto que separa palpite de decisão: uma vez escolhido, o navegador perde.
setSetting(db, 'locale', 'pt-BR');
eq('escolha da tela vence o navegador', localeSettings(db).locale, 'pt-BR');
ok('e texto acompanha', t('dash.income') === 'Entradas');
db.prepare("DELETE FROM settings WHERE key = 'locale'").run();
eq('apagando a escolha, o palpite volta', localeSettings(db).locale, 'es-ES');
setSetting(db, 'locale', 'pt-BR');
setSetting(db, 'currency', 'BRL');
eq('resolveLocale concorda com o banco', resolveLocale(), DEFAULT_LOCALE);

sec('Troca de idioma');
setSetting(db, 'locale', 'es-ES');
eq('locale ativo mudou', resolveLocale(), 'es-ES');
eq('texto mudou', t('dash.income'), 'Ingresos');
eq('mês mudou', fmtMonthLong('2026-07'), 'Julio 2026');
eq('categoria canônica mudou', t('cat.food'), 'Alimentación');

setSetting(db, 'locale', 'pt-BR');
eq('volta para português', t('dash.income'), 'Entradas');
eq('mês volta', fmtMonthLong('2026-07'), 'Julho 2026');

// Ida e volta várias vezes: pega formatador que ficou preso na carga do módulo
sec('Idempotência (formatador não pode ficar preso)');
for (let i = 0; i < 3; i++) {
  setSetting(db, 'locale', 'es-ES');
  eq(`ciclo ${i + 1}: es-ES`, t('dash.expenses'), 'Gastos');
  setSetting(db, 'locale', 'pt-BR');
  eq(`ciclo ${i + 1}: pt-BR`, t('dash.expenses'), 'Saídas');
}

sec('Espanhol da Espanha');
{
  db.prepare("DELETE FROM settings WHERE key IN ('locale', 'currency')").run();
  setBrowserLocale('es-ES');
  eq('abre no idioma e na moeda da Espanha', JSON.stringify(localeSettings(db)),
    JSON.stringify({ locale: 'es-ES', currency: 'EUR' }));
  eq('texto próprio', t('dash.expenses'), 'Gastos');
  eq('milhar com ponto em quatro dígitos', fmtMoney(129087).replace(/\s/g, ' '), '1.290,87 €');
  eq('dólar também', fmtMoneyIn(129087, 'USD').replace(/\s/g, ' '), '1.290,87 US$');
  for (const [desc, cat] of [
    ['COMPRA MERCADONA VALENCIA', 'food'], ['UBER EATS MADRID', 'food'], ['UBER TRIP', 'transport'],
    ['RECIBO IBERDROLA', 'housing'], ['COMPRA INTERNET EN AMAZON', 'shopping'], ['NOMINA DICIEMBRE', 'income'],
    ['ACCIDENTAL', 'to_review'], ['BIZUM DE ANA', 'to_review'],
  ]) eq(`categoria: ${desc}`, categorize(desc), cat);
  setSetting(db, 'locale', 'pt-BR');
  setBrowserLocale(null);
}

sec('Moeda é independente do idioma');
setSetting(db, 'locale', 'pt-BR');
setSetting(db, 'currency', 'BRL');
eq('base: real em português', fmtMoney(123456), 'R$ 1.234,56');
setSetting(db, 'locale', 'es-ES');
ok('trocar idioma NÃO troca a moeda', resolveCurrency() === 'BRL',
  `moeda virou ${resolveCurrency()} — valores em reais seriam lidos como pesos`);
ok('valor segue identificado como real', fmtMoney(123456).includes('BRL') || fmtMoney(123456).includes('R$'),
  `formatou como "${fmtMoney(123456)}"`);

setSetting(db, 'currency', 'ARS');
eq('trocar a moeda explicitamente funciona', currencySymbol(), '$');
eq('com pesos, comércio da Argentina', categorize('MONOTRIBUTO'), 'financial');
eq('valor em pesos', fmtMoney(123456).replace(/\s/g, ' '), '1.234,56 $');

setSetting(db, 'locale', 'pt-BR');
ok('moeda continua ARS depois de voltar o idioma', resolveCurrency() === 'ARS');

sec('Formato de data e persistência');
setSetting(db, 'currency', 'BRL');
eq('data no formato local', fmtDate('2026-07-26'), '26/07/2026');
eq('settings sobrevivem', JSON.stringify(localeSettings(db)),
  JSON.stringify({ locale: 'pt-BR', currency: 'BRL' }));

sec('Valor inválido não quebra a tela');
setBrowserLocale(null);   // sem palpite de navegador para atrapalhar a leitura
setSetting(db, 'locale', 'xx-YY');
eq('idioma desconhecido cai no padrão', resolveLocale(), DEFAULT_LOCALE);
ok('e ainda traduz', t('dash.income') === 'Entradas');
setSetting(db, 'locale', 'pt-BR');

sec('Migração v7 — instalação antiga volta a detectar');
// Reproduz uma instalação da v4.3.1: idioma semeado no primeiro boot, esquema
// na versão 6. Precisa de OUTRO processo porque getDb() é singleton de módulo.
{
  const dir = path.join(TMP, 'antiga');
  fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
  const rodar = (codigo) => execFileSync(
    process.execPath, ['--input-type=module', '-e', codigo],
    { cwd: ROOT, env: { ...process.env, FLUXO_DATA_DIR: path.join(dir, 'data') }, encoding: 'utf8' },
  ).trim();

  // passo 1: nasce "antiga" — locale gravado, user_version = 6
  rodar(`
    const { getDb, setSetting } = await import('${ROOT}/lib/db.js');
    const db = getDb();
    setSetting(db, 'locale', 'pt-BR');
    db.exec('PRAGMA user_version = 6');
  `);

  // passo 2: abre com a v7 — a semente sai, a escolha humana fica
  const depoisDaMigracao = rodar(`
    const { getDb, getSetting } = await import('${ROOT}/lib/db.js');
    const db = getDb();
    console.log(JSON.stringify({
      locale: getSetting(db, 'locale') ?? null,
      versao: db.prepare('PRAGMA user_version').get().user_version,
    }));
  `);
  const m = JSON.parse(depoisDaMigracao);
  eq('semente de idioma foi removida', m.locale, null);
  eq('esquema subiu para a versão atual', m.versao, SCHEMA_ATUAL);

  // passo 3: quem escolheu o antigo espanhol da Argentina passa para o da
  // Espanha SEM trocar a moeda, que vinha do idioma e nunca foi gravada
  const dir2 = path.join(TMP, 'escolhida');
  fs.mkdirSync(path.join(dir2, 'data'), { recursive: true });
  const rodar2 = (codigo) => execFileSync(
    process.execPath, ['--input-type=module', '-e', codigo],
    { cwd: ROOT, env: { ...process.env, FLUXO_DATA_DIR: path.join(dir2, 'data') }, encoding: 'utf8' },
  ).trim();
  rodar2(`
    const { getDb, setSetting } = await import('${ROOT}/lib/db.js');
    const db = getDb();
    setSetting(db, 'locale', 'es-AR');
    db.exec('PRAGMA user_version = 6');
  `);
  const preservado = rodar2(`
    const { getDb, getSetting } = await import('${ROOT}/lib/db.js');
    const db = getDb();
    console.log(getSetting(db, 'locale') + ' ' + getSetting(db, 'currency'));
  `);
  eq('es-AR vira es-ES e continua em pesos', preservado, 'es-ES ARS');
}

sec('Next 15: o layout espera os cabeçalhos');
{
  // headers() é assíncrono e está num try que engole erro: sem `await`, a
  // detecção do idioma pararia de funcionar sem nenhum aviso.
  const layout = fs.readFileSync(path.join(ROOT, 'app/layout.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  ok('headers() sempre com await', /\(await headers\(\)\)/.test(layout) && !/(?<!await )headers\(\)/.test(layout));
  ok('currentSettings() sempre com await',
    (layout.match(/await currentSettings\(\)/g) || []).length === 2 &&
    (layout.match(/currentSettings\(\)/g) || []).length === 3);
}

sec('Manifesto: nome e atalhos do app instalado pelo navegador');
{
  register('data:text/javascript,' + encodeURIComponent(`
    export const resolve = (s, c, n) => n(s.startsWith('@/') ? ${JSON.stringify(pathToFileURL(ROOT).href)} + '/' + s.slice(2) + (s === '@/lib/i18n' ? '/index.js' : '.js') : s, c);
  `));
  const m = await import(path.join(ROOT, 'app/manifest.js'));
  const atalho = (l) => { setSetting(getDb(), 'locale', l); return m.default().shortcuts[0].name; };
  eq('em espanhol', atalho('es-ES'), 'Añadir gasto');
  eq('em português', atalho('pt-BR'), 'Lançar despesa');
  eq('não é congelado na montagem', m.dynamic, 'force-dynamic');
}

sec('data/fluxo.db intacto');
const depois = fs.existsSync(DB_REAL) ? fs.statSync(DB_REAL) : null;
ok('banco real não foi tocado',
  (antes === null && depois === null) ||
  (antes && depois && antes.size === depois.size && +antes.mtime === +depois.mtime));

fs.rmSync(TMP, { recursive: true, force: true });

console.log('\n' + '─'.repeat(72));
if (fails.length) {
  console.log(`\x1b[31m${fails.length} falha(s)\x1b[0m de ${pass + fails.length} verificações:\n`);
  fails.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  process.exit(1);
}
console.log(`\x1b[32mtudo certo\x1b[0m — ${pass} verificações`);
