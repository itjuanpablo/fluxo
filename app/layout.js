import './globals.css';
import { Inter } from 'next/font/google';
import PinGate from '@/components/PinGate';
import BottomNav from '@/components/BottomNav';
import MenuLateral from '@/components/MenuLateral';
import OfflineAviso from '@/components/OfflineAviso';
import { BackupExternoAviso } from '@/components/BackupExterno';
import Rodape from '@/components/Rodape';
import { headers } from 'next/headers';
import { t } from '@/lib/i18n';
import { LOCALES, localeFromAcceptLanguage, currencyFromAcceptLanguage } from '@/lib/config';
import { setBrowserLocale } from '@/lib/locale-state';
import { getDb, localeSettings } from '@/lib/db';

// Fonte oficial do app, embutida no build (sem requisições externas em runtime).
const inter = Inter({ subsets: ['latin'], display: 'swap' });

// O idioma vem do banco e pode mudar a qualquer momento pelo seletor, então
// nada aqui pode ser pré-renderizado com o idioma congelado no build.
export const dynamic = 'force-dynamic';

/**
 * Lê a preferência e a publica para o código de servidor desta requisição.
 * `getDb()` já chama publishLocale ao abrir o banco; repetir aqui garante que o
 * layout — a raiz da árvore — resolva o idioma antes de qualquer página.
 *
 * Antes de ler, registra o que o navegador pediu. Só tem efeito enquanto
 * ninguém escolheu idioma na tela (ver lib/db.js → resolveServerLocale): é o
 * que faz a primeira execução abrir na língua de quem está na frente da tela
 * em vez de na língua de quem empacotou o app.
 *
 * `headers()` é lido dentro de try: em contextos estáticos ele lança, e um app
 * sem idioma detectado ainda funciona — um app que não renderiza, não.
 * O `await` é obrigatório desde o Next 15: sem ele o erro cairia neste mesmo
 * try e a detecção do idioma pararia de funcionar sem nenhum aviso.
 */
async function currentSettings() {
  try {
    const aceita = (await headers()).get('accept-language');
    setBrowserLocale(localeFromAcceptLanguage(aceita), currencyFromAcceptLanguage(aceita));
  } catch {}
  return localeSettings(getDb());
}

// generateMetadata, e não `export const metadata`: constante é avaliada uma vez
// na carga do módulo e ficaria presa no idioma daquele instante.
export async function generateMetadata() {
  await currentSettings();
  return {
    title: t('app.title'),
    description: t('app.description'),
    appleWebApp: { capable: true, title: t('app.name'), statusBarStyle: 'black-translucent' },
    // O `appleWebApp` acima gera `apple-mobile-web-app-capable`, que os
    // navegadores marcaram como obsoleto — o aviso aparece no console a cada
    // carga. O substituto padronizado é `mobile-web-app-capable`, e os dois
    // convivem: o iOS antigo ainda lê o da Apple, o resto lê o novo. Tirar o
    // antigo quebraria "Adicionar à Tela de Início" em iPhone mais velho.
    other: { 'mobile-web-app-capable': 'yes' },
  };
}

export const viewport = {
  themeColor: '#4f46e5',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // respeita o entalhe do iPhone no modo app
};

const themeInit = `
try {
  var t = localStorage.getItem('fluxo-theme');
  if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches))
    document.documentElement.classList.add('dark');
  if (localStorage.getItem('fluxo-privacy') === '1')
    document.documentElement.classList.add('privacy');
  if (localStorage.getItem('fluxo-menu') === 'min')
    document.documentElement.classList.add('menu-min');
} catch (e) {}
`;

export default async function RootLayout({ children }) {
  const { locale, currency } = await currentSettings();

  // Este <script> é o que faz a troca de idioma funcionar sem mismatch de
  // hidratação: ele roda durante o parse do HTML, ANTES do React hidratar, e é
  // de onde lib/config.js lê no navegador. Servidor e cliente passam a decidir
  // o idioma pelo mesmo valor — se o cliente adivinhasse sozinho, o React
  // reidrataria com texto diferente do que veio no HTML.
  const localeInit =
    `window.__FLUXO_LOCALE__=${JSON.stringify(locale)};` +
    `window.__FLUXO_CURRENCY__=${JSON.stringify(currency)};`;

  return (
    // lang muda hifenização, leitor de tela e o Intl do navegador
    <html lang={LOCALES[locale]?.htmlLang || locale} suppressHydrationWarning>
      <body className={inter.className}>
        <script dangerouslySetInnerHTML={{ __html: localeInit + themeInit }} />
        <PinGate>
          <div className="casca">
            <MenuLateral />
            <div className="conteudo">
              <OfflineAviso />
              <BackupExternoAviso />
              {children}
              <Rodape />
            </div>
          </div>
          <BottomNav />
        </PinGate>
      </body>
    </html>
  );
}
