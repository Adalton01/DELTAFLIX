# Evidências do preview local

Capturas feitas no Chrome Headless em 1920×1080 com o clone `DELTAFLIX`, usando catálogo de demonstração. São imagens do navegador local, não da Samsung UN55NU7100.

## Correção de largura fixa e medição após estabilização (18/12/2026)

Correção aplicada nesta continuação (sem reverter trabalhos anteriores):

- A margem esquerda condicional (`has-more-left`) deixava de alterar a largura da fileira: `.poster-row` passou a ter margem fixa de 62px em ambos os lados. `clientWidth` permanece constante (1583px) em todos os estados, nos relatórios `preview-rolagem-relatorio.json`.
- `main.js` agora mede o foco descontando a área das setas (`AREA_SETA = 60`) via `retanguloUtilFileira`, remedia após a estabilização do layout com `aposEstabilizarLayout` (dois `setTimeout` encadeados, ES5 compatível com Tizen 4.0) e mantém o zoom fixo.

### Evidências por fileira (`preview-rolagem-*-{inicio,avanco,fim,retorno}-1920x1080.png`)

Para **Em alta**, **Filmes populares** e **Adicionados recentemente**:

- `inicio`: fileira no início, seta direita visível, primeiro cartão totalmente visível.
- `avanco`: após a seta direita, cards deslocam de verdade (`scrollLeft` 0 → 295 em Em alta; 0 → 295 em Populares; 0 → 295 em Recentes).
- `fim`: último cartão totalmente visível dentro dos limites, seta direita oculta.
- `retorno`: retorno ao primeiro cartão com foco restaurado e largura inalterada.

`preview-rolagem-relatorio.json` registra para cada fileira: `before/middle/end/returnStart`, `remoteStart/remoteEnd` e `remoteTrace` (cada passada de medição com `rowLeft/rowRight/cardLeft/cardRight/delta/wrapper`), mais `detailOpen` e `returned` (abertura de detalhes e retorno preservando scroll e foco). Todas as passadas mostram `clientWidth` constante em 1583px e `rowLeft/rowRight` constantes.

### Verificações do relatório

- Fileiras irmãs não se moveram (`otherRowsUnmoved: true`).
- Navegação com teclas (simulando controle remoto) alcançou o último card com `lastFocused: true` e `lastFullyVisible: true`.
- Abertura de detalhes via Enter abriu a tela; **Voltar** (Escape) restaurou scroll e foco (`scrollPreservedAfterDetails: true`, `focusRestored: true`).
- A fileira **Ação e aventura** tem 7 cartões, todos dentro da largura disponível; as setas permanecem ocultas (não há rolagem necessária).
- Em todos os acionamentos, a margem esquerda é fixa e a seta esquerda não cobre o primeiro cartão.

## Histórico

- `preview-fileira-acao-1920x1080.png`: fileira **Ação e aventura** com 7 cartões; todos cabem na largura disponível, então as setas ficam ocultas.
- `preview-fileira-longa-avanco-1920x1080.png`: fileira de 10 cartões após o primeiro acionamento da seta direita; ainda há conteúdo além da área visível.
- `preview-fileira-longa-final-1920x1080.png`: fileira após avançar até o fim; o último cartão fica totalmente visível e a seta direita some. A seta esquerda retorna ao início.

O teste do controle remoto foi simulado com eventos de teclado no navegador; não valida o hardware físico.
