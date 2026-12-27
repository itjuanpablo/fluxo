// Categorização em cascata: regras do usuário → dicionário embutido → a revisar.
// Determinístico e transparente: nada de caixa-preta.
//
// Devolve CHAVE de categoria (CAT.FOOD), nunca nome traduzido: o nome muda com
// o idioma e com o gosto do usuário, a chave não. Ver docs/i18n.md.
//
// Há um dicionário por região (REGION.keywords: 'br' | 'ar' | 'es'), porque comércio é
// local: "Coto" só quer dizer supermercado na Argentina, "99*" só quer dizer
// corrida no Brasil. A instância roda em um idioma só, então só um dicionário é
// consultado — mas todos ficam exportados para poder testar.

import { CAT } from './categories.js';
import { REGION } from './config.js';

/**
 * Dicionário Brasil — calibrado nos extratos/faturas Mercado Pago do usuário.
 * Conteúdo idêntico ao de antes da i18n; só o destino virou chave.
 */
const KEYWORDS_BR = [
  // Transporte (corridas 99 aparecem como "99*")
  { kw: ['99*', 'uber', 'posto ', 'combustivel', 'estacionamento'], cat: CAT.TRANSPORT },
  // Alimentação
  { kw: ['supermercado', 'mercadinho', 'padaria', 'ifood', 'restaurante', 'lanch', 'center box', 'atacad', 'acougue', 'hortifruti'], cat: CAT.FOOD },
  // Assinaturas e telefonia
  { kw: ['amazon prime', 'amazonprime', 'netflix', 'spotify', 'melimais', 'tim s a', 'vivo ', 'claro ', 'disney', 'hbo', 'youtube premium', 'globoplay'], cat: CAT.SUBSCRIPTIONS },
  // Saúde
  { kw: ['farmacia', 'drogaria', 'academia', 'fitness', 'clinica', 'laborator'], cat: CAT.HEALTH },
  // Compras
  { kw: ['mercadolivre', 'shein', 'shopee', 'aliexpress', 'amazon br', 'magalu', 'americanas'], cat: CAT.SHOPPING },
  // Viagem
  { kw: ['airbnb', 'latam', 'gol linhas', 'azul linhas', 'booking', 'hotel', 'hostel'], cat: CAT.TRAVEL },
  // Moradia
  { kw: ['aluguel', 'cemig', 'energia', 'enel', 'copasa', 'saneamento', 'condominio', 'internet'], cat: CAT.HOUSING },
  // Financeiro (juros, tarifas, empréstimos)
  { kw: ['emprestimo', 'juros', 'iof', 'tarifa', 'anuidade', 'seguro'], cat: CAT.FINANCIAL },
  // Renda
  { kw: ['rendimentos', 'salario', 'reembolso'], cat: CAT.INCOME },
];

/**
 * Dicionário Argentina — comércios e serviços de uso corrente. Inclui
 * prestadoras provinciais (EPEC, Ecogas, Aguas Cordobesas, Red Bus, Apross)
 * além das nacionais: quem mora fora de Buenos Aires não é atendido só por
 * marca nacional.
 *
 * A ORDEM IMPORTA, porque o casamento é por substring:
 *   - assinaturas antes de moradia: "Personal Pay" (carteira) contém
 *     "personal" (telefonia), e cair em moradia seria errado;
 *   - token curto vira RegExp com \b: "Día" e "Vea" (supermercados) casariam
 *     dentro de "dias", "mediador", "veame"; "Max" casaria em "maxikiosco".
 */
const KEYWORDS_AR = [
  // Assinaturas e streaming (antes de moradia: ver nota acima)
  // "Pago de suscripción Nivel N" é a assinatura do próprio Mercado Pago
  // (níveis de benefício) — visto em extrato real.
  { kw: ['netflix', 'spotify', 'disney', 'star+', 'paramount', 'hbo', /\bmax\b/, 'personal pay', 'youtube premium', 'apple.com/bill', 'meli+', 'pago de suscripcion', 'suscripcion nivel'], cat: CAT.SUBSCRIPTIONS },
  // Delivery e comida
  { kw: ['rappi', 'pedidosya', 'pedidos ya', 'mostaza', 'grido', 'kiosco', 'panaderia', 'rotiseria', 'restaurante', 'parrilla', 'cafe ', 'mcdonald', 'burger king', 'starbucks'], cat: CAT.FOOD },
  // Supermercado e almacén
  { kw: ['coto', 'carrefour', 'libertad', 'disco', 'jumbo', 'vital', 'maxiconsumo', /\bdia\b/, /\bvea\b/, 'super mami', 'almacen'], cat: CAT.FOOD },
  // Serviços da casa (luz, gás, água, telecom) → moradia
  { kw: ['epec', 'ecogas', 'aguas cordobesas', 'municipalidad', 'rentas', 'alquiler', 'expensas', 'personal ', 'movistar', 'claro ', 'telecentro', /\bflow\b/, 'fibertel', 'cablevision', 'internet'], cat: CAT.HOUSING },
  // Transporte
  { kw: [/\bsube\b/, 'red bus', 'redbus', 'ypf', 'shell', 'axion', 'puma energia', 'cabify', 'uber', 'didi', 'estacionamiento', 'playa de estacion', 'peaje'], cat: CAT.TRANSPORT },
  // Saúde
  { kw: ['farmacity', 'del aguila', 'farmacia', 'osde', 'swiss medical', 'apross', 'galeno', 'sancor salud', 'laboratorio', 'clinica', 'sanatorio', 'gimnasio'], cat: CAT.HEALTH },
  // Compras
  { kw: ['mercado libre', 'mercadolibre', 'fravega', 'musimundo', 'garbarino', 'falabella', 'dexter', 'shein', 'aliexpress', 'temu'], cat: CAT.SHOPPING },
  // Viagem
  { kw: ['aerolineas', 'flybondi', 'despegar', 'booking', 'airbnb', 'hotel', 'hosteria', 'cabana'], cat: CAT.TRAVEL },
  // Financeiro: impostos e encargos que o banco cobra por dentro.
  // 'monotributo' e 'imp. afip' vistos em extrato real de conta sueldo: são
  // débito direto de tributo, e cair em "a revisar" todo mês é trabalho manual
  // repetido para algo que nunca muda de natureza.
  { kw: ['impuesto al debito', 'impuesto al credito', 'ley 25413', 'percepcion', 'retencion', 'iva ', 'iibb', 'ingresos brutos', 'sellado', 'impuesto al sello', 'interes', 'intereses', 'comision', 'mantenimiento de cuenta', 'seguro', 'prestamo', 'monotributo', 'imp. afip', 'imp afip', /\barca\b/], cat: CAT.FINANCIAL },
  // Fintech (carteiras): sem mais contexto, é movimentação financeira
  { kw: ['mercado pago', 'mercadopago', /\buala\b/, 'naranja x', 'brubank', 'modo ', 'cvu'], cat: CAT.FINANCIAL },
  // Renda. 'capitalizacion' é o juro que o banco credita na caixa de poupança —
  // visto em extrato real, e é receita, não transferência.
  { kw: ['sueldo', 'haberes', 'honorarios', 'transferencia recibida', 'reintegro', 'devolucion', 'plazo fijo', 'rendimientos', 'capitalizacion'], cat: CAT.INCOME },
];

/**
 * Dicionário Espanha — marcas e termos de uso corrente. Ainda NÃO calibrado com
 * extrato real, então fica no que é inequívoco: Bizum e transferência recebida
 * vão para "Por revisar". A ordem importa ("uber eats" antes de "uber"), e
 * "internet" fica de fora: "COMPRA INTERNET EN ..." é compra on-line, não a conta de casa.
 */
const KEYWORDS_ES = [
  { kw: ['netflix', 'spotify', 'disney', 'hbo', /\bmax\b/, 'amazon prime', 'prime video', 'youtube premium', 'apple.com/bill', 'dazn', 'filmin', 'movistar plus'], cat: CAT.SUBSCRIPTIONS },
  { kw: ['mercadona', 'carrefour', 'lidl', /\baldi\b/, 'alcampo', 'eroski', /\bconsum\b/, 'ahorramas', 'hipercor', 'bonpreu', 'condis', 'gadis', 'froiz', /(?<!\b(?:al|del|un|por) )\bdia\b(?! *\d)/, 'supermercado', 'fruteria', 'panaderia', 'carniceria', 'pescaderia'], cat: CAT.FOOD },
  { kw: ['restaurante', 'cafeteria', 'cerveceria', /\bbar\b/, 'glovo', 'just eat', 'uber eats', 'mcdonald', 'burger king', 'telepizza', 'starbucks'], cat: CAT.FOOD },
  { kw: ['alquiler', 'hipoteca', 'comunidad de propietarios', 'comunidad prop', 'iberdrola', 'endesa', 'naturgy', 'totalenergies', 'holaluz', 'octopus energy', 'canal de isabel', 'aigues', 'aguas de', /\bibi\b/, 'movistar', 'vodafone', 'orange', 'yoigo', 'masmovil', 'pepephone', 'lowi', /\bdigi\b/, /\bo2\b/], cat: CAT.HOUSING },
  { kw: ['repsol', 'cepsa', 'moeve', 'galp', 'shell', 'petronor', 'ballenoil', 'plenoil', 'gasolinera', 'renfe', 'metro de', 'metro madrid', /\btmb\b/, /\bemt\b/, 'cabify', 'uber', 'freenow', 'free now', 'parking', 'aparcamiento', 'peaje', 'autopista'], cat: CAT.TRANSPORT },
  { kw: ['farmacia', 'sanitas', 'adeslas', /\bdkv\b/, 'asisa', 'clinica', 'dentista', /\bdental\b/, 'optica', 'hospital', 'gimnasio', 'basic-fit', 'basic fit'], cat: CAT.HEALTH },
  { kw: ['amazon', 'el corte ingles', /\bzara\b/, /\bmango\b/, 'primark', 'decathlon', 'ikea', 'leroy merlin', 'mediamarkt', 'media markt', 'fnac', 'aliexpress', 'shein', 'temu', 'wallapop', 'vinted', 'pccomponentes'], cat: CAT.SHOPPING },
  { kw: ['booking', 'airbnb', /\biberia\b/, 'vueling', 'ryanair', 'air europa', 'easyjet', 'volotea', 'edreams', 'hotel', 'hostal'], cat: CAT.TRAVEL },
  { kw: ['comision', 'intereses', 'seguro', 'mapfre', 'linea directa', 'prestamo', 'agencia tributaria', /\baeat\b/, 'seguridad social', /\btgss\b/, 'autonomos', 'mantenimiento de cuenta'], cat: CAT.FINANCIAL },
  { kw: ['nomina', /\bpension\b/, /\bsepe\b/, 'devolucion', 'reembolso'], cat: CAT.INCOME },
];

/** Dicionários por região, expostos para teste (a instância usa um só). */
export const KEYWORD_DICTS = { br: KEYWORDS_BR, ar: KEYWORDS_AR, es: KEYWORDS_ES };

/**
 * Dicionário da região ATIVA. É FUNÇÃO, não constante — e a diferença aqui não
 * é estética, é de resultado.
 *
 * Como constante, o valor era decidido na carga do módulo, quando o locale só
 * podia vir do `.env`. Desde a v4.1 o idioma normalmente vem do BANCO (a pessoa
 * escolhe no seletor 🌐), e nesse caminho o módulo já havia sido avaliado —
 * então uma instalação em espanhol seguia categorizando com o dicionário
 * brasileiro. Efeito medido: "MONOTRIBUTO FISICAS", "SUPER MAMI", "IMP. AFIP"
 * caíam todos em "a revisar", e o dono do app concluía que a categorização
 * automática simplesmente não funciona na Argentina.
 *
 * O custo de resolver por chamada é uma leitura de propriedade num objeto.
 */
export const activeKeywords = () => KEYWORD_DICTS[REGION.keywords] || KEYWORDS_BR;

const normalize = s => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const hits = (d, kw) =>
  kw.some(k => (k instanceof RegExp ? k.test(d) : d.includes(normalize(k))));

/**
 * Descrição → chave de categoria. Regra do usuário ganha do dicionário; nada
 * casou, devolve CAT.TO_REVIEW (o usuário decide, o programa não adivinha).
 *
 * Entre várias regras que casam, vence a de padrão mais LONGO, que é a mais
 * específica. Antes vencia a mais antiga: uma regra "Pix recebido" anulava todas
 * as "Pix recebido Fulano" criadas depois, e ensinar o app não adiantava nada.
 *
 * @param {string} description
 * @param {Array<{pattern: string, category: string}>} rules regras do usuário (prioridade máxima)
 * @param {Array<{kw: Array<string|RegExp>, cat: string}>} [dict] dicionário (padrão: o da região ativa)
 * @returns {string} chave de categoria
 */
export function categorize(description, rules = [], dict = activeKeywords()) {
  const d = normalize(description);
  let melhor = null, tamanho = 0;
  for (const r of rules) {
    const p = normalize(r.pattern);
    if (p.length > tamanho && d.includes(p)) { melhor = r; tamanho = p.length; }
  }
  if (melhor) return melhor.category;
  for (const { kw, cat } of dict) {
    if (hits(d, kw)) return cat;
  }
  return CAT.TO_REVIEW;
}
