#!/usr/bin/env node
// Testes dos valores que saíam errados em silêncio:
//
//   node scripts/testes/testar-valores.mjs
//
//  1. "1.500" digitado virava R$ 1,50.
//  2. Um pagamento quitava duas competências, e a conta seguia paga depois de
//     desfazer a importação.
//  3. O saldo em Evolução divergia do saldo em Gerenciar.
//  4. Dólar era somado com a moeda da instalação.
//  5. Regra criada ao categorizar tratava `%` como curinga e esquecia a bandeira
//     de transferência.
//  6. Conta em outra moeda não voltava para a da instalação.
//  7. Excluir categoria deixava contas a pagar apontando para o nada.
//  8. Conferir extrato gravava saldo zero quando o valor vinha vazio.
//
// Banco NOVO e descartável em /tmp: os números abaixo são conferidos à mão, e
// dado real no meio os tornaria imprevisíveis.

import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const ROOT_URL = pathToFileURL(ROOT + '/').href;
const TMP = fs.mkdtempSync('/tmp/fluxo-teste-valores-');
process.env.FLUXO_DATA_DIR = path.join(TMP, 'data');

// Mesmo hook dos outros testes: resolve `@/…` e `next/server` fora do Next.
register('data:text/javascript,' + encodeURIComponent(`
  import { existsSync } from 'node:fs';
  import { fileURLToPath } from 'node:url';
  const ROOT = ${JSON.stringify(ROOT_URL)};
  export function resolve(spec, ctx, next) {
    if (spec === 'next/server') return next('next/server.js', ctx);
    if (spec.startsWith('@/')) {
      const p = ROOT + spec.slice(2);
      if (/\\.(js|mjs|json)$/.test(p)) return next(p, ctx);
      if (existsSync(fileURLToPath(p + '/index.js'))) return next(p + '/index.js', ctx);
      return next(p + '.js', ctx);
    }
    return next(spec, ctx);
  }
`));

const imp = p => import(path.join(ROOT, p));
const { getDb } = await imp('lib/db.js');
const { CAT } = await imp('lib/categories.js');
const { parseAmountToCents } = await imp('lib/format.js');
const { parseOfxFile } = await imp('lib/parsers/ofx.js');
const { computeBills } = await imp('lib/bills.js');
const { computeInsights, evolucaoMensal } = await imp('lib/insights.js');
const accounts = await imp('app/api/accounts/route.js');
const saldo = await imp('app/api/saldo/route.js');
const batches = await imp('app/api/batches/route.js');
const transactions = await imp('app/api/transactions/route.js');
const rules = await imp('app/api/rules/route.js');
const categories = await imp('app/api/categories/route.js');
const db = getDb();

let falhas = 0;
const eq = (obtido, esperado, msg) => {
  if (JSON.stringify(obtido) === JSON.stringify(esperado)) return console.log(`  ok   ${msg}`);
  falhas++;
  console.error(`  FALHA ${msg} → ${JSON.stringify({ obtido, esperado })}`);
};
const secao = s => console.log(`\n${s}`);
const call = async (handler, body, method = 'POST') => (await handler(
  new Request('http://local/', { method, body: JSON.stringify(body) }))).json();
const novaTx = (date, description, cents, { source = 'banco', transfer = 0, currency = null, batch = null } = {}) =>
  Number(db.prepare(`INSERT INTO transactions
    (date, description, amount_cents, category, transfer, source, hash, currency, batch_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(date, description, cents,
    transfer ? CAT.TRANSFERS : CAT.HOUSING, transfer, source, `t:${randomUUID()}`, currency, batch)
    .lastInsertRowid);

// ── 1 ──────────────────────────────────────────────────────────────────────
secao('1. Valor digitado: ponto de milhar sem centavos');
for (const [texto, cents] of [
  ['1.500', 150000], ['-1.500', -150000], ['R$ 1.500', 150000], ['(1.500)', -150000],
  ['12.345', 1234500], ['1.234.567', 123456700], ['1.500,00', 150000],
  // o que já funcionava tem de continuar igual
  ['1500', 150000], ['12.50', 1250], ['12.5', 1250], ['0.500', 50], ['1234.56', 123456],
  ['1,234.56', 123456], ['45,90', 4590], ['', null], ['abc', null],
]) eq(parseAmountToCents(texto), cents, `"${texto}" → ${cents}`);
{
  const { transactions } = parseOfxFile(`<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260810<TRNAMT>-12.500<FITID>1<MEMO>TESTE</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`);
  eq(transactions[0]?.amount, -12.5, 'no OFX, "-12.500" continua sendo doze e cinquenta');
}

// ── 2 ──────────────────────────────────────────────────────────────────────
secao('2. Contas a pagar: um pagamento, uma competência');
{
  const hoje = new Date(2026, 8, 10); // 10/09/2026
  const conta = Number(db.prepare(`INSERT INTO bills
    (description, amount_cents, category, due_day, match_pattern)
    VALUES ('Aluguel', 100000, ?, 5, 'ALUGUEL')`).run(CAT.HOUSING).lastInsertRowid);
  const lote = Number(db.prepare("INSERT INTO batches (file_name, kind) VALUES ('x.ofx', 'ofx')")
    .run().lastInsertRowid);
  const pagas = () => {
    const r = computeBills(db, hoje);
    eq(r.reconcileError, null, 'conciliação grava sem erro');
    return r.occurrences.filter(o => o.status === 'paga').map(o => o.ref);
  };

  // 23/08 cabe na janela de agosto (venc. 05/08) e na de setembro (05/09)
  const tx = novaTx('2026-08-23', 'ALUGUEL', -100000, { batch: lote });
  eq(pagas(), ['2026-08'], 'pagamento quita só a competência mais antiga');
  eq(pagas(), ['2026-08'], 'e continua assim na leitura seguinte');

  db.prepare('INSERT INTO bill_payments (bill_id, ref, tx_id) VALUES (?, ?, ?)').run(conta, '2026-09', tx);
  eq(pagas(), ['2026-08'], 'quitação dobrada gravada por versão antiga é corrigida');

  novaTx('2026-09-04', 'ALUGUEL', -100000);
  eq(pagas(), ['2026-08', '2026-09'], 'segundo pagamento quita a competência seguinte');

  db.prepare("UPDATE transactions SET deleted_at = datetime('now') WHERE id = ?").run(tx);
  eq(pagas(), ['2026-09'], 'pagamento na lixeira não quita');
  db.prepare('UPDATE transactions SET deleted_at = NULL WHERE id = ?').run(tx);
  eq(pagas(), ['2026-08', '2026-09'], 'restaurar o lançamento quita de novo');

  db.prepare('INSERT INTO bill_payments (bill_id, ref) VALUES (?, ?)').run(conta, '2026-07');
  await call(batches.DELETE, { id: lote }, 'DELETE');
  eq(pagas(), ['2026-07', '2026-09'],
    'desfazer a importação reabre a conta, sem mexer no que foi marcado à mão');
}

// ── 3 e 4 ──────────────────────────────────────────────────────────────────
db.exec('DELETE FROM bill_payments; DELETE FROM bills; DELETE FROM transactions');
const lerSaldo = async () => (await saldo.GET(new Request('http://local/api/saldo'))).json();
const emGerenciar = async () => (await (await accounts.GET()).json()).accounts
  .filter(a => !a.archived && !a.currency).reduce((s, a) => s + a.balance_cents, 0);

secao('3. Saldo em Evolução = saldo em Gerenciar');
{
  novaTx('2026-01-10', 'Mercado', -10000);
  novaTx('2026-01-20', 'Pagamento fatura', -30000, { transfer: 1 });
  let s = await lerSaldo();
  eq([s.absolute, s.points.at(-1).balance], [false, -10000],
    'sem conta cadastrada: variação, sem transferências');

  await call(accounts.POST, { name: 'A', initial_cents: 100000, initial_date: '2026-01-10', sources: ['banco'] });
  s = await lerSaldo();
  eq(s.points.map(p => p.balance), [90000, 60000], 'pagamento da fatura sai do saldo');
  eq(await emGerenciar(), 60000, 'Gerenciar mostra o mesmo valor');
  eq(s.months[0].result, -10000, 'resultado do mês segue sem transferências');

  // segunda conta com OUTRA data inicial, e movimento anterior a ela
  novaTx('2026-01-05', 'Antes do saldo informado', -7000, { source: 'banco2' });
  novaTx('2026-02-03', 'Depois', 5000, { source: 'banco2' });
  await call(accounts.POST, { name: 'B', initial_cents: 20000, initial_date: '2026-02-01', sources: ['banco2'] });
  s = await lerSaldo();
  eq(s.points.at(-1).balance, 85000, 'contas com datas iniciais diferentes');
  eq(await emGerenciar(), 85000, 'Gerenciar mostra o mesmo valor');
}

secao('4. Moedas não se misturam');
{
  novaTx('2026-02-04', 'Compra em dólar', -999, { source: 'usd', currency: 'USD' });
  await call(accounts.POST, { name: 'Global', currency: 'USD', initial_cents: 50000,
    initial_date: '2026-01-01', sources: ['usd'] });
  eq((await lerSaldo()).points.at(-1).balance, 85000, 'conta em dólar não altera o saldo em Evolução');

  eq(evolucaoMensal([
    { date: '2026-02-01', amount_cents: 1000, transfer: 0, currency: null },
    { date: '2026-02-02', amount_cents: -300, transfer: 0, currency: null },
    { date: '2026-02-03', amount_cents: 7777, transfer: 0, currency: 'USD' },
    { date: '2026-02-04', amount_cents: -8888, transfer: 0, currency: 'USD' },
    { date: '2026-02-05', amount_cents: -5000, transfer: 1, currency: null },
  ], ['2026-02']), [{ ym: '2026-02', in: 1000, out: 300 }], 'gráfico do painel ignora dólar e transferência');

  const assinatura = currency => computeInsights({
    now: new Date(2026, 3, 2),
    transactions: [['2026-01-01', -1000], ['2026-02-01', -1000], ['2026-03-01', -1200]].map(
      ([date, amount_cents]) => ({ date, amount_cents, currency, description: 'STREAM', category: CAT.HOUSING, transfer: 0 })),
  }).filter(i => i.kind === 'recorrencia_subiu').length;
  eq([assinatura(null), assinatura('USD')], [1, 0], 'aviso de aumento só na moeda da instalação');
}

secao('5. Regra aplicada ao que já foi importado');
{
  const revisar = (descricao, cents = -100) => {
    const id = novaTx('2026-03-01', descricao, cents);
    db.prepare('UPDATE transactions SET category = ? WHERE id = ?').run(CAT.TO_REVIEW, id);
    return id;
  };
  const ler = id => {
    const r = db.prepare('SELECT category, transfer FROM transactions WHERE id = ?').get(id);
    return [r.category, r.transfer];
  };
  // as duas portas de entrada precisam dar o mesmo resultado
  const portas = {
    'ao categorizar': (id, pattern, category) =>
      call(transactions.PATCH, { id, category, createRule: true, pattern }, 'PATCH'),
    'em Regras': (_id, pattern, category) => call(rules.POST, { pattern, category, apply: true }),
  };
  for (const [nome, criar] of Object.entries(portas)) {
    const a = revisar('100% SAUDE_X'), b = revisar('100% SAUDE_X FILIAL');
    const c = revisar('100 LOJA SAUDE_X'), d = revisar('100% SAUDE-X');
    await criar(a, '100% SAUDE_X', CAT.HOUSING);
    eq([a, b, c, d].map(id => ler(id)[0]),
      [CAT.HOUSING, CAT.HOUSING, CAT.TO_REVIEW, CAT.TO_REVIEW], `${nome}: % e _ são texto, não curinga`);

    const e = revisar('TED PROPRIA', 5000), f = revisar('TED PROPRIA', 7000);
    await criar(e, 'TED PROPRIA', CAT.TRANSFERS);
    eq([ler(e), ler(f)], [[CAT.TRANSFERS, 1], [CAT.TRANSFERS, 1]],
      `${nome}: parecidos em Transferências deixam de contar como receita`);
    db.exec('DELETE FROM rules');
  }
}

secao('6. Moeda da conta');
{
  const conta = (await (await accounts.GET()).json()).accounts.find(a => a.name === 'Global');
  const editar = async body => (await call(accounts.PATCH, { id: conta.id, ...body }, 'PATCH'))
    .accounts.find(a => a.id === conta.id).currency;
  eq(await editar({ name: 'Global 2' }), 'USD', 'editar outro campo não mexe na moeda');
  eq(await editar({ currency: '' }), null, 'volta para a moeda da instalação');
  eq(await editar({ currency: 'eur' }), 'EUR', 'troca para outra moeda');
}

secao('7. Excluir categoria usada por conta a pagar');
{
  const { key } = await call(categories.POST, { name: 'Só contas', color: '#112233' });
  const conta = Number(db.prepare(`INSERT INTO bills (description, amount_cents, category, due_day)
    VALUES ('Seguro', 5000, ?, 5)`).run(key).lastInsertRowid);
  const cat = (await (await categories.GET()).json()).categories.find(c => c.key === key);
  eq([cat.txCount, cat.usageCount], [0, 1], 'a listagem mostra que está em uso');

  const semDestino = await call(categories.DELETE, { id: cat.id }, 'DELETE');
  eq(Boolean(semDestino.error), true, 'sem destino, a exclusão é recusada');
  const r = await call(categories.DELETE, { id: cat.id, moveTo: CAT.HOUSING }, 'DELETE');
  eq([r.ok, r.movedBills], [true, 1], 'com destino, exclui');
  eq(db.prepare('SELECT category FROM bills WHERE id = ?').get(conta).category, CAT.HOUSING,
    'a conta a pagar vai para o destino');
}

secao('8. Conferir extrato');
{
  novaTx('2026-05-10', 'Entrada', 5000, { source: 'extrato' });
  novaTx('2026-05-20', 'Depois do extrato', -700, { source: 'extrato' });
  const { accounts: lista } = await call(accounts.POST, { name: 'Conferida', initial_cents: 1000,
    initial_date: '2026-05-01', sources: ['extrato'] });
  const { id } = lista.find(a => a.name === 'Conferida');
  const conferir = async body => call(accounts.PUT, { id, statement_date: '2026-05-15', ...body }, 'PUT');
  for (const v of [null, undefined, '', '6000']) {
    eq(Boolean((await conferir({ balance_cents: v })).error), true, `saldo ${JSON.stringify(v)} é recusado`);
  }
  eq(Boolean((await conferir({ balance_cents: 1000, statement_date: '2026-04-30' })).error), true,
    'data anterior ao saldo inicial é recusada');
  eq(db.prepare('SELECT COUNT(*) n FROM account_reconciliations WHERE account_id = ?').get(id).n, 0,
    'nada foi gravado nas recusas');
  const rec = (await conferir({ balance_cents: 5500 })).accounts.find(a => a.id === id).reconciliation;
  eq([rec.calculated_cents, rec.difference_cents], [6000, -500], 'compara só até a data do extrato');
  eq((await conferir({ balance_cents: 0 })).accounts.find(a => a.id === id).reconciliation.balance_cents, 0,
    'zero digitado de verdade é aceito');
}

db.close();
fs.rmSync(TMP, { recursive: true, force: true });
console.log(falhas ? `\nFALHOU — ${falhas} asserção(ões).` : '\nOK — valores conferidos.');
process.exit(falhas ? 1 : 0);
