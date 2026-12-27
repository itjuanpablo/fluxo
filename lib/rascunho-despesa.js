import { localIsoDate } from './insights.js';

// Aceita uma despesa por frase, com o valor logo depois do verbo.
// O lançamento continua editável no formulário antes de ser gravado.
export function rascunhoDespesa(texto, hoje = new Date()) {
  const partes = texto.trim().match(/^(?:gastei|paguei|gasté|pagué|he gastado|he pagado)\s+(\d+(?:[,.]\d{1,2})?)\s+(.+)$/iu);
  if (!partes) return null;

  const [inteiros, decimais = ''] = partes[1].split(/[,.]/);
  const cents = Number(inteiros) * 100 + Number(decimais.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 1e12) return null;

  const quando = partes[2].match(/\s+(hoje|ontem|hoy|ayer)[.!]?$/iu);
  const desc = (quando ? partes[2].slice(0, quando.index) : partes[2])
    .replace(/^(?:no|na|em|en(?: el| la)?|com|con)\s+/iu, '')
    .replace(/[.!]\s*$/, '')
    .trim();
  if (!desc || /\d|\p{Sc}|(?<!\p{L})(?:usd|brl|ars|eur|d[oó]lar(?:es)?|euros?|pesos|reais|reales|ontem|ayer|hoje|hoy|amanh[ãa]|mañana)(?!\p{L})/iu.test(desc)) return null;

  const day = new Date(hoje);
  if (/^(ontem|ayer)$/iu.test(quando?.[1] || '')) day.setDate(day.getDate() - 1);
  return { valor: (cents / 100).toFixed(2).replace('.', ','), desc, date: localIsoDate(day) };
}
