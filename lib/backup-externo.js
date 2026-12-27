// Backup fora do computador: uma cópia CRIPTOGRAFADA do banco numa pasta que a
// própria pessoa já sincroniza (iCloud Drive, OneDrive, Google Drive…) ou num
// disco externo. O Fluxo não tem servidor: quem guarda é a nuvem dela, e o que
// chega lá não abre sem a senha.
//
// Formato do arquivo: MAGICO (8) | sal (16) | iv (12) | cifra | selo (16)
//   chave  = scrypt(senha, sal)
//   cifra  = AES-256-GCM(gzip(banco)), com MAGICO+sal+iv autenticados
// Cada arquivo carrega o próprio sal: basta ele e a senha para restaurar em
// outro computador. Mudou algum parâmetro? Troque o MAGICO, senão os arquivos
// antigos deixam de abrir.
//
// A senha nunca é gravada. A chave derivada fica em backup-externo.json (0600),
// fora do banco, para não viajar dentro das cópias locais.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { gzip, gunzip } from 'node:zlib';
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA_VERSION, backupDb, dataDir, getDb } from './db.js';

const MAGICO = Buffer.from('FLUXOBK1');
const CABECALHO = MAGICO.length + 16 + 12;
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const SUBPASTA = 'Fluxo Backups';
const GUARDAR = 30; // um arquivo por dia
const HORA = 60 * 60 * 1000;
// Pastas de nuvem que ficam fora de ~/Library, como o ~/Dropbox de versões antigas.
const NUVEM = /^(icloud ?drive|onedrive|dropbox|google ?drive|my drive|meu drive|mi unidad)\b/i;
const NOME = /^fluxo-([0-9a-f]{6})-(\d{4}-\d{2}-\d{2})\.fluxobackup$/;

export const SENHA_MINIMA = 10;

/** Falha com motivo conhecido; `codigo` vira frase na rota (app/api/backups/externo). */
export class ErroBackup extends Error {
  constructor(codigo) { super(codigo); this.codigo = codigo; }
}

const arquivoConfig = () => path.join(dataDir(), 'backup-externo.json');

function lerConfig() {
  try { return JSON.parse(fs.readFileSync(arquivoConfig(), 'utf8')); } catch { return null; }
}

function gravarConfig(c) {
  const temp = `${arquivoConfig()}.${randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(c, null, 2), { mode: 0o600 });
  fs.renameSync(temp, arquivoConfig());
}

// ── cifra ────────────────────────────────────────────────────────────────────

const derivar = (senha, sal) => promisify(scrypt)(senha.normalize('NFKC'), sal, 32, SCRYPT);

async function cifrar(dados, chave, sal) {
  const inicio = Buffer.concat([MAGICO, sal, randomBytes(12)]);
  const c = createCipheriv('aes-256-gcm', chave, inicio.subarray(-12)).setAAD(inicio);
  return Buffer.concat([inicio, c.update(await promisify(gzip)(dados)), c.final(), c.getAuthTag()]);
}

async function decifrar(arquivo, chave) {
  const inicio = arquivo.subarray(0, CABECALHO);
  const d = createDecipheriv('aes-256-gcm', chave, inicio.subarray(-12), { authTagLength: 16 })
    .setAAD(inicio).setAuthTag(arquivo.subarray(-16));
  return promisify(gunzip)(Buffer.concat([d.update(arquivo.subarray(CABECALHO, -16)), d.final()]));
}

// ── destino ──────────────────────────────────────────────────────────────────

const ICLOUD = 'Library/Mobile Documents/com~apple~CloudDocs';

/** Pastas prováveis, para a pessoa não precisar digitar caminho. */
export function lugares() {
  const casa = os.homedir();
  const achados = [];
  const icloud = path.join(casa, ICLOUD);
  if (fs.existsSync(icloud)) achados.push({ nome: 'iCloud Drive', caminho: icloud });
  const listar = (dir) => { try { return fs.readdirSync(dir).filter(n => !n.startsWith('.')); } catch { return []; } };
  const nuvens = path.join(casa, 'Library/CloudStorage');
  for (const n of listar(nuvens)) {
    // "GoogleDrive-ana@…" e "OneDrive-Pessoal": serviço e conta
    achados.push({ nome: n.replace('GoogleDrive', 'Google Drive').replace('-', ' · '), caminho: path.join(nuvens, n) });
  }
  for (const n of listar('/Volumes')) {
    const caminho = path.join('/Volumes', n);
    try {
      if (fs.realpathSync(caminho) === '/') continue; // o disco do próprio Mac
      fs.accessSync(caminho, fs.constants.W_OK);
      achados.push({ nome: n, caminho });
    } catch { /* só leitura: um .dmg aberto, por exemplo */ }
  }
  return achados;
}

/** Valida o que a pessoa escolheu e devolve a pasta onde dá mesmo para gravar. */
async function resolverPasta(escolhida) {
  if (typeof escolhida !== 'string' || !escolhida.trim()) throw new ErroBackup('sem-pasta');
  let pasta = escolhida.trim().replace(/^~(?=\/|$)/, os.homedir());
  if (!path.isAbsolute(pasta)) throw new ErroBackup('sem-pasta');
  const info = await fs.promises.stat(pasta).catch(traduzir);
  if (!info.isDirectory()) throw new ErroBackup('sem-pasta');
  pasta = await fs.promises.realpath(pasta);
  // Na raiz do Google Drive não se grava; os arquivos ficam uma pasta abaixo.
  if (path.basename(pasta).startsWith('GoogleDrive-')) {
    for (const n of ['Meu Drive', 'My Drive', 'Mi unidad']) {
      if (fs.existsSync(path.join(pasta, n))) { pasta = path.join(pasta, n); break; }
    }
  }
  const dados = fs.realpathSync(dataDir());
  if (pasta === dados || pasta.startsWith(dados + path.sep)) throw new ErroBackup('mesma-pasta');
  return pasta;
}

/**
 * A pasta fica só neste computador? Mesmo disco dos dados e fora das nuvens
 * conhecidas. É um palpite (um programa de nuvem pode sincronizar qualquer
 * pasta), por isso avisa em vez de proibir.
 */
function soNesteComputador(pasta) {
  try {
    if (fs.statSync(pasta).dev !== fs.statSync(dataDir()).dev) return false;
    const casa = fs.realpathSync(os.homedir());
    const dentro = (raiz) => pasta === raiz || pasta.startsWith(raiz + path.sep);
    if (['Library/Mobile Documents', 'Library/CloudStorage'].some(p => dentro(path.join(casa, p)))) return false;
    // Com "Mesa e Documentos" no iCloud, as pastas ficam no lugar de sempre e o
    // iCloud Drive ganha um atalho para cada uma.
    for (const n of ['Desktop', 'Documents']) {
      const atalho = path.join(casa, ICLOUD, n);
      if (dentro(path.join(casa, n)) && fs.existsSync(atalho) && dentro(fs.realpathSync(atalho))) return false;
    }
    return !pasta.split(path.sep).some(p => NUVEM.test(p));
  } catch { return false; } // desconectada: quem avisa é a cópia, que falha
}

/** Erro do sistema → motivo que dá para explicar. */
function traduzir(e) {
  if (e instanceof ErroBackup) throw e;
  if (['ENOENT', 'ENOTDIR', 'ENXIO', 'EIO'].includes(e.code)) throw new ErroBackup('sem-pasta');
  if (['EPERM', 'EACCES', 'EROFS'].includes(e.code)) throw new ErroBackup('sem-permissao');
  if (['ENOSPC', 'EDQUOT'].includes(e.code)) throw new ErroBackup('sem-espaco');
  throw e;
}

// ── copiar ───────────────────────────────────────────────────────────────────

/** O banco inteiro, inclusive o que ainda está no -wal. */
function retrato() {
  const temp = path.join(dataDir(), `externo-${randomBytes(6).toString('hex')}.db`);
  try {
    getDb().prepare('VACUUM INTO ?').run(temp);
    return fs.readFileSync(temp);
  } finally { fs.rmSync(temp, { force: true }); }
}

const diaLocal = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');

async function copiar(c) {
  const agora = new Date(); // antes do retrato: mudança durante a cópia entra na próxima
  const dados = retrato();
  const chave = Buffer.from(c.chave, 'base64');
  const cifrado = await cifrar(dados, chave, Buffer.from(c.sal, 'base64'));

  // A pasta escolhida tem de existir: criá-la com o pendrive desconectado
  // gravaria no próprio Mac, com a pessoa achando que está protegida.
  await fs.promises.access(c.pasta).catch(traduzir);
  const destino = path.join(c.pasta, SUBPASTA);
  const nome = `fluxo-${c.maquina}-${diaLocal(agora)}.fluxobackup`;
  const temp = path.join(destino, `.${nome}.tmp`);
  try {
    await fs.promises.mkdir(destino, { recursive: true });
    await fs.promises.writeFile(temp, cifrado, { flush: true, mode: 0o600 });
    // Relê e abre antes de valer: backup que não restaura não é backup.
    const lido = await decifrar(await fs.promises.readFile(temp), chave);
    if (!lido.equals(dados)) throw new Error('a cópia gravada não confere');
    await fs.promises.rename(temp, path.join(destino, nome));
  } catch (e) {
    await fs.promises.rm(temp, { force: true }).catch(() => {});
    traduzir(e);
  }

  // Só os DESTE computador: outro Fluxo pode usar a mesma pasta.
  const meus = (await fs.promises.readdir(destino)).filter(n => n.match(NOME)?.[1] === c.maquina).sort();
  for (const velho of meus.slice(0, -GUARDAR)) await fs.promises.rm(path.join(destino, velho), { force: true }).catch(() => {});
  return { em: agora.toISOString(), arquivo: nome, bytes: cifrado.length };
}

// Uma operação por vez, venha do relógio ou do botão. Global porque o Next pode
// carregar este módulo duas vezes: uma para a agenda e outra para a rota.
const emFila = (f) => (globalThis.__fluxoFilaExterna =
  (globalThis.__fluxoFilaExterna ?? Promise.resolve()).catch(() => {}).then(f));

export const fazerAgora = () => emFila(async () => {
  const c = lerConfig();
  if (!c) throw new ErroBackup('desligado');
  // Relê antes de gravar o resultado: a pessoa pode ter desligado no meio.
  const anotar = (mudanca) => { if (lerConfig()?.sal === c.sal) gravarConfig({ ...c, ...mudanca }); };
  try {
    const ultimo = await copiar(c);
    anotar({ ultimo, erro: null });
    return ultimo;
  } catch (e) {
    console.error(`[backup externo] falhou: ${e.message}`);
    anotar({ erro: { desde: c.erro?.desde ?? new Date().toISOString(), codigo: e.codigo ?? 'falhou' } });
    throw e;
  }
});

/** Só vale depois de a primeira cópia dar certo. `mesmoAssim`: a pessoa leu o aviso e quer. */
export const ativar = ({ pasta, senha, mesmoAssim }) => emFila(async () => {
  if (typeof senha !== 'string' || senha.length < SENHA_MINIMA) throw new ErroBackup('senha-curta');
  const destino = await resolverPasta(pasta);
  if (mesmoAssim !== true && soNesteComputador(destino)) throw new ErroBackup('neste-computador');
  const sal = randomBytes(16);
  const c = {
    pasta: destino,
    maquina: lerConfig()?.maquina ?? randomBytes(3).toString('hex'),
    sal: sal.toString('base64'),
    chave: (await derivar(senha, sal)).toString('base64'),
    erro: null,
  };
  c.ultimo = await copiar(c);
  gravarConfig(c);
});

/** Para de copiar. Os arquivos que já estão na pasta ficam lá. */
export const desligar = () => emFila(async () => fs.rmSync(arquivoConfig(), { force: true }));

/** Para a tela. Nunca inclui a chave. */
export function situacao() {
  const c = lerConfig();
  if (!c) return { ligado: false };
  return {
    ligado: true, pasta: path.join(c.pasta, SUBPASTA), ultimo: c.ultimo, erro: c.erro,
    soAqui: soNesteComputador(c.pasta),
  };
}

// ── restaurar ────────────────────────────────────────────────────────────────

async function pastaDosBackups(pasta) {
  const base = await resolverPasta(pasta);
  const sub = path.join(base, SUBPASTA);
  return fs.existsSync(sub) ? sub : base;
}

export async function listar(pasta) {
  const dir = await pastaDosBackups(pasta);
  const minha = lerConfig()?.maquina;
  const nomes = (await fs.promises.readdir(dir).catch(traduzir)).filter(n => NOME.test(n));
  return Promise.all(nomes.map(async (nome) => {
    const [, maquina, dia] = nome.match(NOME);
    const { size } = await fs.promises.stat(path.join(dir, nome));
    return { nome, dia, maquina, bytes: size, daqui: maquina === minha };
  })).then(l => l.sort((a, b) => b.dia.localeCompare(a.dia) || a.maquina.localeCompare(b.maquina)));
}

/** Recusa o que não é um banco do Fluxo inteiro e que esta versão entenda. */
function conferirBanco(arquivo) {
  let db;
  try {
    db = new DatabaseSync(arquivo, { readOnly: true });
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new ErroBackup('danificado');
    db.prepare('SELECT COUNT(*) FROM transactions').get();
    if (db.prepare('PRAGMA user_version').get().user_version > SCHEMA_VERSION) throw new ErroBackup('versao-nova');
  } catch (e) {
    throw e instanceof ErroBackup ? e : new ErroBackup('danificado');
  } finally { db?.close(); }
}

/** Troca o banco ativo por `origem`, guardando antes uma cópia do atual. */
export function trocarBanco(origem) {
  const db = getDb();
  const seguranca = backupDb(db, 'pre-restore');
  if (!seguranca.path) throw Object.assign(new ErroBackup('sem-copia'), { detalhe: seguranca.error });
  db.close();
  delete globalThis.__fluxoDb;
  const alvo = path.join(dataDir(), 'fluxo.db');
  fs.copyFileSync(origem, alvo);
  // Um -wal do banco antigo seria aplicado sobre o novo e o corromperia.
  for (const resto of ['-wal', '-shm']) fs.rmSync(alvo + resto, { force: true });
  return path.basename(seguranca.path);
}

export const restaurar = ({ pasta, nome, senha }) => emFila(async () => {
  if (typeof nome !== 'string' || !NOME.test(nome)) throw new ErroBackup('danificado');
  const arquivo = await fs.promises.readFile(path.join(await pastaDosBackups(pasta), nome)).catch(traduzir);
  if (arquivo.length < CABECALHO + 16 || !arquivo.subarray(0, MAGICO.length).equals(MAGICO)) throw new ErroBackup('danificado');
  const chave = await derivar(String(senha ?? ''), arquivo.subarray(MAGICO.length, MAGICO.length + 16));
  let dados;
  // O selo não distingue senha errada de arquivo alterado; a frase diz os dois.
  try { dados = await decifrar(arquivo, chave); } catch { throw new ErroBackup('senha-errada'); }

  const temp = path.join(dataDir(), `externo-${randomBytes(6).toString('hex')}.db`);
  try {
    fs.writeFileSync(temp, dados, { mode: 0o600 });
    conferirBanco(temp);
    return trocarBanco(temp);
  } finally { fs.rmSync(temp, { force: true }); }
});

// ── agenda ───────────────────────────────────────────────────────────────────

const mexidoEm = () => Math.max(...['', '-wal'].map(s =>
  fs.statSync(path.join(dataDir(), `fluxo.db${s}`), { throwIfNoEntry: false })?.mtimeMs ?? 0));

/** Há o que copiar? Sem mudança nos dados, a última cópia continua valendo. */
export function precisaCopiar() {
  const c = lerConfig();
  return !!c && (!!c.erro || !c.ultimo || mexidoEm() > Date.parse(c.ultimo.em));
}

/** Chamada uma vez por instrumentation.js, quando o servidor sobe. */
export function agendar() {
  if (globalThis.__fluxoBackupExterno) return; // hot reload do `next dev`
  const conferir = () => { if (precisaCopiar()) fazerAgora().catch(() => {}); }; // o erro já ficou anotado
  setTimeout(conferir, 60 * 1000).unref();
  globalThis.__fluxoBackupExterno = setInterval(conferir, HORA).unref();
}
