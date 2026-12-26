// Regras de categorização aprendidas: gravar e aplicar ao que já foi importado.
//
// Vive num lugar só porque existiam duas cópias (POST /api/rules e PATCH
// /api/transactions), e as correções feitas numa nunca chegaram à outra.

import { ACTIVE_TX } from './db.js';
import { CAT } from './categories.js';

/** Cria a regra, ou troca a categoria se o padrão já existir. */
export function salvarRegra(db, pattern, category) {
  db.prepare(
    'INSERT INTO rules (pattern, category) VALUES (?, ?) ON CONFLICT(pattern) DO UPDATE SET category = excluded.category'
  ).run(pattern, category);
}

/**
 * Aplica a regra ao que está em "A revisar". Devolve quantas linhas mudaram.
 *
 *  · `%` e `_` são CURINGAS do LIKE e o padrão vem de texto do banco: sem
 *    escapar, "100% Saúde" pegaria também "100 LOJA SAÚDE".
 *  · Categoria "Transferências" liga a bandeira `transfer`. Sem ela o gráfico
 *    muda e o total do mês não: a linha segue contando como receita ou despesa.
 */
export function aplicarRegra(db, pattern, category) {
  const literal = pattern.replace(/[\\%_]/g, c => '\\' + c);
  return db.prepare(
    `UPDATE transactions SET category = ?, transfer = ?
     WHERE category = ? AND ${ACTIVE_TX} AND description LIKE ? ESCAPE '\\' COLLATE NOCASE`
  ).run(category, category === CAT.TRANSFERS ? 1 : 0, CAT.TO_REVIEW, `%${literal}%`).changes;
}
