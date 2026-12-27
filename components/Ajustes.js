'use client';

// Tudo que é preferência, com nome: antes eram cinco ícones soltos no topo.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import Icone from './Icone';
import Conversor from './Conversor';
import SeletorIdioma from './SeletorIdioma';
import { configurePin } from './PinGate';
import { t } from '@/lib/i18n';

const ligado = (classe) => typeof document !== 'undefined' && document.documentElement.classList.contains(classe);

// Quem guarda a escolha é a classe no <html> mais o localStorage; app/layout.js
// reaplica as duas antes da tela aparecer. `gravar` existe porque o tema guarda
// 'dark'/'light', e não '1'/'0', e o script de lá lê esse formato.
function useClasse(classe, chave, gravar) {
  const [on, setOn] = useState(() => ligado(classe));
  return [on, () => {
    const novo = document.documentElement.classList.toggle(classe);
    setOn(novo);
    try { localStorage.setItem(chave, gravar(novo)); } catch {}
  }];
}

/** Esconder os valores fica a um clique: é para quando alguém chega perto da tela. */
export function BotaoValores({ className }) {
  const [oculto, alternar] = useClasse('privacy', 'fluxo-privacy', v => v ? '1' : '0');
  const rotulo = oculto ? t('common.showValues') : t('common.hideValues');
  return (
    <button className={className} onClick={alternar} title={rotulo} aria-label={rotulo} aria-pressed={oculto}>
      <Icone nome="olho" /><span className="menu-texto">{rotulo}</span>
    </button>
  );
}

export function BotaoAjustes({ className }) {
  const [aberto, setAberto] = useState(null); // 'lista' | 'idioma' | 'moedas'
  const fechar = () => setAberto(null);
  return (
    <>
      <button className={className} onClick={() => setAberto('lista')}
        title={t('nav.settings')} aria-label={t('nav.settings')} aria-haspopup="dialog">
        <Icone nome="ajustes" /><span className="menu-texto">{t('nav.settings')}</span>
      </button>
      {/* No <body>: dentro do menu, que é `sticky`, a janela ficaria atrás da tela. */}
      {aberto && createPortal(
        aberto === 'lista' ? <Lista onClose={fechar} abrir={setAberto} />
          : aberto === 'idioma' ? <SeletorIdioma onClose={fechar} />
          : <Conversor onClose={fechar} />, document.body)}
    </>
  );
}

function Lista({ onClose, abrir }) {
  const [escuro, trocarTema] = useClasse('dark', 'fluxo-theme', v => v ? 'dark' : 'light');
  const [temPin, setTemPin] = useState(() => { try { return !!localStorage.getItem('fluxo-pin'); } catch { return false; } });

  const linhas = [
    ['lua', t('settings.dark'), t('settings.darkHelp'), trocarTema, escuro],
    ['idioma', t('settings.title'), t('settings.titleHelp'), () => abrir('idioma')],
    ['trocar', t('fx.title'), t('fx.help'), () => abrir('moedas')],
    ['cadeado', temPin ? t('pin.change') : t('pin.create'), t('pin.help'), async () => {
      const msg = await configurePin();
      if (msg) alert(msg);
      setTemPin(!!localStorage.getItem('fluxo-pin'));
    }],
    temPin && ['cadeado', t('pin.lockNow'), t('pin.lockNowHelp'), () => {
      sessionStorage.removeItem('fluxo-unlocked');
      window.location.reload();
    }],
  ].filter(Boolean);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={t('nav.settings')} style={{ maxWidth: 440 }}>
        <div className="modal-head">
          <h3>{t('nav.settings')}</h3>
          <button className="modal-close" autoFocus onClick={onClose} aria-label={t('common.close')}>✕</button>
        </div>
        <div className="modal-body ajustes">
          {linhas.map(([icone, titulo, ajuda, acao, chave]) => (
            <button key={titulo} className="ajuste" onClick={acao}
              role={chave === undefined ? undefined : 'switch'} aria-checked={chave}>
              <Icone nome={icone} />
              <span className="ajuste-texto"><b>{titulo}</b><small>{ajuda}</small></span>
              {chave === undefined
                ? <Icone nome="direita" tamanho={16} />
                : <span className="interruptor" aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
