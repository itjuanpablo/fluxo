'use client';

// Menu fixo à esquerda, no computador. No celular quem navega é a BottomNav.
//
// Substitui a fileira de ícones sem nome que ficava no topo do painel: eram onze
// símbolos, e só dava para saber o que cada um fazia passando o mouse.

import { useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Icone from './Icone';
import { BotaoValores, BotaoAjustes } from './Ajustes';
import { MENU } from '@/lib/navegacao';
import { t } from '@/lib/i18n';

export default function MenuLateral() {
  const path = usePathname();
  const tab = useSearchParams().get('tab') || 'lancamentos';
  // PinGate só desenha no navegador, então ler o <html> aqui não causa diferença
  // de hidratação. Quem aplica a classe antes da tela é o script do layout.
  const [recolhido, setRecolhido] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('menu-min'));

  const alternar = () => {
    const min = document.documentElement.classList.toggle('menu-min');
    setRecolhido(min);
    try { localStorage.setItem('fluxo-menu', min ? 'min' : ''); } catch {}
  };

  const ir = (e, href) => {
    // Dentro de Gerenciar só a aba muda: trocar sem recarregar a página.
    if (path !== '/gerenciar' || !href.startsWith('/gerenciar')) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.history.pushState(null, '', href);
    window.scrollTo(0, 0);
  };

  const ativo = (href) => {
    const [p, q] = href.split('?tab=');
    return p === path && (!q || q === tab);
  };

  const rotuloRecolher = recolhido ? t('nav.expand') : t('nav.collapse');

  return (
    <aside className="menu no-print">
      <div className="menu-topo">
        <a className="menu-marca" href="/" title={t('nav.dashboard')}>
          <img src="/icon.svg" alt="" width={30} height={30} />
          <span className="menu-texto">{t('app.name')}</span>
        </a>
        <button className="menu-recolher" onClick={alternar} title={rotuloRecolher}
          aria-label={rotuloRecolher} aria-expanded={!recolhido} aria-controls="menu-itens">
          <Icone nome="recolher" />
        </button>
      </div>

      <nav id="menu-itens" className="menu-itens" aria-label={t('nav.main')}>
        {MENU.map(({ titulo, itens }) => (
          <div className="menu-grupo" key={titulo ?? 'principal'}>
            {titulo && <div className="menu-titulo menu-texto">{t(titulo)}</div>}
            {itens.map(([href, icone, texto]) => (
              <a key={href} href={href} className={`menu-item ${ativo(href) ? 'active' : ''}`}
                aria-current={ativo(href) ? 'page' : undefined} aria-label={t(texto)}
                title={recolhido ? t(texto) : undefined} onClick={e => ir(e, href)}>
                <Icone nome={icone} />
                <span className="menu-texto">{t(texto)}</span>
              </a>
            ))}
          </div>
        ))}
      </nav>

      <div className="menu-pe">
        <BotaoValores className="menu-item" />
        <BotaoAjustes className="menu-item" />
      </div>
    </aside>
  );
}
