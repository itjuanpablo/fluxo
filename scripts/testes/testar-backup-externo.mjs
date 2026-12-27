#!/usr/bin/env node
// Testes do backup fora do computador: `node scripts/testes/testar-backup-externo.mjs`.
// Tudo em /tmp, com banco e "nuvem" de mentira.
//
// O que se protege: o que sai do computador não pode ser lido sem a senha, volta
// inteiro com ela, e uma falha nunca passa por sucesso nem estraga os dados atuais.

import fs from 'node:fs';
import path from 'node:path';

const TMP = fs.realpathSync(fs.mkdtempSync('/tmp/fluxo-teste-externo-'));
const pastaDe = (n) => { const p = path.join(TMP, n); fs.mkdirSync(p); return p; };
process.env.FLUXO_DATA_DIR = pastaDe('dados');
const CASA = pastaDe('casa');
process.env.HOME = CASA; // é por ela que o Fluxo reconhece as pastas de nuvem
const ICLOUD = path.join(CASA, 'Library/Mobile Documents/com~apple~CloudDocs');
const NUVEM = path.join(ICLOUD, 'nuvem');
fs.mkdirSync(NUVEM, { recursive: true });
const DENTRO = path.join(NUVEM, 'Fluxo Backups');
const CONFIG = path.join(process.env.FLUXO_DATA_DIR, 'backup-externo.json');
const SENHA = 'uma senha de teste';

const { getDb, SCHEMA_VERSION } = await import('../../lib/db.js');
const b = await import('../../lib/backup-externo.js');

let pass = 0;
const fails = [];
const eq = (nome, a, e) => {
  if (JSON.stringify(a) === JSON.stringify(e)) { pass++; return; }
  fails.push(`${nome}\n      esperado: ${JSON.stringify(e)}\n      obtido:   ${JSON.stringify(a)}`);
};
const recusa = async (nome, f, codigo) => eq(nome, await f().then(() => 'passou', e => e.codigo ?? e.message), codigo);
const guardar = (chave, valor) => getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(chave, valor);
const ler = (chave) => getDb().prepare('SELECT value FROM settings WHERE key = ?').get(chave)?.value;
const config = () => JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
const restos = () => [...fs.readdirSync(process.env.FLUXO_DATA_DIR), ...fs.readdirSync(DENTRO)].filter(n => /externo-.*\.db|\.tmp/.test(n));
console.error = () => {}; // as falhas provocadas aqui são esperadas

try {
  guardar('segredo', 'SALARIO-SECRETO');

  // ── ativar ─────────────────────────────────────────────────────────────────
  eq('começa desligado', b.situacao(), { ligado: false });
  eq('desligado, não há o que copiar', b.precisaCopiar(), false);
  await recusa('senha curta', () => b.ativar({ pasta: NUVEM, senha: 'curta' }), 'senha-curta');
  await recusa('pasta que não existe', () => b.ativar({ pasta: path.join(TMP, 'nada'), senha: SENHA }), 'sem-pasta');
  await recusa('caminho relativo', () => b.ativar({ pasta: 'nuvem', senha: SENHA }), 'sem-pasta');
  await recusa('a própria pasta de dados', () => b.ativar({ pasta: process.env.FLUXO_DATA_DIR, senha: SENHA }), 'mesma-pasta');
  const trancada = path.join(ICLOUD, 'trancada');
  fs.mkdirSync(trancada);
  fs.chmodSync(trancada, 0o500);
  if (process.getuid() !== 0) await recusa('pasta sem permissão', () => b.ativar({ pasta: trancada, senha: SENHA }), 'sem-permissao');
  fs.chmodSync(trancada, 0o700);
  // ── pasta que não protege: fica neste mesmo computador ─────────────────────
  const casa = (p) => { const c = path.join(CASA, p); fs.mkdirSync(c, { recursive: true }); return c; };
  const locais = ['Downloads', 'Documents/copias', 'Desktop', 'Library/Outra', 'DropboxAntigo'].map(casa);
  for (const pasta of locais) {
    await recusa(`avisa: ${path.relative(CASA, pasta)}`, () => b.ativar({ pasta, senha: SENHA }), 'neste-computador');
    eq('e não grava nada antes do sim', fs.readdirSync(pasta), []);
  }
  await recusa('só um sim de verdade vale', () => b.ativar({ pasta: locais[0], senha: SENHA, mesmoAssim: 'x' }), 'neste-computador');
  eq('nenhuma tentativa ligou o backup', b.situacao(), { ligado: false });

  await b.ativar({ pasta: locais[0], senha: SENHA, mesmoAssim: true });
  eq('com o sim, ativa e a tela continua avisando', [b.situacao().ligado, b.situacao().soAqui], [true, true]);
  for (const n of ['Desktop', 'Documents']) fs.symlinkSync(path.join(CASA, n), path.join(ICLOUD, n)); // Mesa e Documentos no iCloud
  for (const pasta of [locais[1], locais[2], ...['Library/CloudStorage/OneDrive-Pessoal', 'Dropbox', 'Google Drive/Backup'].map(casa)]) {
    await b.ativar({ pasta, senha: SENHA });
    eq(`não incomoda: ${path.relative(CASA, pasta)}`, b.situacao().soAqui, false);
  }
  await b.desligar();

  await b.ativar({ pasta: NUVEM, senha: SENHA });
  const [hoje] = fs.readdirSync(DENTRO);
  eq('um arquivo, com computador e dia no nome', /^fluxo-[0-9a-f]{6}-\d{4}-\d{2}-\d{2}\.fluxobackup$/.test(hoje), true);

  // ── nada legível sai do computador ─────────────────────────────────────────
  const cifrado = fs.readFileSync(path.join(DENTRO, hoje));
  eq('sem o conteúdo', cifrado.includes('SALARIO-SECRETO'), false);
  eq('nem sinal de banco', cifrado.includes('SQLite format'), false);
  eq('a senha não é gravada', fs.readFileSync(CONFIG, 'utf8').includes(SENHA), false);
  eq('a configuração é só do dono', fs.statSync(CONFIG).mode & 0o777, 0o600);
  eq('a tela não recebe a chave', JSON.stringify(b.situacao()).includes(config().chave), false);

  // ── quando copiar ──────────────────────────────────────────────────────────
  eq('sem mudança, não copia', b.precisaCopiar(), false);
  await new Promise(r => setTimeout(r, 20));
  guardar('depois', 'novo');
  eq('com mudança, copia', b.precisaCopiar(), true);
  await Promise.all([b.fazerAgora(), b.fazerAgora(), b.fazerAgora()]);
  eq('no mesmo dia, o arquivo é o mesmo', fs.readdirSync(DENTRO), [hoje]);
  eq('mas o conteúdo é outro', fs.readFileSync(path.join(DENTRO, hoje)).equals(cifrado), false);

  // ── rotação ────────────────────────────────────────────────────────────────
  const { maquina } = config();
  for (let i = 1; i <= 35; i++) {
    fs.writeFileSync(path.join(DENTRO, `fluxo-${maquina}-2020-01-${String(i).padStart(2, '0')}.fluxobackup`), 'x');
  }
  const alheios = ['fluxo-ffffff-2019-01-01.fluxobackup', 'foto.jpg'];
  for (const n of alheios) fs.writeFileSync(path.join(DENTRO, n), 'x');
  await b.fazerAgora();
  const ficaram = fs.readdirSync(DENTRO);
  eq('guarda 30 deste computador', ficaram.filter(n => n.includes(maquina)).length, 30);
  eq('o de hoje entre eles', ficaram.includes(hoje), true);
  eq('sem tocar no que não é dele', alheios.every(n => ficaram.includes(n)), true);

  // ── falha aparece e se resolve ─────────────────────────────────────────────
  fs.renameSync(NUVEM, `${NUVEM}-fora`);
  await recusa('pendrive desconectado', () => b.fazerAgora(), 'sem-pasta');
  eq('não recria a pasta no Mac', fs.existsSync(NUVEM), false);
  const desde = b.situacao().erro?.desde;
  eq('a falha fica anotada', [b.situacao().erro?.codigo, !!b.situacao().ultimo], ['sem-pasta', true]);
  eq('e tenta de novo mesmo sem mudança', b.precisaCopiar(), true);
  await b.fazerAgora().catch(() => {});
  eq('contando desde a primeira', b.situacao().erro?.desde, desde);
  fs.renameSync(`${NUVEM}-fora`, NUVEM);
  await b.fazerAgora();
  eq('voltou, limpa o aviso', b.situacao().erro, null);

  // ── restaurar ──────────────────────────────────────────────────────────────
  const lista = await b.listar(NUVEM);
  eq('lista a mais nova primeiro', [lista[0].nome, lista[0].daqui], [hoje, true]);
  eq('aceita apontar a pasta de dentro', (await b.listar(DENTRO)).length, lista.length);
  guardar('segredo', 'ESTRAGADO');
  const pedir = (extra) => () => b.restaurar({ pasta: NUVEM, nome: hoje, senha: SENHA, ...extra });
  await recusa('senha errada', pedir({ senha: 'outra senha qualquer' }), 'senha-errada');
  await recusa('nome que sai da pasta', pedir({ nome: '../../dados/fluxo.db' }), 'danificado');
  await recusa('arquivo que não é backup', pedir({ nome: alheios[0] }), 'danificado');
  const bom = fs.readFileSync(path.join(DENTRO, hoje));
  for (const [nome, i] of [['sal', 10], ['iv', 30], ['miolo', 200], ['selo', bom.length - 1]]) {
    const ruim = Buffer.from(bom); ruim[i] ^= 1;
    const arq = 'fluxo-eeeeee-2020-02-02.fluxobackup';
    fs.writeFileSync(path.join(DENTRO, arq), ruim);
    await recusa(`um bit trocado (${nome})`, pedir({ nome: arq }), 'senha-errada');
    fs.rmSync(path.join(DENTRO, arq));
  }
  eq('nenhuma recusa mexeu nos dados', ler('segredo'), 'ESTRAGADO');

  const copia = await pedir({})();
  eq('com a senha, os dados voltam', [ler('segredo'), ler('depois')], ['SALARIO-SECRETO', 'novo']);
  eq('e o que havia antes ficou guardado', /^fluxo-pre-restore-\d+\.db$/.test(copia)
    && fs.existsSync(path.join(process.env.FLUXO_DATA_DIR, 'backups', copia)), true);

  // ── outro computador: só o arquivo e a senha ───────────────────────────────
  getDb().close(); delete globalThis.__fluxoDb;
  process.env.FLUXO_DATA_DIR = pastaDe('outro-mac');
  eq('computador novo, vazio', [ler('segredo'), b.situacao()], [undefined, { ligado: false }]);
  await b.restaurar({ pasta: NUVEM, nome: hoje, senha: SENHA });
  eq('recupera tudo', ler('segredo'), 'SALARIO-SECRETO');

  // ── backup de uma versão mais nova ─────────────────────────────────────────
  getDb().exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
  await b.ativar({ pasta: NUVEM, senha: SENHA });
  const doOutro = (await b.listar(NUVEM)).find(x => x.daqui).nome;
  eq('dois computadores na mesma pasta', doOutro !== hoje && fs.existsSync(path.join(DENTRO, hoje)), true);
  await recusa('não abre dados do futuro', () => b.restaurar({ pasta: NUVEM, nome: doOutro, senha: SENHA }), 'versao-nova');

  // ── desligar ───────────────────────────────────────────────────────────────
  const antes = fs.readdirSync(DENTRO).length;
  await b.desligar();
  eq('desligado', [b.situacao(), b.precisaCopiar()], [{ ligado: false }, false]);
  eq('os arquivos continuam na pasta', fs.readdirSync(DENTRO).length, antes);
  await recusa('desligado, não copia', () => b.fazerAgora(), 'desligado');
  eq('nenhum arquivo temporário ficou', restos(), []);
} finally {
  globalThis.__fluxoDb?.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}

if (fails.length) {
  console.log(`${fails.length} falha(s) de ${pass + fails.length} verificações:\n`);
  fails.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  process.exit(1);
}
console.log(`tudo certo — ${pass} verificações`);
