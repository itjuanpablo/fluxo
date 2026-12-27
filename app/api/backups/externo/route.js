import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { t } from '@/lib/i18n';
import {
  SENHA_MINIMA, ativar, desligar, fazerAgora, listar, lugares, restaurar, situacao,
} from '@/lib/backup-externo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FRASES = {
  'sem-pasta': () => t('externo.err.folder'),
  'mesma-pasta': () => t('externo.err.sameFolder'),
  'neste-computador': () => t('externo.localConfirm'),
  'sem-permissao': () => t('externo.err.permission'),
  'sem-espaco': () => t('externo.err.space'),
  'senha-curta': () => t('externo.err.shortPassword', { n: SENHA_MINIMA }),
  'senha-errada': () => t('externo.err.password'),
  'danificado': () => t('externo.err.damaged'),
  'versao-nova': () => t('externo.err.newer'),
  'desligado': () => t('externo.err.off'),
};

// Só motivo conhecido vira frase própria: a mensagem crua do sistema traria o
// caminho completo de pastas da pessoa.
function frase(e) {
  if (e.codigo === 'sem-copia') return t('backups.safetyFailed', { msg: e.detalhe });
  return (FRASES[e.codigo] ?? (() => t('externo.err.generic')))();
}

const estado = () => {
  const s = situacao();
  return { ...s, erro: s.erro && { ...s.erro, frase: frase(s.erro) } };
};

export async function GET() {
  getDb(); // publica o idioma antes de traduzir
  return NextResponse.json({ ...estado(), lugares: lugares(), senhaMinima: SENHA_MINIMA });
}

export async function POST(request) {
  // Exigir JSON impede que outro site aberto no navegador dispare isto: esse
  // tipo só atravessa origens com uma permissão que o Fluxo nunca dá.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: t('externo.err.generic') }, { status: 415 });
  }
  getDb();
  try {
    const { acao, ...dados } = await request.json();
    if (acao === 'ativar') await ativar(dados);
    else if (acao === 'agora') await fazerAgora();
    else if (acao === 'desligar') await desligar();
    else if (acao === 'listar') return NextResponse.json({ backups: await listar(dados.pasta) });
    else if (acao === 'restaurar') return NextResponse.json({ ok: true, safetyBackup: await restaurar(dados) });
    else return NextResponse.json({ error: t('externo.err.generic') }, { status: 400 });
    return NextResponse.json({ ok: true, ...estado() });
  } catch (e) {
    if (!e.codigo) console.error(e);
    return NextResponse.json({ error: frase(e), codigo: e.codigo, ...estado() }, { status: e.codigo ? 400 : 500 });
  }
}
