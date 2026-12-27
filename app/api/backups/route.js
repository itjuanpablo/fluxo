import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { NextResponse } from 'next/server';
import { dataDir } from '@/lib/db';
import { trocarBanco } from '@/lib/backup-externo';
import { t } from '@/lib/i18n';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const backupsDir = () => path.join(dataDir(), 'backups');
const safeName = name => typeof name === 'string' && /^fluxo-[A-Za-z0-9-]+\.db$/.test(name);

/** Quantos lançamentos há na cópia: sem isto, uma vazia parece igual a uma boa. */
function contar(arquivo) {
  let db;
  try {
    // immutable: a cópia não muda, e sem isto o SQLite criaria -wal e -shm ao lado.
    const url = pathToFileURL(arquivo);
    url.search = '?immutable=1';
    db = new DatabaseSync(url, { readOnly: true });
    return db.prepare('SELECT COUNT(*) AS n FROM transactions').get().n;
  } catch { return null; } finally { db?.close(); }
}

export async function GET() {
  try {
    const dir = backupsDir();
    if (!fs.existsSync(dir)) return NextResponse.json({ backups: [] });
    const backups = fs.readdirSync(dir).filter(safeName).map(name => {
      const stat = fs.statSync(path.join(dir, name));
      return { name, bytes: stat.size, modifiedAt: stat.mtime.toISOString(), transactions: contar(path.join(dir, name)) };
    }).sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    return NextResponse.json({ backups });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Restauração é propositalmente uma operação separada e protegida: antes de
// substituir o banco ativo, cria uma cópia independente que o usuário poderá
// restaurar novamente caso tenha escolhido o arquivo errado.
export async function POST(request) {
  try {
    const { name } = await request.json();
    if (!safeName(name)) return NextResponse.json({ error: t('backups.invalid') }, { status: 400 });
    const source = path.join(backupsDir(), name);
    if (!fs.existsSync(source)) return NextResponse.json({ error: t('backups.notFound') }, { status: 404 });
    return NextResponse.json({ ok: true, safetyBackup: trocarBanco(source) });
  } catch (error) {
    if (error.codigo === 'sem-copia') return NextResponse.json({ error: t('backups.safetyFailed', { msg: error.detalhe }) }, { status: 500 });
    return NextResponse.json({ error: error.message || t('backups.restoreFailed') }, { status: 500 });
  }
}
