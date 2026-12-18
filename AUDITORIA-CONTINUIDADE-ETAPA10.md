# Auditoria de continuidade da Etapa 10

## Origem e repositórios

- Fonte mais completa: `prototipos/DeltaflixTeste`, 92 arquivos no total. A pasta aninhada `DeltaflixTeste/` e `.buildResult/` contêm cópias antigas/geradas e foram excluídas da cópia.
- Destino: clone local `DELTAFLIX`, originalmente vazio e sem commits. `origin` aponta para `https://github.com/Adalton01/DELTAFLIX.git`.
- O Git detectado ao executar comandos na árvore original sobe até `C:\Users\Dalton\Desktop` e tem `origin` `Adalton01/qa-lab`. Não foi alterado; essa raiz também contém projetos e mudanças não relacionadas.
- A verificação remota não foi concluída: a CLI GitHub local tem token inválido e a rede recusou conexões GitHub. A privacidade do repositório remoto não está confirmada.
- O commit inicial local `8b64aaa` contém 86 arquivos após apresentação da lista e auditoria. O clone está limpo. Nenhum push foi feito.

## Segurança e preservação

- O projeto original não foi movido nem apagado.
- `.gitignore` cobre certificados e chaves privadas, arquivos de ambiente, possíveis nomes de credenciais/tokens, playlists e XMLTV, caches, saídas `.wgt`, temporários e estado local do editor.
- A busca da lista/credenciais IPTV continua sem resultado. O histórico de 2.163 canais e 40 categorias não foi importado nem tratado como recuperado.
- As credenciais seguem somente no KeyManager em runtime; o catálogo persistido não guarda URLs de stream ou senha. O cache histórico continua sendo um catálogo global, com favoritos/histórico por perfil.
- O código seleciona a configuração mais recente no KeyManager sem criar interface de alternância. Não houve inspeção de KeyManager real, nem da TV.

## Legendas acrescentadas no clone

- O player lista faixas `TEXT` reportadas pelo AVPlay e só escolhe uma quando o usuário aciona **Ativar legenda** ou seleciona a faixa. A chamada usa `getTotalTrackInfo()` e `setSelectTrack()`.
- Há campo para URL HTTPS de legenda externa informada pelo usuário. O app baixa manualmente para `wgt-private-tmp` via Download API e passa o caminho local ao AVPlay. O privilégio de download foi adicionado.
- A URL e o atraso de sincronização ficam nas preferências do perfil ativo. O atraso só é aplicado após a ativação manual.
- A documentação Samsung descreve legendas internas/externas, faixas selecionadas pelo usuário, download externo para caminho local e sincronização. Formatos listados: SAMI UTF-8, SMPTE-TT e DFXP apenas para Smooth Streaming: https://developer.samsung.com/smarttv/develop/guides/multimedia/subtitles.html
- Não foi implementada busca em serviços de terceiros. Não há provedor autorizado definido. Também não foram adicionados controles de fonte/cor/fundo: os métodos AVPlay consultados não documentam esses controles de estilo. A API não documenta como desligar uma faixa interna já selecionada; o app informa essa limitação em vez de afirmar que conseguiu desativá-la.
- A lista de gêneros/lançamentos, VOD de filmes e séries, detalhes/cartazes, busca de legendas, auditoria visual em TV e expansão até 200 avatares permanecem pendentes conforme relatório da Etapa 10.

## Validação e pendências

- Os testes Node são simulados e não provam funcionamento de AVPlay, Download API, KeyManager, armazenamento após reinício ou perfil real.
- A UN55NU7100 não está conectada via SDB; não há capturas reais. Não se declara concluída a auditoria visual nem a compatibilidade física.
- A API de legendas do AVPlay e Download API está documentada pela Samsung para TVs, mas o suporte exato de formato/stream e a navegação do controle devem ser testados na UN55NU7100 com arquivo e canal autorizados.
- Busca de metadados/legendas externas, estilo de legenda, atualização assinada e publicação continuam fora do resultado desta cópia.
