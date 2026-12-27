// O topo das telas: o nome do lugar e, à direita, só o que é daquela tela.
//
// `so-celular`: em Gerenciar o menu lateral já diz onde a pessoa está e cada
// seção tem o próprio título; repetir um terceiro seria ruído.

import { BotaoValores, BotaoAjustes } from './Ajustes';

export default function Cabecalho({ titulo, children, soCelular = false }) {
  return (
    <header className={`topo no-print ${soCelular ? 'topo-celular' : ''}`}>
      <h1>{titulo}</h1>
      <div className="topo-acoes">
        {children}
        {/* No computador estes dois moram no pé do menu lateral. */}
        <span className="topo-ajustes">
          <BotaoValores className="topo-botao" />
          <BotaoAjustes className="topo-botao" />
        </span>
      </div>
    </header>
  );
}
