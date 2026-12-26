'use client';

import { useState } from 'react';
import { t, catLabel } from '@/lib/i18n';
import { categorize } from '@/lib/categorizer';
import { localIsoDate } from '@/lib/insights';
import { rascunhoDespesa } from '@/lib/rascunho-despesa';
import { interpretarPergunta, responderPergunta } from '@/lib/pergunta';
import RespostaFluxo from '@/components/RespostaFluxo';
import { CAT } from '@/lib/categories';
import { currencySymbol, parseAmountToCents } from '@/lib/format';

const askErrors = () => ({
  pergunta: t('askFluxo.error'),
  periodo: t('askFluxo.errPeriod'),
  periodos: t('askFluxo.errPeriods'),
  varios: t('askFluxo.errMany'),
  transferencias: t('askFluxo.errTransfers'),
});

// Lançamento manual rápido, estilo Organizze: despesa ou receita em 4 campos.
// `label` resolve chave de categoria → nome exibido (a página passa o resolvedor
// montado com a lista da API; sem ele, cai no dicionário das canônicas).
export default function LancamentoRapido({ tipo, rules = [], categories, emojis = {}, label = catLabel,
  transactions = [], catList = [], month = '', onClose, onDone }) {
  const [valor, setValor] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState(localIsoDate);
  const [cat, setCat] = useState(tipo === 'receita' ? CAT.INCOME : '');
  const [busy, setBusy] = useState(false);
  const [readingPhrase, setReadingPhrase] = useState(tipo === 'frase');
  const [phrase, setPhrase] = useState('');
  const [phraseError, setPhraseError] = useState(null); // motivo da recusa
  const [answer, setAnswer] = useState(null);
  const isDespesa = tipo !== 'receita';

  // Despesa primeiro: "Gastei 35,50 no mercado" registra; o resto é pergunta.
  function readPhrase(text) {
    setPhrase(text);
    setPhraseError(null);
    setAnswer(null);
    const draft = rascunhoDespesa(text);
    if (!draft) {
      const consulta = interpretarPergunta(text, { categorias: catList });
      if (consulta.erro) setPhraseError(consulta.erro);
      else setAnswer(responderPergunta(consulta, transactions, { categorias: catList, mesPadrao: month }));
      return;
    }
    const suggested = categorize(draft.desc, rules);
    setValor(draft.valor);
    setDesc(draft.desc);
    setDate(draft.date);
    setCat(Object.hasOwn(categories, suggested) ? suggested : '');
    setReadingPhrase(false);
  }

  async function save() {
    if (busy) return;
    // valor sempre em módulo: o sinal vem do tipo de lançamento
    const cents = Math.abs(parseAmountToCents(valor) ?? NaN);
    if (!isFinite(cents) || !cents) return onDone({ error: t('common.invalidAmount') });
    if (!desc.trim()) return onDone({ error: t('quick.err.desc') });
    if (!cat) return onDone({ error: t('quick.err.cat') });
    setBusy(true);
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date, description: desc.trim(), category: cat,
        amount_cents: isDespesa ? -cents : cents,
      }),
    });
    const d = await res.json();
    setBusy(false);
    onDone(d.error
      ? { error: d.error }
      : { msg: isDespesa ? t('quick.done.expense') : t('quick.done.income') });
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="quick-entry-title" style={{ maxWidth: 420 }}>
        <div className="modal-head">
          <h3 id="quick-entry-title" style={{ color: isDespesa ? 'var(--red)' : 'var(--green)' }}>
            {readingPhrase ? t('askFluxo.title') : isDespesa ? t('quick.title.expense') : t('quick.title.income')}
          </h3>
          <button className="modal-close" aria-label={t('common.close')} onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" style={{ padding: 20 }}>
          {readingPhrase ? (
            <form className="cat-editor" style={{ margin: 0, background: 'none', padding: 0 }} onSubmit={e => { e.preventDefault(); readPhrase(phrase); }}>
              <label htmlFor="fluxo-phrase">{t('askFluxo.help', { currency: currencySymbol() })}</label>
              <input autoFocus id="fluxo-phrase" value={phrase} maxLength={160}
                placeholder={t('askFluxo.example')}
                onChange={e => { setPhrase(e.target.value); setPhraseError(null); setAnswer(null); }} />
              {phraseError && <p role="alert" style={{ color: 'var(--red)' }}>{askErrors()[phraseError]}</p>}
              <button className="hbtn" type="submit" disabled={!phrase.trim()}>{t('askFluxo.submit')}</button>
              {!answer && (
                <div className="ask-examples">
                  {[t('askFluxo.ex1'), t('askFluxo.ex2'), t('askFluxo.ex3'), t('askFluxo.ex4')].map(ex => (
                    <button key={ex} type="button" onClick={() => readPhrase(ex)}>{ex}</button>
                  ))}
                </div>
              )}
              {answer && <RespostaFluxo r={answer} label={label} />}
            </form>
          ) : <div className="cat-editor" style={{ margin: 0, background: 'none', padding: 0 }}>
            {tipo === 'frase' && <p>{t('askFluxo.review')}</p>}
            <input autoFocus placeholder={t('common.amountPlaceholder', { symbol: currencySymbol() })} inputMode="decimal"
              style={{ fontSize: 22, fontWeight: 700, textAlign: 'center' }}
              value={valor} onChange={e => setValor(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && save()} />
            <input placeholder={isDespesa ? t('quick.descExpense') : t('quick.descIncome')}
              value={desc} onChange={e => setDesc(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && save()} />
            <div className="btn-row">
              <input type="date" style={{ flex: 1 }} value={date} onChange={e => setDate(e.target.value)} />
              <select className="control" style={{ flex: 1 }} value={cat} onChange={e => setCat(e.target.value)}>
                <option value="">{t('common.categoryPick')}</option>
                {Object.keys(categories).map(c => (
                  <option key={c} value={c}>{emojis[c] ? `${emojis[c]} ` : ''}{label(c)}</option>
                ))}
              </select>
            </div>
            <button disabled={busy} onClick={save}
              style={{ background: isDespesa ? 'var(--red)' : 'var(--green)', color: '#fff',
                border: 0, borderRadius: 10, padding: '10px 14px', fontSize: 14,
                fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              {busy ? t('common.saving') : t('quick.submit')}
            </button>
          </div>}
        </div>
      </div>
    </div>
  );
}
