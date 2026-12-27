// Pergunte ao Fluxo: pergunta em português ou espanhol → conta feita AQUI.
//
// Sem IA e sem rede: regras de texto escolhem a conta, e a conta usa os
// lançamentos que a tela já carregou. Duas decisões guiam o arquivo:
//
//  · Na dúvida, recusar. Um número certo para a pergunta ERRADA é pior que "não
//    entendi", então o que sobra da frase vira alvo da busca ou motivo de recusa,
//    nunca é ignorado em silêncio.
//  · As somas seguem as do painel: sem transferência, só a moeda da instalação,
//    categoria mãe incluindo as filhas.

import { localIsoDate } from './insights.js';
import { isValidIsoDate } from './date.js';
import { monthIndexOf } from './parsers/labels.js';
import { CAT, LEGACY_NAME_TO_KEY } from './categories.js';
import { paisDe, apenasRaizes } from './arvore-categorias.js';
import { merchantKey } from './merchant.js';

const limpar = (s) => String(s ?? '').toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/["'“”‘’?!¿¡]/g, ' ').replace(/\s+/g, ' ').trim();

// ── período ────────────────────────────────────────────────────────────────

const p2 = (n) => String(n).padStart(2, '0');
const MES = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|' +
  'enero|febrero|marzo|mayo|junio|julio|septiembre|setiembre|octubre|noviembre|diciembre';
const MES_ANO = `(?:mes de )?(${MES})(?:(?: de | del |/| )(20\\d{2}))?`;

const mesInteiro = (ano, mes) => ({
  de: `${ano}-${p2(mes)}-01`,
  ate: localIsoDate(new Date(ano, mes, 0)),
});

/** Mês sem ano é o mais recente que já começou: "dezembro" em janeiro é o passado. */
function mesCitado(nome, ano, hoje) {
  const m = monthIndexOf(nome);
  const a = ano ? +ano : hoje.getFullYear() - (m > hoje.getMonth() + 1 ? 1 : 0);
  return [a, m];
}

/** [expressão, (partes, hoje) → {de, ate} | null], da mais específica à mais geral. */
const PERIODOS = [
  [`(?:de|desde|entre) ${MES_ANO} (?:a|ate|e|y|hasta) ${MES_ANO}`, (m, h) => {
    const [a2, m2] = mesCitado(m[3], m[4], h);
    // "de novembro a janeiro" atravessa o ano: o início acompanha o fim.
    const m1 = monthIndexOf(m[1]);
    const a1 = m[2] ? +m[2] : a2 - (m1 > m2 ? 1 : 0);
    const r = { de: mesInteiro(a1, m1).de, ate: mesInteiro(a2, m2).ate };
    return r.de <= r.ate ? r : null;
  }],
  [`desde ${MES_ANO}`, (m, h) => ({ de: mesInteiro(...mesCitado(m[1], m[2], h)).de, ate: localIsoDate(h) })],
  [`(?:dia )?(\\d{1,2}) de ${MES_ANO}`, (m, h) => {
    const [a, mes] = mesCitado(m[2], m[3], h);
    return umDia(a, mes, m[1]);
  }],
  ['(?:dia )?(\\d{1,2})/(\\d{1,2})(?:/(20\\d{2}))?', (m, h) => {
    const a = m[3] ? +m[3] : h.getFullYear() - (+m[2] > h.getMonth() + 1 ? 1 : 0);
    return umDia(a, m[2], m[1]);
  }],
  ['(\\d{1,2})/(20\\d{2})', (m) => +m[1] >= 1 && +m[1] <= 12 ? mesInteiro(+m[2], +m[1]) : null],
  [MES_ANO, (m, h) => mesInteiro(...mesCitado(m[1], m[2], h))],
  ['dia (\\d{1,2})', (m, h) => {
    const d = new Date(h.getFullYear(), h.getMonth() - (+m[1] > h.getDate() ? 1 : 0), 1);
    return umDia(d.getFullYear(), d.getMonth() + 1, m[1]);
  }],
  ['(?:nos |en los |os |los )?ultimos (\\d{1,3}) (dias|meses)', (m, h) => {
    if (!+m[1]) return null;
    const de = m[2] === 'dias'
      ? new Date(h.getFullYear(), h.getMonth(), h.getDate() - m[1] + 1)
      : new Date(h.getFullYear(), h.getMonth() - m[1] + 1, 1);
    return { de: localIsoDate(de), ate: localIsoDate(h) };
  }],
  ['semana (?:passada|pasada)|ultima semana', (_, h) => semana(h, -7)],
  ['(?:n?esta|n?essa) semana|(?:na|la) semana', (_, h) => semana(h, 0)],
  ['mes (?:passado|pasado|anterior)|ultimo mes', (_, h) => mesInteiro(...anoMes(h, -1))],
  ['(?:n?este|n?esse) mes|mes atual|mes actual|(?:no|el) mes', (_, h) => mesInteiro(...anoMes(h, 0))],
  ['ano (?:passado|pasado|anterior)|ultimo ano', (_, h) => ano(h.getFullYear() - 1)],
  ['(?:n?este|n?esse) ano|ano atual|(?:no|el) ano(?! de 20)', (_, h) => ano(h.getFullYear())],
  ['(?:ano de |ano )?(20\\d{2})', (m) => ano(+m[1])],
  ['hoje|hoy', (_, h) => ({ de: localIsoDate(h), ate: localIsoDate(h) })],
  ['ontem|ayer', (_, h) => {
    const d = localIsoDate(new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1));
    return { de: d, ate: d };
  }],
  ['desde sempre|desde siempre|ate hoje|em todo o periodo|en todo el periodo', () => ({ de: null, ate: null })],
].map(([rx, fn]) => [new RegExp(`(?<![\\p{L}\\d/])(?:${rx})(?![\\p{L}\\d/])`, 'u'), fn]);

const ano = (a) => ({ de: `${a}-01-01`, ate: `${a}-12-31` });
function anoMes(h, k) {
  const d = new Date(h.getFullYear(), h.getMonth() + k, 1);
  return [d.getFullYear(), d.getMonth() + 1];
}
function umDia(a, m, d) {
  const iso = `${a}-${p2(+m)}-${p2(+d)}`;
  return isValidIsoDate(iso) ? { de: iso, ate: iso } : null;
}
/** Semana de segunda a domingo. */
function semana(h, k) {
  const seg = h.getDate() - ((h.getDay() + 6) % 7) + k;
  const dia = (n) => localIsoDate(new Date(h.getFullYear(), h.getMonth(), n));
  return { de: dia(seg), ate: dia(seg + 6) };
}

function acharPeriodo(texto, hoje) {
  for (const [rx, fn] of PERIODOS) {
    const m = texto.match(rx);
    if (!m) continue;
    const periodo = fn(m, hoje);
    if (!periodo) return { erro: 'periodo' };
    const resto = `${texto.slice(0, m.index)} ${texto.slice(m.index + m[0].length)}`;
    // Dois períodos é comparação: responder só um deles seria enganoso.
    if (PERIODOS.some(([outro]) => outro.test(resto))) return { erro: 'periodos' };
    return { periodo, resto };
  }
  return { periodo: null, resto: texto };
}

// ── intenção ───────────────────────────────────────────────────────────────

const palavra = (alternativas, flags = 'u') => new RegExp(`(?<!\\p{L})(?:${alternativas})(?!\\p{L})`, flags);
const VEZES = 'quantas vezes|cuantas veces';
const MEDIA = 'em media|en promedio|media mensal|media|promedio mensual|promedio|por mes|ao mes|al mes|mensalmente|mensal|mensual';
// Na Espanha o passado recente é composto: "he gastado", "ha entrado". O auxiliar
// sozinho sai em ENCHIMENTO. Em cobrar e pagar ele decide o lado: "he cobrado" é
// entrada, "me han cobrado" é saída.
const SAIDA = 'gastei|gastamos|gastou|gastos?|gastado|gaste|despesas?|paguei|pagamos|pague|he pagado|hemos pagado|(?:me|nos) han? cobrado|comprei|compre|he comprado|hemos comprado';
const ENTRADA = 'recebi|recebemos|ganhei|ganhamos|entrou|entraram|entradas?|receitas?|renda|recibi|recibido|gane|ganado|cobre|he cobrado|hemos cobrado|(?:me|nos) han? pagado|entrado|ingresos?|ingreso';
const RESULTADO = 'sobrou|economizei|saldo|resultado|sobro|sobrado|quedo|quedado|ahorre|ahorrado';
const MAIORES = '(?:maior|maiores|mayor|mayores) (?:gastos?|despesas?|compras?)|(?:gastos?|despesas?|compras?) (?:mais altos?|mais altas?|mas altos?|mas altas?|maiores|mayores)';
const VERBO_VEZES = 'fui|fomos|usei|pedi|use|fuimos|ido|pedido|usado';

// Mudam o sentido da conta e não são atendidas: recusar em vez de ignorar.
const RECUSA = palavra('mais|mas|menos|sem|sin|exceto|excepto|fora|nao|acima|abaixo|vou|voy|vai|posso|puedo|' +
  'devo|debo|gastar|pagar|receber|recibir|comparar|compare|comparado|reais|reales|pesos|dolar|dolares|euros?');

const ENCHIMENTO = new Set(('quanto quantos quantas cuanto cuantos cuantas qual quais cual cuales que quais foi foram fue fueron ' +
  'e eh es sao son eu yo ja ya me mostre mostra mostrame ver lista liste meu minha meus minhas mi mis total totais todo tudo ' +
  'ao al o a os as el la los las lo um uma de do da dos das del com con em en no na nos nas por para pra pro valor dinheiro ' +
  'dinero tenho tive tuve he ha hemos han me categoria categorias loja tienda').split(' '));

function aparar(texto) {
  const tks = texto.split(/[\s,;:.]+/).filter(Boolean);
  while (tks.length && ENCHIMENTO.has(tks[0])) tks.shift();
  while (tks.length && ENCHIMENTO.has(tks[tks.length - 1])) tks.pop();
  return tks.join(' ');
}

const singular = (s) => s.replace(/s(?= |$)/g, '');

/** Nome digitado → chaves de categoria (com as filhas), ou null. */
function acharCategoria(termo, categorias) {
  const alvo = singular(termo);
  // O nome passa pela mesma poda da pergunta: "A revisar" chega aqui sem o "A".
  let chaves = categorias.filter(c => {
    const nome = limpar(c.label ?? c.name ?? c.key);
    return singular(nome) === alvo || singular(aparar(nome)) === alvo;
  }).map(c => c.key);
  if (!chaves.length) {
    const k = LEGACY_NAME_TO_KEY[termo];
    // Só vale se a pessoa não rebatizou a categoria: o nome dela manda.
    if (k && categorias.some(c => c.key === k && !c.custom)) chaves = [k];
  }
  if (!chaves.length) return null;
  const pai = paisDe(categorias);
  return { raiz: chaves[0], chaves: new Set([...chaves, ...categorias.map(c => c.key).filter(k => chaves.includes(pai[k]))]) };
}

/**
 * Texto → consulta, ou `{ erro }` com o motivo:
 * 'pergunta' (não entendi), 'periodo' (data impossível), 'periodos' (mais de
 * um), 'varios' (mais de um assunto), 'transferencias'.
 */
export function interpretarPergunta(texto, { categorias = [], hoje = new Date() } = {}) {
  let s = limpar(texto);
  if (!s) return { erro: 'pergunta' };
  const afirmacao = /^(gastei|paguei|gaste|pague|he gastado|he pagado)(?!\p{L})/u.test(s) && !/[?¿]/.test(texto);

  const usar = (alternativas) => {
    if (!palavra(alternativas).test(s)) return false;
    s = s.replace(palavra(alternativas, 'gu'), ' ').replace(/\s+/g, ' ').trim();
    return true;
  };

  // "por mês" antes do período, senão "mês" viraria "este mês".
  const vezes = usar(VEZES);
  const media = !vezes && usar(MEDIA);
  const achado = acharPeriodo(s, hoje);
  if (achado.erro) return { erro: achado.erro };
  s = achado.resto.replace(/\s+/g, ' ').trim();
  const { periodo } = achado;

  let metrica = vezes ? 'vezes' : media ? 'media' : 'total';
  let lado = 'saida';
  const ranking = /(?<!\p{L})(?:com o que|com que|em que|no que|onde|aonde|en que|donde|categorias?)(?!\p{L})/u.test(s)
    && palavra('mais|mas|maior|maiores|mayor|mayores').test(s);

  if (!vezes && !media && usar(MAIORES)) {
    metrica = 'maiores';
  } else if (!vezes && !media && ranking && usar(SAIDA)) {
    metrica = 'categorias';
    usar('com o que|com que|em que|no que|onde|aonde|en que|donde|categorias?');
    usar('mais|mas|maior|maiores|mayor|mayores');
  } else if (!vezes && !media && palavra(RESULTADO).test(s)) {
    // Saldo de CONTA é outro número (Gerenciar › Contas), não o resultado do mês.
    if (palavra('contas?|cuentas?|banco').test(s)) return { erro: 'pergunta' };
    usar(RESULTADO);
    metrica = 'resultado';
  } else {
    const saida = usar(SAIDA) || (vezes && usar(VERBO_VEZES));
    const entrada = usar(ENTRADA);
    if (saida === entrada) return { erro: 'pergunta' };
    if (entrada) lado = 'entrada';
  }

  const lista = /,/.test(s);
  const termo = aparar(s);
  const semAlvo = metrica === 'resultado' || metrica === 'categorias';
  if (!termo) {
    if (vezes || (afirmacao && !periodo)) return { erro: 'pergunta' };
    return { metrica, lado, periodo, alvo: null };
  }
  // "Gastei mercado 35,50" é despesa mal escrita, não pergunta.
  if (semAlvo || (afirmacao && /\d/.test(termo)) || termo.length < 2) return { erro: 'pergunta' };

  const cat = acharCategoria(termo, categorias);
  if (cat) {
    if (cat.raiz === CAT.TRANSFERS) return { erro: 'transferencias' };
    return { metrica, lado, periodo, alvo: { tipo: 'categoria', chave: cat.raiz, chaves: cat.chaves } };
  }
  if (RECUSA.test(termo)) return { erro: 'pergunta' };
  if (lista || / (?:e|ou|y|o|u) /.test(termo)) return { erro: 'varios' };
  return { metrica, lado, periodo, alvo: { tipo: 'texto', termo } };
}

// ── conta ──────────────────────────────────────────────────────────────────

function casaTexto(termo) {
  const esc = termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*');
  // Quem pergunta por mercado quer o supermercado, não o Mercado Pago ou Livre.
  const soMercado = /^mercados?$/.test(termo);
  // Termo curto só no começo da palavra: "99" não pode casar com "Canva04799".
  const ini = termo.length < 5 ? '(?<![\\p{L}\\d])' : '';
  const rx = new RegExp(ini + esc, 'u');
  return (tx) => {
    const d = limpar(tx.description);
    if (soMercado && /mercado\s*(?:pago|livre|libre)/.test(d) && !d.includes('supermercado')) return false;
    return rx.test(d);
  };
}

const somar = (l) => l.reduce((s, tx) => s + Math.abs(tx.amount_cents), 0);

function porLoja(lista) {
  const mapa = new Map();
  for (const tx of lista) {
    const nome = merchantKey(tx.description) || tx.description;
    const g = mapa.get(limpar(nome)) ?? { nome, cents: 0, n: 0 };
    g.cents += Math.abs(tx.amount_cents); g.n++;
    mapa.set(limpar(nome), g);
  }
  return [...mapa.values()].sort((a, b) => b.cents - a.cents);
}

/** `mesPadrao` ("AAAA-MM") vale quando a pergunta não cita período; vazio = tudo. */
export function responderPergunta(consulta, transacoes, { categorias = [], mesPadrao = '', hoje = new Date() } = {}) {
  const { metrica, lado, alvo } = consulta;
  const hojeIso = localIsoDate(hoje);
  const mesAtual = hojeIso.slice(0, 7);
  const base = transacoes.filter(tx => tx.currency == null);

  let periodo = consulta.periodo;
  let meses = null;
  if (metrica === 'media') {
    // Mês sem nenhum lançamento é mês não importado: contá-lo baixaria a média.
    // O mês em andamento também fica de fora, a não ser que seja o único.
    const comDados = [...new Set(base.map(tx => tx.date.slice(0, 7)))].sort()
      .filter(ym => !periodo?.de || (ym >= periodo.de.slice(0, 7) && ym <= periodo.ate.slice(0, 7)));
    const fechados = comDados.filter(ym => ym < mesAtual);
    meses = fechados.length ? fechados : comDados.filter(ym => ym === mesAtual);
    if (!periodo) meses = meses.slice(-6);
  } else if (!periodo) {
    periodo = mesPadrao ? mesInteiro(+mesPadrao.slice(0, 4), +mesPadrao.slice(5, 7)) : { de: null, ate: null };
  }

  const noPeriodo = meses
    ? (tx) => meses.includes(tx.date.slice(0, 7)) &&
        (!periodo?.de || (tx.date >= periodo.de && tx.date <= periodo.ate))
    : (tx) => !periodo.de || (tx.date >= periodo.de && tx.date <= periodo.ate);
  const noAlvo = !alvo ? () => true
    : alvo.tipo === 'categoria' ? (tx) => alvo.chaves.has(tx.category)
    : casaTexto(alvo.termo);
  const noLado = (tx) => lado === 'entrada' ? tx.amount_cents > 0 : tx.amount_cents < 0;

  const doPeriodo = transacoes.filter(noPeriodo);
  const reais = doPeriodo.filter(tx => !tx.transfer && noAlvo(tx));
  const daBase = reais.filter(tx => tx.currency == null);
  const lista = daBase.filter(noLado);

  const outras = {};
  for (const tx of reais) {
    if (tx.currency == null || (metrica !== 'resultado' && !noLado(tx))) continue;
    outras[tx.currency] = (outras[tx.currency] || 0) +
      (metrica === 'resultado' ? tx.amount_cents : Math.abs(tx.amount_cents));
  }

  const r = {
    metrica, lado, alvo, meses,
    periodo: meses?.length
      ? { de: `${meses[0]}-01`, ate: mesInteiro(+meses.at(-1).slice(0, 4), +meses.at(-1).slice(5, 7)).ate }
      : periodo ?? { de: null, ate: null },
    n: lista.length,
    cents: somar(lista),
    // Pessoa ou loja pode estar marcada como transferência: dizer, não esconder.
    transferencias: alvo?.tipo === 'texto'
      ? doPeriodo.filter(tx => tx.transfer && noLado(tx) && noAlvo(tx)).length : 0,
    outrasMoedas: Object.entries(outras).map(([moeda, cents]) => ({ moeda, cents })),
    itens: [],
    cobertura: null,
  };

  if (metrica === 'media') r.cents = meses.length ? Math.round(r.cents / meses.length) : 0;
  if (metrica === 'resultado') {
    r.entradas = somar(daBase.filter(tx => tx.amount_cents > 0));
    r.saidas = somar(daBase.filter(tx => tx.amount_cents < 0));
    r.cents = r.entradas - r.saidas;
    r.n = daBase.length;
  } else if (metrica === 'maiores') {
    r.itens = [...lista].sort((a, b) => Math.abs(b.amount_cents) - Math.abs(a.amount_cents)).slice(0, 5)
      .map(tx => ({ nome: tx.description, data: tx.date, cents: Math.abs(tx.amount_cents), n: 1 }));
  } else if (alvo) {
    r.itens = porLoja(lista).slice(0, 5);
  } else {
    const mapa = {}, qtd = {};
    for (const tx of lista) {
      mapa[tx.category] = (mapa[tx.category] || 0) + Math.abs(tx.amount_cents);
      qtd[tx.category] = (qtd[tx.category] || 0) + 1;
    }
    const contagem = apenasRaizes(qtd, categorias);
    r.itens = Object.entries(apenasRaizes(mapa, categorias)).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([categoria, cents]) => ({ categoria, cents, n: contagem[categoria] }));
  }

  // "Zero em dezembro" pode ser só extrato não importado. Uma semana de folga
  // evita o aviso em quem está em dia.
  if (base.length && !meses && r.periodo.de) {
    let de = base[0].date, ate = base[0].date;
    for (const tx of base) { if (tx.date < de) de = tx.date; if (tx.date > ate) ate = tx.date; }
    const fim = r.periodo.ate < hojeIso ? r.periodo.ate : hojeIso;
    const [a, m, d] = ate.split('-').map(Number);
    if (fim > localIsoDate(new Date(a, m - 1, d + 7)) || r.periodo.de.slice(0, 7) < de.slice(0, 7)) r.cobertura = { de, ate };
  }
  return r;
}
