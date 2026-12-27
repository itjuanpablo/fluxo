// Ícones de traço, desenhados para o Fluxo. Herdam a cor do texto.
const TRACOS = {
  painel: 'M4 4h6v8H4zM14 4h6v5h-6zM4 16h6v4H4zM14 13h6v7h-6z',
  lista: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  cartao: 'M3 6h18v12H3zM3 10h18M7 15h3',
  agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  linha: 'M4 4v16h16M8 15l4-5 3 3 5-6',
  relatorio: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  simulador: 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01',
  contas: 'M3 9l9-5 9 5zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18',
  categorias: 'M4 4h7l9 9-7 7-9-9zM8 8h.01',
  repetir: 'M5 11a7 7 0 0 1 12-4l2 2M19 5v4h-4M19 13a7 7 0 0 1-12 4l-2-2M5 19v-4h4',
  casa: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
  regras: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  importar: 'M12 4v11M8 11l4 4 4-4M4 16v4h16v-4',
  backup: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  ajustes: 'M10.2 5.2L10.5 2.6L13.5 2.6L13.8 5.2L15.5 5.9L17.6 4.3L19.7 6.4L18.1 8.5L18.8 10.2L21.4 10.5L21.4 13.5L18.8 13.8L18.1 15.5L19.7 17.6L17.6 19.7L15.5 18.1L13.8 18.8L13.5 21.4L10.5 21.4L10.2 18.8L8.5 18.1L6.4 19.7L4.3 17.6L5.9 15.5L5.2 13.8L2.6 13.5L2.6 10.5L5.2 10.2L5.9 8.5L4.3 6.4L6.4 4.3L8.5 5.9zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  olho: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  recolher: 'M4 4h16v16H4zM9 4v16M16 9l-3 3 3 3',
  esquerda: 'M15 5l-7 7 7 7',
  direita: 'M9 5l7 7-7 7',
  lua: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  idioma: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  trocar: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  cadeado: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
};

export default function Icone({ nome, tamanho = 20 }) {
  return (
    <svg className="icone" width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACOS[nome]} />
    </svg>
  );
}
