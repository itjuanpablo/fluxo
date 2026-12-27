'use client';

// Backup fora do computador, em Gerenciar › Backups. O motor é lib/backup-externo.js.

import { useEffect, useState } from 'react';
import { t } from '@/lib/i18n';

const URL_API = '/api/backups/externo';
const pedir = (corpo) => fetch(URL_API, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
}).then(r => r.json());

const quando = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
const dia = (d) => new Date(`${d}T12:00`).toLocaleDateString();
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

/** Pasta: uma das encontradas ou um caminho digitado. */
function EscolherPasta({ rotulo, lugares, valor, onChange }) {
  const [outra, setOutra] = useState(false);
  return <>
    <label className="field"><span>{rotulo}</span>
      <select className="control" value={outra ? '*' : valor} onChange={e => {
        setOutra(e.target.value === '*');
        onChange(e.target.value === '*' ? '' : e.target.value);
      }}>
        <option value="">{t('externo.choose')}</option>
        {lugares.map(l => <option key={l.caminho} value={l.caminho}>{l.nome}</option>)}
        <option value="*">{t('externo.otherFolder')}</option>
      </select>
    </label>
    {outra && <label className="field"><span>{t('externo.path')}</span>
      <input className="control" value={valor} placeholder="/Volumes/Pendrive" spellCheck={false}
        onChange={e => onChange(e.target.value)} /></label>}
  </>;
}

export default function BackupExterno({ toast }) {
  const [estado, setEstado] = useState(null);
  const [painel, setPainel] = useState(null); // 'ativar' | 'restaurar' | null
  const [ocupado, setOcupado] = useState(false);
  const [pasta, setPasta] = useState('');
  const [senha, setSenha] = useState('');
  const [repetida, setRepetida] = useState('');
  const [anotei, setAnotei] = useState(false);
  const [achados, setAchados] = useState(null);
  const [escolhido, setEscolhido] = useState('');

  useEffect(() => { fetch(URL_API).then(r => r.json()).then(setEstado).catch(() => {}); }, []);
  if (!estado) return null;

  const abrir = (qual) => {
    setPainel(p => (p === qual ? null : qual));
    setPasta(''); setSenha(''); setRepetida(''); setAnotei(false); setAchados(null); setEscolhido('');
  };

  // Um pedido por vez; o erro sempre aparece, e a tela fica com o estado novo.
  const agir = async (corpo, aoDarCerto) => {
    setOcupado(true);
    try {
      const d = await pedir(corpo);
      if ('ligado' in d) setEstado(e => ({ ...e, ultimo: null, erro: null, ...d }));
      if (d.codigo === 'neste-computador') {
        if (confirm(d.error)) await agir({ ...corpo, mesmoAssim: true }, aoDarCerto);
        return;
      }
      if (d.error) return toast(d.error, '⚠️', null, true);
      await aoDarCerto?.(d);
    } catch { toast(t('externo.err.generic'), '⚠️', null, true); }
    finally { setOcupado(false); }
  };

  const ativar = () => {
    if (senha !== repetida) return toast(t('externo.mismatch'), '⚠️', null, true);
    agir({ acao: 'ativar', pasta, senha }, () => { abrir(null); toast(t('externo.activated'), '🔒'); });
  };
  const procurar = () => agir({ acao: 'listar', pasta }, d => {
    setAchados(d.backups); setEscolhido(d.backups[0]?.nome ?? '');
  });
  const restaurar = () => {
    const b = achados.find(x => x.nome === escolhido);
    if (!confirm(t('externo.restoreConfirm', { date: dia(b.dia) }))) return;
    agir({ acao: 'restaurar', pasta, nome: escolhido, senha }, () => window.location.assign('/'));
  };

  const { ligado, ultimo, erro, soAqui, lugares, senhaMinima } = estado;
  return <div className="panel" style={{ marginBottom: 16 }}>
    <div className="panel-head" style={{ paddingBottom: 12 }}><div>
      <h2>{t('externo.title')}</h2>
      <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{t('externo.help')}</p>
    </div></div>
    <div className="panel-body">
      {ligado && <div className={`reconcile-status ${erro || soAqui ? 'warn' : 'ok'}`} style={{ marginTop: 0, marginBottom: 12 }}>
        <span>{erro || soAqui ? '!' : '✓'}</span>
        <div style={{ minWidth: 0 }}>
          <b>{erro ? t('externo.failing', { date: quando(erro.desde) }) : t(soAqui ? 'externo.localOn' : 'externo.on')}</b>
          {erro && <small>{erro.frase}</small>}
          {soAqui && !erro && <small>{t('externo.localHint')}</small>}
          <small>{t('externo.last', { date: quando(ultimo.em), size: kb(ultimo.bytes) })}</small>
          <small style={{ overflowWrap: 'anywhere' }}>{estado.pasta}</small>
        </div>
      </div>}

      <div className="btn-row">
        {ligado && <button className="hbtn" disabled={ocupado}
          onClick={() => agir({ acao: 'agora' }, () => toast(t('externo.done'), '🔒'))}>{t('externo.now')}</button>}
        <button className="hbtn" disabled={ocupado} aria-expanded={painel === 'ativar'}
          onClick={() => abrir('ativar')}>{ligado ? t('externo.change') : t('externo.activate')}</button>
        <button className="hbtn" disabled={ocupado} aria-expanded={painel === 'restaurar'}
          onClick={() => abrir('restaurar')}>{t('externo.restore')}</button>
        {ligado && <button className="danger-btn" disabled={ocupado} onClick={() => {
          if (confirm(t('externo.offConfirm'))) agir({ acao: 'desligar' }, () => toast(t('externo.off')));
        }}>{t('externo.turnOff')}</button>}
      </div>

      {painel === 'ativar' && <form className="cat-editor externo-form" onSubmit={e => { e.preventDefault(); ativar(); }}>
        <EscolherPasta rotulo={t('externo.where')} lugares={lugares} valor={pasta} onChange={setPasta} />
        <label className="field"><span>{t('externo.password', { n: senhaMinima })}</span>
          <input className="control" type="password" autoComplete="new-password" minLength={senhaMinima} required
            value={senha} onChange={e => setSenha(e.target.value)} /></label>
        <label className="field"><span>{t('externo.repeat')}</span>
          <input className="control" type="password" autoComplete="new-password" required
            value={repetida} onChange={e => setRepetida(e.target.value)} /></label>
        <label className="src-check" style={{ alignItems: 'flex-start' }}>
          <input type="checkbox" checked={anotei} onChange={e => setAnotei(e.target.checked)} />
          <span>{t('externo.wroteDown')}</span></label>
        <div className="btn-row end">
          <button type="button" className="hbtn" onClick={() => abrir(null)}>{t('common.cancel')}</button>
          <button className="state-btn primary" disabled={ocupado || !pasta || !anotei}>
            {ocupado ? t('externo.working') : t('externo.activate')}</button>
        </div>
      </form>}

      {painel === 'restaurar' && <form className="cat-editor externo-form"
        onSubmit={e => { e.preventDefault(); achados?.length ? restaurar() : procurar(); }}>
        <EscolherPasta rotulo={t('externo.whereIs')} lugares={lugares} valor={pasta} onChange={v => { setPasta(v); setAchados(null); }} />
        {achados?.length === 0 && <p style={{ fontSize: 13, color: 'var(--muted)' }}>{t('externo.none')}</p>}
        {achados?.length > 0 && <>
          <label className="field"><span>{t('externo.which')}</span>
            <select className="control" value={escolhido} onChange={e => setEscolhido(e.target.value)}>
              {achados.map(b => <option key={b.nome} value={b.nome}>
                {dia(b.dia)} · {b.daqui ? t('externo.thisMac') : t('externo.otherMac', { id: b.maquina })} · {kb(b.bytes)}
              </option>)}
            </select></label>
          <label className="field"><span>{t('externo.backupPassword')}</span>
            <input className="control" type="password" autoComplete="off" required
              value={senha} onChange={e => setSenha(e.target.value)} /></label>
        </>}
        <div className="btn-row end">
          <button type="button" className="hbtn" onClick={() => abrir(null)}>{t('common.cancel')}</button>
          <button className="state-btn primary" disabled={ocupado || !pasta}>
            {ocupado ? t('externo.working') : achados?.length ? t('common.restore') : t('externo.search')}</button>
        </div>
      </form>}
    </div>
  </div>;
}

/** Tarja em todas as telas: ninguém visita Gerenciar para descobrir que parou. */
export function BackupExternoAviso() {
  const [desde, setDesde] = useState(null);
  useEffect(() => {
    fetch(URL_API).then(r => r.json()).then(d => {
      // Um dia de tolerância: pendrive fora ou nuvem reiniciando não é alarme.
      if (d.erro && Date.now() - Date.parse(d.erro.desde) > 24 * 60 * 60 * 1000) setDesde(d.erro.desde);
    }).catch(() => {});
  }, []);
  if (!desde) return null;
  return <div className="offline-bar" role="status">
    <span aria-hidden="true">💾</span>
    <span>{t('externo.failing', { date: quando(desde) })}</span>
    <a className="offline-retry" href="/gerenciar?tab=backups">{t('externo.see')}</a>
  </div>;
}
