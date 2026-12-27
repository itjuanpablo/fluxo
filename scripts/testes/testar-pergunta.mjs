#!/usr/bin/env node
// Pergunte ao Fluxo (lib/pergunta.js): a frase vira a conta certa, ou é recusada.
// Um número certo para a pergunta errada é o defeito que este teste procura.

import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const { interpretarPergunta, responderPergunta } =
  await import(pathToFileURL(path.join(ROOT, 'lib/pergunta.js')).href);

let falhas = 0;
const eq = (nome, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  if (!ok) falhas++;
  console.log(`  ${ok ? 'ok  ' : 'FALHA'} ${nome}${ok ? '' : `\n        obtido:   ${JSON.stringify(a)}\n        esperado: ${JSON.stringify(b)}`}`);
};

const hoje = new Date(2026, 8, 16, 22, 30); // quarta, 16/09/2026, à noite
const categorias = [
  { key: 'food', label: 'Alimentação' }, { key: 'padaria', label: 'Padaria', parent_key: 'food' },
  { key: 'transport', label: 'Transporte' }, { key: 'subscriptions', label: 'Assinaturas' },
  { key: 'shopping', label: 'Compras' }, { key: 'income', label: 'Renda' },
  { key: 'to_review', label: 'A revisar' }, { key: 'transfers', label: 'Transferências' }, { key: 'roupa-e-calcado', label: 'Roupa e calçado' },
];
const ler = (s, h = hoje) => interpretarPergunta(s, { categorias, hoje: h });
const resumo = (s, h) => {
  const q = ler(s, h);
  return q.erro ? `erro:${q.erro}` : [q.metrica, q.lado, q.periodo ? `${q.periodo.de}..${q.periodo.ate}` : '-',
    q.alvo ? q.alvo.chave ?? `"${q.alvo.termo}"` : '-'].join(' ');
};

console.log('\n1. Períodos');
for (const [frase, esperado] of [
  ['Quanto gastei?', '-'],
  ['Quanto gastei este mês?', '2026-09-01..2026-09-30'],
  ['Quanto gastei no mês passado?', '2026-08-01..2026-08-31'],
  ['Quanto gastei em junho?', '2026-06-01..2026-06-30'],
  ['Quanto gastei em dezembro?', '2025-12-01..2025-12-31'],
  ['Quanto gastei em fevereiro de 2024?', '2024-02-01..2024-02-29'],
  ['Quanto gastei em 06/2026?', '2026-06-01..2026-06-30'],
  ['Quanto gastei de junho a agosto?', '2026-06-01..2026-08-31'],
  ['Quanto gastei entre novembro e janeiro?', '2025-11-01..2026-01-31'],
  ['Quanto gastei desde julho?', '2026-07-01..2026-09-16'],
  ['Quanto gastei nos últimos 3 meses?', '2026-07-01..2026-09-16'],
  ['Quanto gastei nos últimos 7 dias?', '2026-09-10..2026-09-16'],
  ['Quanto gastei esta semana?', '2026-09-14..2026-09-20'],
  ['Quanto gastei na semana passada?', '2026-09-07..2026-09-13'],
  ['Quanto gastei hoje?', '2026-09-16..2026-09-16'],
  ['Quanto gastei ontem?', '2026-09-15..2026-09-15'],
  ['Quanto gastei dia 20?', '2026-08-20..2026-08-20'],
  ['Quanto gastei em 5 de junho?', '2026-06-05..2026-06-05'],
  ['Quanto gastei em 05/06?', '2026-06-05..2026-06-05'],
  ['Quanto gastei em 2025?', '2025-01-01..2025-12-31'],
  ['Quanto gastei este ano?', '2026-01-01..2026-12-31'],
  ['Quanto gastei no ano passado?', '2025-01-01..2025-12-31'],
]) eq(frase, resumo(frase), `total saida ${esperado} -`);

console.log('\n2. Assunto e tipo de conta');
for (const [frase, esperado] of [
  ['Quanto gastei com alimentação em junho?', 'total saida 2026-06-01..2026-06-30 food'],
  ['quanto eu gastei ao todo com ALIMENTACAO', 'total saida - food'],
  ['Quanto gastei com roupa e calçado?', 'total saida - roupa-e-calcado'],
  ['Quanto gastei com A revisar em junho?', 'total saida 2026-06-01..2026-06-30 to_review'],
  ['Quanto gastei em compras?', 'total saida - shopping'],
  ['Quanto gastei no mercado em junho?', 'total saida 2026-06-01..2026-06-30 "mercado"'],
  ['Quanto paguei de Netflix?', 'total saida - "netflix"'],
  ['Gastos com Uber em agosto', 'total saida 2026-08-01..2026-08-31 "uber"'],
  ['Quanto recebi de Ana Lima em agosto?', 'total entrada 2026-08-01..2026-08-31 "ana lima"'],
  ['Quanto entrou no mês passado?', 'total entrada 2026-08-01..2026-08-31 -'],
  ['Quanto gasto por mês com transporte?', 'media saida - transport'],
  ['Qual a média mensal de despesas?', 'media saida - -'],
  ['Quantas vezes fui ao mercado em agosto?', 'vezes saida 2026-08-01..2026-08-31 "mercado"'],
  ['Onde gastei mais em junho?', 'categorias saida 2026-06-01..2026-06-30 -'],
  ['Com o que mais gastei este mês?', 'categorias saida 2026-09-01..2026-09-30 -'],
  ['Quais as maiores despesas do mês passado?', 'maiores saida 2026-08-01..2026-08-31 -'],
  ['Quanto sobrou em junho?', 'resultado saida 2026-06-01..2026-06-30 -'],
  ['¿Cuánto gasté en transporte el mes pasado?', 'total saida 2026-08-01..2026-08-31 transport'],
  ['¿Cuánto gasté en el supermercado en junio?', 'total saida 2026-06-01..2026-06-30 "supermercado"'],
  ['¿Dónde gasté más en los últimos 3 meses?', 'categorias saida 2026-07-01..2026-09-16 -'],
  ['¿Cuánto gasto por mes en comida?', 'media saida - food'],
  ['¿Cuáles son los mayores gastos del mes pasado?', 'maiores saida 2026-08-01..2026-08-31 -'],
  ['¿Cuánto cobré este mes?', 'total entrada 2026-09-01..2026-09-30 -'],
  ['¿Cuánto he gastado este mes?', 'total saida 2026-09-01..2026-09-30 -'],
  ['¿Cuánto he gastado en el supermercado en junio?', 'total saida 2026-06-01..2026-06-30 "supermercado"'],
  ['¿Dónde he gastado más en los últimos 3 meses?', 'categorias saida 2026-07-01..2026-09-16 -'],
  ['¿Cuánto gasto al mes en alimentación?', 'media saida - food'],
  ['¿Cuántas veces he ido a Mercadona este mes?', 'vezes saida 2026-09-01..2026-09-30 "mercadona"'],
  ['¿Cuánto he cobrado este mes?', 'total entrada 2026-09-01..2026-09-30 -'],
  ['¿Cuánto me han pagado este mes?', 'total entrada 2026-09-01..2026-09-30 -'],
  ['¿Cuánto me han cobrado este mes?', 'total saida 2026-09-01..2026-09-30 -'],
  ['¿Cuánto ha entrado este mes?', 'total entrada 2026-09-01..2026-09-30 -'],
  ['¿Cuánto me ha sobrado este mes?', 'resultado saida 2026-09-01..2026-09-30 -'],
]) eq(frase, resumo(frase), esperado);

console.log('\n3. Na dúvida, recusa');
for (const [frase, esperado] of [
  ['', 'pergunta'], ['oi', 'pergunta'], ['mercado', 'pergunta'],
  ['Quanto posso gastar hoje?', 'pergunta'],
  ['Qual o saldo da conta?', 'pergunta'],
  ['Quanto gastei sem mercado?', 'pergunta'],
  ['Quanto gastei fora alimentação?', 'pergunta'],
  ['Quanto recebi e gastei em junho?', 'pergunta'],
  ['Gastei mercado 35,50', 'pergunta'],
  ['Gastei 100 reais no mercado', 'pergunta'],
  ['Quanto gastei em junho e julho?', 'periodos'],
  ['Gastei mais em junho ou julho?', 'periodos'],
  ['Quanto gastei em 31/02?', 'periodo'],
  ['Quanto gastei com mercado e farmácia?', 'varios'],
  ['Quanto gastei com transferências?', 'transferencias'],
]) eq(frase || '(vazio)', resumo(frase), `erro:${esperado}`);

console.log('\n4. As contas');
let id = 0;
const tx = (date, description, amount_cents, category, extra = {}) =>
  ({ id: ++id, date, description, amount_cents, category, transfer: 0, currency: null, ...extra });
const txs = [
  tx('2026-06-05', 'SUPERMERCADO BURITIS', -10000, 'food'),
  tx('2026-06-10', 'Padaria Sol', -2000, 'padaria'),
  tx('2026-06-12', 'MERCADO PAGO JUROS', -999, 'shopping'),
  tx('2026-06-13', 'MERCADOLIVRE*MERCADOLI', -5000, 'shopping'),
  tx('2026-06-15', 'EBN *Canva04799', -3500, 'subscriptions'),
  tx('2026-06-16', 'DL *99 Ride', -1500, 'transport'),
  tx('2026-06-20', 'Salario', 300000, 'income'),
  tx('2026-06-21', 'Pix enviado Ana Lima', -70000, 'transfers', { transfer: 1 }),
  tx('2026-06-22', 'Pix enviado Ana Lima', -4000, 'food'),
  tx('2026-06-25', 'Uber Miami', -2000, 'transport', { currency: 'USD' }),
  tx('2026-08-10', 'SUPERMERCADO BURITIS', -20000, 'food'),
  tx('2026-09-02', 'SUPERMERCADO BURITIS', -90000, 'food'),
];
const resp = (s, o = {}) => responderPergunta(ler(s), txs, { categorias, hoje, ...o });

eq('total do mês: sem transferência e sem dólar', resp('Quanto gastei em junho?').cents, 26999);
eq('dólar aparece à parte', resp('Quanto gastei em junho?').outrasMoedas, [{ moeda: 'USD', cents: 2000 }]);
eq('categoria mãe inclui a filha', resp('Quanto gastei com alimentação em junho?').cents, 16000);
eq('filha sozinha', resp('Quanto gastei com padaria em junho?').cents, 2000);
eq('mercado não é Mercado Pago nem Livre', resp('Quanto gastei no mercado em junho?').cents, 10000);
eq('Mercado Livre pelo nome', resp('Quanto gastei no mercado livre em junho?').cents, 5000);
eq('"99" não casa com o código do Canva', resp('Quanto gastei com 99 em junho?').cents, 1500);
eq('transferência com o nome é avisada, não somada',
  [resp('Quanto gastei com Ana Lima em junho?').cents, resp('Quanto gastei com Ana Lima em junho?').transferencias], [4000, 1]);
eq('receita', resp('Quanto recebi em junho?').cents, 300000);
eq('resultado', resp('Quanto sobrou em junho?').cents, 273001);
eq('média ignora mês sem extrato e o mês em andamento',
  [resp('Quanto gasto por mês com mercado?').cents, resp('Quanto gasto por mês com mercado?').meses], [15000, ['2026-06', '2026-08']]);
eq('contagem', resp('Quantas vezes fui ao mercado este ano?').n, 3);
eq('maiores em ordem', resp('Quais as maiores despesas de junho?').itens.map(i => i.cents), [10000, 5000, 4000, 3500, 2000]);
{
  const r = resp('Onde gastei mais em junho?');
  eq('ranking soma o total sem contar filha duas vezes', [r.itens[0], r.itens.reduce((s, i) => s + i.cents, 0)],
    [{ categoria: 'food', cents: 16000, n: 3 }, r.cents]);
}
eq('sem período: usa o mês da tela', resp('Quanto gastei?', { mesPadrao: '2026-08' }).cents, 20000);
eq('sem período e sem mês: tudo', resp('Quanto gastei no mercado?').cents, 120000);
eq('aviso quando o período passa dos dados', resp('Quanto gastei em 2025?').cobertura, { de: '2026-06-05', ate: '2026-09-02' });
eq('sem aviso dentro dos dados', resp('Quanto gastei em agosto?').cobertura, null);
eq('caractere especial não quebra a busca', resp('Quanto gastei com c++(x?').cents, 0);
eq('sem lançamentos não quebra', responderPergunta(ler('Quanto gasto por mês?'), [], { hoje }).cents, 0);

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
