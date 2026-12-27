'use client';

import { usePathname } from 'next/navigation';
import Icone from './Icone';
import { BARRA_CELULAR } from '@/lib/navegacao';
import { t } from '@/lib/i18n';

// Navegação inferior fixa — só aparece no celular (CSS).
export default function BottomNav() {
  const path = usePathname();
  return (
    <nav className="bottom-nav no-print" aria-label={t('nav.main')}>
      {BARRA_CELULAR.map(([href, icone, texto]) => (
        <a key={href} href={href} className={path === href ? 'active' : ''}
          aria-current={path === href ? 'page' : undefined}>
          <span className="bn-ico"><Icone nome={icone} tamanho={22} /></span>
          {t(texto)}
        </a>
      ))}
    </nav>
  );
}
