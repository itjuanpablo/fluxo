// Os lugares do aplicativo, uma vez só: menu lateral, barra do celular e a
// lista de Gerenciar leem daqui.

/** [chave da aba (?tab=), ícone, texto] */
export const SECOES = [
  ['lancamentos', 'lista', 'manage.tab.tx'],
  ['categorias', 'categorias', 'manage.tab.cats'],
  ['contas', 'contas', 'manage.tab.accounts'],
  ['apagar', 'agenda', 'bills.title'],
  ['assinaturas', 'repetir', 'bills.subscriptionTitle'],
  ['essenciais', 'casa', 'bills.essentialTitle'],
  ['regras', 'regras', 'manage.tab.rules'],
  ['importacoes', 'importar', 'import.batches'],
  ['backups', 'backup', 'manage.tab.backups'],
];

const secao = (k) => {
  const [chave, icone, texto] = SECOES.find(([x]) => x === k);
  return [`/gerenciar?tab=${chave}`, icone, texto];
};

export const MENU = [
  { itens: [
    ['/', 'painel', 'nav.dashboard'],
    secao('lancamentos'),
    ['/cartoes', 'cartao', 'nav.cards'],
    secao('apagar'),
    ['/evolucao', 'linha', 'nav.evolution'],
    ['/relatorio', 'relatorio', 'report.title'],
    ['/evoluir', 'simulador', 'nav.evolve'],
  ] },
  { titulo: 'nav.manage',
    itens: ['contas', 'categorias', 'assinaturas', 'essenciais', 'regras', 'importacoes', 'backups'].map(secao) },
];

export const BARRA_CELULAR = [
  ['/', 'painel', 'nav.home'],
  ['/cartoes', 'cartao', 'nav.cards'],
  ['/evolucao', 'linha', 'nav.evolution'],
  ['/evoluir', 'simulador', 'nav.evolve'],
  ['/gerenciar', 'lista', 'nav.manage'],
];
