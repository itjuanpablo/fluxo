// Contas a pagar: ocorrências derivadas (nada de gerar lançamentos futuros no
// banco) + conciliação automática contra as transações importadas.

import { ACTIVE_TX } from './db.js';

const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clampDay = (y, m, d) => Math.min(d, new Date(y, m, 0).getDate());

/** Ocorrências de uma conta: 3 competências passadas + 2 futuras (mensal) ou ano atual/próximo (anual). */
export function occurrencesFor(bill, today = new Date()) {
  const out = [];
  if (bill.frequency === 'anual') {
    const m = Math.min(Math.max(bill.due_month || 1, 1), 12);
    for (const y of [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]) {
      out.push({ ref: String(y), due: `${y}-${pad(m)}-${pad(clampDay(y, m, bill.due_day))}` });
    }
  } else {
    for (let k = -3; k <= 2; k++) {
      const d = new Date(today.getFullYear(), today.getMonth() + k, 1);
      const [y, m] = [d.getFullYear(), d.getMonth() + 1];
      out.push({ ref: `${y}-${pad(m)}`, due: `${y}-${pad(m)}-${pad(clampDay(y, m, bill.due_day))}` });
    }
  }
  return out;
}

/**
 * Separa os pagamentos conciliados que ainda valem dos que perderam o lastro.
 *
 *  · Lançamento apagado (importação desfeita ou lixeira): a conta voltaria a
 *    dever, mas ficava "paga" para sempre, apontando para nada.
 *  · Mesmo lançamento em duas competências: a janela de conciliação (35 dias) é
 *    maior que um mês, então versões anteriores podiam quitar duas com um
 *    pagamento só. Fica a mais antiga, a mesma ordem usada ao conciliar.
 *
 * Pagamento marcado à mão (tx_id nulo) é afirmação do usuário: nunca entra aqui.
 */
function conferirPagamentos(db) {
  const linhas = db.prepare(`
    SELECT p.bill_id, p.ref, p.tx_id,
           (t.id IS NULL OR t.deleted_at IS NOT NULL) AS sem_lancamento
    FROM bill_payments p LEFT JOIN transactions t ON t.id = p.tx_id
    WHERE p.tx_id IS NOT NULL
    ORDER BY p.ref, p.bill_id
  `).all();
  const usados = new Set(); // lançamentos que já quitam alguma competência
  const invalidos = [];     // [bill_id, ref]
  for (const l of linhas) {
    if (l.sem_lancamento || usados.has(l.tx_id)) invalidos.push([l.bill_id, l.ref]);
    else usados.add(l.tx_id);
  }
  return { usados, invalidos };
}

/**
 * Concilia e devolve as ocorrências com status.
 * Conciliação: despesa cuja descrição contém match_pattern, valor dentro da
 * tolerância e data entre 15 dias antes e 20 depois do vencimento → paga.
 * Cada lançamento quita UMA competência só, a mais antiga em aberto.
 */
export function computeBills(db, today = new Date()) {
  const todayIso = iso(today);
  const bills = db.prepare('SELECT * FROM bills ORDER BY archived, due_day, id').all();
  const paidStmt = db.prepare('SELECT tx_id FROM bill_payments WHERE bill_id = ? AND ref = ?');
  const payStmt = db.prepare(
    'INSERT OR IGNORE INTO bill_payments (bill_id, ref, tx_id) VALUES (?, ?, ?)');
  const candStmt = db.prepare(`
    SELECT id, date, amount_cents FROM transactions
    WHERE ${ACTIVE_TX} AND amount_cents < 0
      AND date BETWEEN date(?, '-15 days') AND date(?, '+20 days')
      AND description LIKE ? COLLATE NOCASE
    ORDER BY date
  `);

  const { usados, invalidos } = conferirPagamentos(db);
  const ignorar = new Set(invalidos.map(([id, ref]) => `${id}|${ref}`));

  const occurrences = [];
  const pendentes = []; // conciliações a gravar: [bill_id, ref, tx_id]
  for (const bill of bills) {
    if (bill.archived) continue;
    for (const { ref, due } of occurrencesFor(bill, today)) {
      let payment = ignorar.has(`${bill.id}|${ref}`) ? null : paidStmt.get(bill.id, ref);
      // conciliação automática (só com padrão definido)
      if (!payment && bill.match_pattern.trim().length >= 3) {
        const tol = bill.amount_cents * (bill.tolerance_pct / 100);
        const match = candStmt.all(due, due, `%${bill.match_pattern.trim()}%`)
          .find(t => !usados.has(t.id)
            && Math.abs(-t.amount_cents - bill.amount_cents) <= tol);
        if (match) {
          usados.add(match.id);
          pendentes.push([bill.id, ref, match.id]);
          payment = { tx_id: match.id };
        }
      }
      const status = payment ? 'paga' : due < todayIso ? 'atrasada' : 'proxima';
      occurrences.push({
        bill_id: bill.id, description: bill.description, category: bill.category,
        amount_cents: bill.amount_cents, frequency: bill.frequency,
        ref, due_date: due, status, tx_id: payment?.tx_id ?? null,
      });
    }
  }
  occurrences.sort((a, b) => a.due_date.localeCompare(b.due_date));

  // POR QUE UMA LEITURA GRAVA AQUI.
  //
  // `GET /api/bills` chama isto e o INSERT abaixo persiste a conciliação
  // automática. Fica de propósito no caminho de leitura porque é ela que faz a
  // conta aparecer como PAGA assim que o extrato é importado; num PUT explícito o
  // painel mostraria "atrasada" para conta já debitada até alguém apertar um
  // botão — informação errada sobre dinheiro, que é exatamente o que se quer
  // evitar. A escrita é idempotente: `INSERT OR IGNORE` numa PK (bill_id, ref),
  // então repetir a leitura não muda nada e não há o que desfazer.
  //
  // O que faltava era a TRANSAÇÃO: solto, um lote de N conciliações podia parar
  // no meio (SQLITE_BUSY, disco) e deixar metade das competências marcadas. E a
  // falha era invisível — agora sobe como `reconcileError` para a tela avisar.
  let reconcileError = null;
  if (pendentes.length || invalidos.length) {
    // O BEGIN entra no try: hoje nenhuma rota chama computeBills dentro de uma
    // transação, mas se um dia chamar, "cannot start a transaction within a
    // transaction" tem de virar aviso — não exceção subindo por uma LEITURA.
    try {
      db.exec('BEGIN');
      // Antes dos novos: uma competência liberada pode ser quitada de novo já
      // nesta leitura, e a chave (bill_id, ref) precisa estar vaga.
      const delStmt = db.prepare('DELETE FROM bill_payments WHERE bill_id = ? AND ref = ?');
      for (const i of invalidos) delStmt.run(...i);
      for (const p of pendentes) payStmt.run(...p);
      db.exec('COMMIT');
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch { /* nada aberto para desfazer */ }
      reconcileError = e.message;
    }
  }
  // As ocorrências devolvidas já refletem a conciliação calculada em memória:
  // mesmo com a gravação falhando, a tela mostra o status correto — o que se
  // perde é a persistência, e a próxima leitura tenta de novo.
  return { bills, occurrences, reconcileError };
}
