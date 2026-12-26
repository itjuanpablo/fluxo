'use client';

import { t, tn } from '@/lib/i18n';
import { fmtMoney, fmtMoneyIn, fmtDate, fmtMonthLong } from '@/lib/format';

function nomePeriodo({ de, ate }) {
  if (!de) return t('askFluxo.allTime');
  if (de === ate) return fmtDate(de);
  const ym = de.slice(0, 7);
  const ultimo = new Date(+de.slice(0, 4), +de.slice(5, 7), 0).getDate();
  if (ate === `${ym}-${ultimo}` && de.endsWith('-01')) return fmtMonthLong(ym);
  return t('askFluxo.range', { from: fmtDate(de), to: fmtDate(ate) });
}

// Mostra sempre COMO a pergunta foi entendida: é o que permite notar que o
// número responde a outra coisa.
export default function RespostaFluxo({ r, label }) {
  const alvo = !r.alvo ? null : r.alvo.tipo === 'categoria' ? label(r.alvo.chave) : `“${r.alvo.termo}”`;
  const titulo = {
    total: r.lado === 'entrada' ? t('askFluxo.kind.in') : t('askFluxo.kind.out'),
    media: r.lado === 'entrada' ? t('askFluxo.kind.avgIn') : t('askFluxo.kind.avgOut'),
    vezes: t('askFluxo.kind.count'),
    maiores: t('askFluxo.kind.largest'),
    categorias: t('askFluxo.kind.categories'),
    resultado: t('askFluxo.kind.result'),
  }[r.metrica];

  return (
    <div role="status" className="answer">
      <div className="sub">{[titulo, alvo, nomePeriodo(r.periodo)].filter(Boolean).join(' · ')}</div>
      <div className="answer-total">
        {r.metrica === 'vezes' ? tn(r.n, 'askFluxo.times') : fmtMoney(r.cents)}
      </div>
      <div className={r.metrica === 'resultado' || r.metrica === 'vezes' ? 'sub answer-money' : 'sub'}>
        {r.metrica === 'resultado'
          ? t('askFluxo.resultDetail', { in: fmtMoney(r.entradas), out: fmtMoney(r.saidas) })
          : r.n === 0 ? t('askFluxo.none')
          : r.metrica === 'media' ? tn(r.meses.length, 'askFluxo.avgDetail')
          : r.metrica === 'vezes' ? t('askFluxo.countDetail', { v: fmtMoney(r.cents) })
          : tn(r.n, 'import.tx')}
      </div>
      {r.metrica !== 'resultado' && r.itens.map((i, k) => (
        <div className="list-row" key={k}>
          <div className="grow">
            <div style={{ fontWeight: 500 }}>{i.categoria ? label(i.categoria) : i.nome}</div>
            <div className="sub">{i.data ? fmtDate(i.data) : tn(i.n, 'import.tx')}</div>
          </div>
          <div className="answer-money" style={{ fontWeight: 600 }}>{fmtMoney(i.cents)}</div>
        </div>
      ))}
      {r.metrica === 'media' && r.itens.length > 0 && <p className="sub">{t('askFluxo.avgItems')}</p>}
      {r.outrasMoedas.map(o => (
        <p className="sub answer-money" key={o.moeda}>{t('askFluxo.otherCurrency', { v: fmtMoneyIn(o.cents, o.moeda) })}</p>
      ))}
      {r.transferencias > 0 && <p className="sub">{tn(r.transferencias, 'askFluxo.transfersOut')}</p>}
      {r.cobertura && (
        <p className="sub">{t('askFluxo.coverage', { from: fmtDate(r.cobertura.de), to: fmtDate(r.cobertura.ate) })}</p>
      )}
    </div>
  );
}
