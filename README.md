<!-- A tradução é o README.es.md: ao mudar um, mude o outro. -->

[![Português](https://img.shields.io/badge/Portugu%C3%AAs-6d4aff?style=for-the-badge)](README.md) [![Español](https://img.shields.io/badge/Espa%C3%B1ol-6e7681?style=for-the-badge)](README.es.md)

# Fluxo — Finanças Pessoais

Saiba para onde vai o seu dinheiro sem entregar seus dados a ninguém. O Fluxo é um
aplicativo para Mac que lê os extratos e faturas do seu banco, organiza tudo por
categoria e mostra como está o seu mês. Sem cadastro e sem senha do banco: tudo fica
no seu computador.

[![Baixar para Mac](https://img.shields.io/badge/Baixar_para_Mac-6d4aff?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/itjuanpablo/fluxo/releases/latest)

![Painel do Fluxo com dados fictícios](.github/imagens/painel-pt.png)

## Instalar

Você precisa de um Mac com chip Apple (M1 ou mais novo) e macOS 13.5 ou superior.

1. Abra a [versão mais nova](https://github.com/itjuanpablo/fluxo/releases/latest) e
   baixe o arquivo que termina em `.dmg`, no fim da página.
2. Abra o arquivo e arraste o **Fluxo** para a pasta **Aplicativos**.
3. Abra o Fluxo com dois cliques.

**Na primeira vez, o macOS bloqueia a abertura**, porque o aplicativo ainda não tem a
assinatura da Apple. Para liberar, tente abrir uma vez e depois vá em **Ajustes do
Sistema › Privacidade e Segurança › Abrir Mesmo Assim**. Baixe o Fluxo somente por esta
página.

O Fluxo abre no seu navegador, e o símbolo dele, um **F** feito de três barras, fica na
barra de menus, no alto da tela. É por ali que você abre de novo, procura atualizações ou
encerra.

## Primeiros passos

1. **Baixe o extrato no site ou aplicativo do seu banco.** Prefira OFX ou CSV, que
   funcionam com qualquer banco.
2. **Arraste o arquivo para o Fluxo.** Ele reconhece o banco, separa por categoria e
   ignora o que você já importou.
3. **Corrija o que ficou em "A revisar".** O Fluxo aprende e acerta sozinho nas próximas
   vezes.

Gastou em dinheiro? Use **− Despesa** e **+ Receita** para lançar à mão.

## O que ele faz

- **Mostra o seu mês:** entradas, saídas, saldo, projeção de gastos e os gastos por
  categoria.
- **Responde perguntas:** em **Pergunte ao Fluxo**, escreva "Quanto gastei com mercado em
  junho?". A conta é feita no seu computador.
- **Avisa o que importa:** gasto acima do normal, assinatura que ficou mais cara, meta em
  risco e fatura perto de fechar.
- **Acompanha cartões e contas:** fatura aberta, limite disponível, parcelas já
  contratadas e contas a pagar.
- **Ajuda a planejar:** metas por categoria, evolução mês a mês e relatório para salvar em
  PDF.
- **Não conta duas vezes:** pagamento de fatura e transferência entre suas contas ficam
  fora dos totais.
- **Deixa voltar atrás:** dá para desfazer uma importação inteira e recuperar o que foi
  excluído.

### Bancos

**OFX e CSV funcionam com qualquer banco.** O Fluxo já conhece o formato de vários, como
Nubank, Itaú, Bradesco, Banco do Brasil, Inter e C6, no Brasil, e Mercado Pago, Galicia,
Santander, BBVA, Brubank, Ualá e Naranja X, na Argentina.

**PDF funciona só com os modelos já reconhecidos:** extrato do Nubank, Conta Global do
Inter, extrato e fatura do Mercado Pago e alguns extratos e faturas da Argentina.

## Seus dados e o backup

Seus dados ficam só no seu Mac, e o Fluxo não tem servidor. Ele usa a internet apenas para
buscar a cotação de moedas e ver se há versão nova, sem enviar nada seu.

Por isso, **ative o backup**: se o Mac quebrar ou for roubado, é ele que salva suas
finanças.

1. Vá em **Gerenciar › Backups** e clique em **Ativar**.
2. Escolha a pasta da sua nuvem (iCloud Drive, OneDrive, Google Drive) ou um pendrive.
3. Crie uma senha e guarde-a fora do computador. **Sem ela, ninguém consegue abrir o
   backup, nem nós.**

Enquanto estiver aberto, o Fluxo copia sozinho até uma hora depois de cada mudança e guarda
um arquivo por dia, dos últimos 30. O arquivo já sai do Mac criptografado.

Trocou de Mac? Instale o Fluxo nele, vá em **Gerenciar › Backups › Restaurar**, escolha a
mesma pasta e digite a senha.

## Atualizar

Uma vez por dia, o Fluxo verifica se há versão nova e oferece a troca em um clique. Para
ver na hora, clique no símbolo do Fluxo, no alto da tela, e em **Procurar atualização…**.
Seus dados continuam no lugar, e ele guarda uma cópia antes.

As novidades de cada versão estão na [página de versões](https://github.com/itjuanpablo/fluxo/releases).

## Perguntas frequentes

**O Fluxo acessa a minha conta no banco?** Não. Ele só lê os arquivos que você importa e
nunca pede a senha do banco.

**Posso mudar o idioma e a moeda?** Sim, em **Ajustes**, no pé do menu: português ou
espanhol, e a moeda separada do idioma. Trocar a moeda muda só o símbolo, sem converter os valores.

**Dá para proteger com senha?** Sim, com um PIN, em **Ajustes**. Ele bloqueia
a tela do Fluxo, mas não criptografa os dados no Mac.

**Como faço para ele abrir junto com o Mac?** Em **Ajustes do Sistema › Geral › Itens de
Início**, adicione o Fluxo.

**Funciona em Mac com Intel, Windows ou Linux?** O aplicativo pronto, ainda não.

**Como desinstalo?** Encerre o Fluxo e arraste-o para o Lixo. Seus dados continuam no Mac:
para vê-los ou apagá-los, use antes **Fluxo › Mostrar meus dados no Finder**.

## Para quem programa

O Fluxo é código aberto. Como rodar a partir do código, testar, montar o aplicativo e
publicar uma versão: [guia de desenvolvimento](DESENVOLVIMENTO.md).

## Licença

[MIT](./LICENSE)
