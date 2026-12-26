// Identidade de um lançamento importado: a chave que decide se ele já entrou.
//
// Quando o arquivo traz o número da operação, ele é a chave. Só que o número
// NÃO é único: o Mercado Pago repete o da compra no reembolso dela, e o segundo
// era descartado como repetido. O saldo ficava errado e nada avisava.
//
// A chave simples (`origem:número`) continua valendo para o primeiro, porque é
// ela que está gravada nos bancos que já existem. Os demais levam o valor junto.

const base = (tx) => `${tx.source}:${tx.externalId}`;
const centavos = (tx) => Math.round(tx.amount * 100);

/**
 * Devolve uma função tx → chave, para usar na ordem do arquivo.
 *
 * O mesmo número com OUTRO valor é outro lançamento em dois casos:
 *   · sinal contrário ao do já gravado: reembolso ou estorno, mesmo que tenha
 *     vindo em outro arquivo;
 *   · dois valores diferentes no MESMO arquivo: por exemplo, compra e taxa.
 * Fora deles é o banco corrigindo o valor de um lançamento, e contar os dois
 * dobraria o gasto: continua sendo o mesmo.
 */
export function chavesDoArquivo(db, transactions) {
  const gravado = db.prepare(
    'SELECT COALESCE(original_amount_cents, amount_cents) AS cents FROM transactions WHERE hash = ?');

  const valores = new Map(); // número + sinal → valores diferentes neste arquivo
  const grupo = (tx) => `${base(tx)}|${Math.sign(centavos(tx))}`;
  for (const tx of transactions) {
    if (!tx.externalId) continue;
    if (!valores.has(grupo(tx))) valores.set(grupo(tx), new Set());
    valores.get(grupo(tx)).add(centavos(tx));
  }

  const donos = new Map(); // chave simples → valor de quem ficou com ela
  return (tx) => {
    const chave = base(tx);
    const cents = centavos(tx);
    if (!donos.has(chave)) donos.set(chave, gravado.get(chave)?.cents ?? cents);
    const dono = donos.get(chave);
    const outro = dono !== cents
      && (Math.sign(dono) !== Math.sign(cents) || valores.get(grupo(tx)).size > 1);
    return outro ? `${chave}:${cents}` : chave;
  };
}
