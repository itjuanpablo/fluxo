'use client';

import { useRef, useState } from 'react';
import { fmtMoney } from '@/lib/format';
import { t, tn } from '@/lib/i18n';

const GUIDES = [
  ['🟣', 'Nubank', 'import.hub.nubank', 'import.hub.csvPdf'],
  ['∞', 'InfinitePay', 'import.hub.infinitePay', 'import.hub.ofxCsv'],
  ['◉', 'Mercado Pago', 'import.hub.mercadoPago', 'import.hub.pdf'],
  ['↗', 'import.hub.otherBank', 'import.hub.otherBankHelp', 'import.hub.ofxCsv'],
];

export default function CentralImportacao({ onClose, onImport }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function select(next) {
    const chosen = next?.[0];
    if (!chosen) return;
    setFile(chosen); setPreview(null); setError(''); setLoading(true);
    try {
      const form = new FormData(); form.append('file', chosen);
      const res = await fetch('/api/import/preview', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPreview(data);
    } catch (e) { setError(e.message || t('import.hub.previewFailed')); }
    finally { setLoading(false); }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={t('import.hub.aria')}>
      <div className="modal import-hub">
        <div className="modal-head"><div><span className="import-eyebrow">{t('import.hub.eyebrow')}</span><h3>{t('import.hub.title')}</h3><p>{t('import.hub.help')}</p></div><button className="modal-close" aria-label={t('common.close')} onClick={onClose}>×</button></div>
        <div className="modal-body import-hub-body">
          <div className="import-guides">
            {GUIDES.map(([icon, name, help, format]) => <div className="import-guide" key={name}><span className="import-bank-icon">{icon}</span><div><strong>{name.startsWith('import.') ? t(name) : name}</strong><span>{t(help)}</span><small>{t(format)}</small></div></div>)}
          </div>
          <button className="import-picker" onClick={() => inputRef.current?.click()} disabled={loading}>
            <span>⇪</span>{loading ? t('import.hub.reading') : file ? t('import.hub.changeFile', { file: file.name }) : t('import.hub.chooseFile')}
          </button>
          <input ref={inputRef} type="file" accept=".pdf,.ofx,.csv,.txt" hidden onChange={e => { select(e.target.files); e.target.value = ''; }} />
          <p className="import-privacy">{t('import.hub.privacy')}</p>
          {error && <p className="import-error">⚠️ {error}</p>}
          {preview && <div className="import-preview">
            <strong>{preview.bank || t('import.hub.recognized')}</strong>
            <p>{t('import.hub.found', { tx: tn(preview.transactions, 'import.tx') })}{preview.knownDuplicates ? ` · ${t('import.hub.duplicates', { tx: tn(preview.knownDuplicates, 'import.tx') })}` : ''}.</p>
            {preview.confidence && <small>{t('import.hub.confidence', { value: preview.confidence })}.</small>}
            <div className="import-sample">{preview.sample.map((tx, i) => <div key={i}><span>{tx.date} · {tx.description}</span><b className="valor">{fmtMoney(Math.round(tx.amount * 100))}</b></div>)}</div>
            {preview.warnings.map((warning, i) => <p className="import-warning" key={i}>⚠️ {warning}</p>)}
            <div className="btn-row end"><button className="hbtn" onClick={onClose}>{t('common.cancel')}</button><button className="attention-btn primary" onClick={() => { onImport([file]); onClose(); }}>{t('import.hub.import', { tx: tn(preview.transactions, 'import.tx') })}</button></div>
          </div>}
        </div>
      </div>
    </div>
  );
}
