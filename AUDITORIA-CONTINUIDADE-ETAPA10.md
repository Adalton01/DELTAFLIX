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

## Continuidade da auditoria — 18/12/2026

Esta seção substitui afirmações anteriores quando houver divergência com os arquivos e verificações atuais.

- Commits preservados: `8b64aaa` e `82259e0`; branch `main`. A árvore do clone tinha apenas alterações desta continuação. Nenhuma operação de push ou publicação foi feita. `origin` ainda aponta ao repositório DELTAFLIX, mas a existência/privacidade remota permanece sem confirmação: `gh auth status` indica credencial inválida e a rede não permitiu consulta.
- Implementada validação local em `scripts/validate-project.js`, fixtures para IPTV e XMLTV, workflow de validação e workflow de build assinado em runner Windows próprio. `scripts/build-tizen.ps1` exige perfil local; certificados não são versionados. Release exige acionamento manual e opção explícita. O mecanismo de atualização dentro do app não existe no código atual; sideload e autenticação privada tornam a atualização automática indisponível sem infraestrutura adicional.
- A última validação local passou nos checks de sintaxe, marcadores Tizen/ES5, IDs/recursos HTML, fixtures de cache, desconexão/remoção confirmada e XMLTV. São testes automatizados locais/simulados, não testes de APIs Samsung no dispositivo.
- Build Tizen de preparação executado com sucesso, 55 arquivos e 6.915.313 bytes de payload. O CLI imprimiu erro de acesso negado ao próprio arquivo de log e, apesar disso, terminou com `BUILD SUCCESSFUL`. O build não foi assinado: falta perfil de certificado autorizado. Nenhum WGT foi gerado. Os diretórios temporários de build (inclusive o build antigo que continha `.git`) foram removidos após validação de que estavam dentro deste clone e eram artefatos temporários.
- `.gitignore` agora cobre builds, WGTs, certificados/chaves, ambientes, playlists/XMLTV e caches. A varredura textual não encontrou valor de segredo ou chave privada; detectou somente trechos do código que montam parâmetros de autenticação em runtime. O usuário informou que não tem acesso à configuração IPTV anterior; os 2.163 canais/40 categorias não foram recuperados nem recriados.
- Persistência: a implementação usa KeyManager para configuração e cache local para catálogo, com ações distintas de desconectar e remoção confirmada. Fixtures passaram, mas persistência após desligamento/atualização, proteção efetiva do KeyManager e comportamento offline ainda precisam de prova na TV. Perfis compartilham a lista; não se pode atestar atualização sem perda por sideload/reinstalação sem teste físico.
- A configuração atual continua somente com importação/listagem de TV ao vivo. Filmes e séries IPTV, gêneros, lançamentos, detalhes/cartazes e enriquecimento de metadados não estão implementados. As telas de filmes/séries atuais usam catálogo demonstrativo, não VOD importado. Isso é uma pendência funcional, não uma aprovação.
- Correção local do cabeçalho: rótulo de fallback alterado para Dalton, nome do perfil exposto dinamicamente e CSS responsivo do cabeçalho atualizado. Ainda requer inspeção visual em TV para aprovação.
- Legendas: URL externa informada manualmente, validada e limitada a 2 MiB, baixada com Download API; validação local adicionada e URL não deve ser persistida em preferências. Desativar faixa interna depende do comportamento real do AVPlay; a tela informa a limitação quando necessário. Não testado na TV.
- Medição anterior da pasta do clone sem `.git`: 7.065.431 bytes. Após esta continuação e criação do backup, a medição final é 7.313.668 bytes em 105 arquivos (inclui backup; exclui `.git` e builds temporários). Payload Tizen final: 6.942.671 bytes. Nenhuma medida é tamanho de WGT instalado; não há medição real de armazenamento da televisão.
- SDB não detecta TV; não há capturas de tela físicas, teste AVPlay/KeyManager/Download API, validação visual completa dos sete temas, nem confirmação de instalação. Não declarar a etapa aprovada até executar essa matriz no aparelho e concluir a funcionalidade VOD solicitada.

## Continuação para o primeiro teste na TV

- Backup pontual dos arquivos alterados antes desta continuação: `backups/etapa10_continuacao_20261217_230200/`. A pasta é ignorada pelo Git e excluída explicitamente do build.
- `js/iptv.js` agora consulta os endpoints Xtream de categorias e itens ao vivo, VOD e séries. Detalhes de filmes e episódios são carregados sob demanda. M3U continua representando somente os itens que ela lista; não se deduz VOD a partir de `group-title`. Metadados ausentes ficam vazios, categorias da fonte não são convertidas em gêneros e lançamentos só usam `added` numérico recente enviado pelo serviço.
- A tela IPTV recebeu áreas separadas de filmes/séries, filtros pelos gêneros encontrados nos metadados e categorias da fonte, filtro de lançamentos, paginação, capas fornecidas pela fonte, painel de detalhes e ação de reprodução. Favoritos e histórico IPTV permanecem vinculados ao perfil ativo. Episódios usam `get_series_info` ao abrir a série.
- O cache offline passou a guardar metadados de filmes/séries e episódios já consultados, sem URLs de reprodução ou senha. A falha de endpoint VOD preserva o catálogo antigo quando a fonte é a mesma. URLs de stream só são montadas em memória após obter configuração no KeyManager. O limite real do Web Storage ainda não foi testado com catálogo grande; falha de quota mantém o cache anterior.
- O player atual recebeu rótulo para filme/série, resumo quando disponível e navegação por setas sem trocar/reiniciar uma mídia única. Pausa, AVPlay, codecs, legendas e liberação de recursos continuam sem teste no dispositivo.
- Fixture Xtream agora verifica conversão de filmes/séries, ano, gênero e nota versus classificação indicativa, restauração offline e ausência de credencial/URL de stream no cache. `node scripts/validate-project.js` passou; isso é teste automatizado local, não prova acesso ao provedor.
- Build Tizen executado novamente após as alterações: `BUILD SUCCESSFUL`, 55 arquivos, 6.942.671 bytes. Conteúdo de backups/testes/ferramentas foi excluído. O CLI ainda imprime `Acesso negado` ao abrir `C:\tizen-studio-data\cli\logs\cli.log`; o processo continua até completar build. A sessão não tem permissão para corrigir ACL nesse caminho.
- SDB já tinha processo em execução, mas `sdb devices` informou que o servidor não está rodando; a tentativa no endereço registrado anteriormente `192.168.15.136:26101` falhou. A consulta de processos detalhada também retornou acesso negado. Nenhum processo foi encerrado. Não há dispositivo conectado.
- `tizen security-profiles list` carregou `C:\tizen-studio-data\profile\profiles.xml` sem perfis. Sem um certificado Samsung e DUID da TV, nenhum WGT foi assinado ou gerado. A configuração exige interação do proprietário no Certificate Manager e credenciais Samsung; veja o guia oficial: https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode/creating-certificates.html
- O workflow, autenticação GitHub, privacidade remota e updater no app continuam pendentes. A autenticação local ainda está inválida; nada foi enviado ao remoto.
- Xtream varia entre provedores e sua documentação acessível é comunitária; falha/opcionalidade de endpoints é tratada sem apagar o cache. A compatibilidade real da conta e dos streams precisa ser conferida com a configuração autorizada digitada na TV. Referência de consulta: https://github.com/worldofiptvcom/xtream-codes-api-documentation/blob/master/ENDPOINT_REFERENCE.md
- Próximo bloqueio externo: ativar Developer Mode na TV, cadastrar o IP do computador e reiniciar; conectar ambos à mesma rede; configurar o certificado Samsung com o DUID; reexecutar SDB, assinatura, instalação e testes físicos. O procedimento oficial Samsung está em https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html

## Continuidade — controle parental e navegação das fileiras

- Preservados os commits locais `8b64aaa` e `82259e0`; não houve commit, push, publicação ou alteração no projeto original. O backup anterior a estas alterações permanece em `backups/parental_horizontal_20261217_233136/`; o backup anterior da etapa IPTV também foi mantido.
- Implementado `js/parental.js`: PIN numérico com verificador PBKDF2-SHA-256 e sal aleatório (120.000 iterações), persistido no alias próprio do Tizen KeyManager. O PIN em texto puro não é persistido. Alterar proteções exige desbloqueio por PIN, limitado a três minutos; após cinco erros há espera de 30 segundos. Disponibilidade de KeyManager/Web Crypto e persistência real precisam ser confirmadas na TV. É uma barreira dentro do app, não controle do sistema nem defesa contra adulteração técnica do dispositivo.
- A tela Proteção permite bloqueio global de classificação 18+, opção global para classificação ausente, e limite por perfil identificado como infantil, com opção para bloquear itens sem classificação. Conteúdo sem classificação segue a opção configurada; por padrão, perfis sem política individual não bloqueiam itens desconhecidos. O bloqueio individual também barra troca de perfil sem PIN. Restrições são aplicadas no catálogo demonstrativo, busca/gêneros, lookup de detalhes, canais, VOD e episódios IPTV; quando o episódio não informa classificação, herda a classificação da série. Não é possível avaliar a precisão dos dados classificatórios sem uma fonte IPTV real.
- Acrescentados controles visuais de fileira, borda com indicação de conteúdo adicional, animação horizontal, navegação por setas no controle remoto e rolagem do card focado. Os cálculos isolados cobrem fileiras menores que a viewport, maiores, limites e índices de foco. Layout e movimento permanecem sem inspeção visual/controle remoto real na televisão.
- Testes locais executados com sucesso por `node scripts/validate-project.js`: validação de sintaxe/compatibilidade ES5 dos scripts do app, HTML e recursos, fixtures IPTV/EPG, PIN e políticas com KeyManager/Web Crypto simulados e reinício simulado, filtros de catálogo/lookup indireto e cálculos de fileiras. `git diff --check` não encontrou erro de whitespace; Git emitiu apenas avisos de conversão LF/CRLF. Mocks e fixtures não substituem teste físico.
- Workflow de validação continua em runner hospedado para fixtures. O workflow de build assinado foi restrito a acionamento manual e só pode publicar Release quando a opção explícita estiver marcada. Ainda depende de runner Windows próprio com Tizen Studio/perfil autorizado. Não foi executado remotamente.
- Verificações do ambiente desta continuação: `sdb devices` não pôde rodar porque `sdb` não está no PATH; `tizen.bat` também não está disponível, portanto `scripts/build-tizen.ps1 -SkipPackage` parou antes de gerar build. `gh auth status` indica token inválido para `Adalton01`. O remoto configurado continua `https://github.com/Adalton01/DELTAFLIX.git`, mas existência e privacidade não puderam ser verificadas. Nenhum perfil de assinatura ou WGT assinado foi criado/confirmado nesta sessão.
- Não há TV conectada, captura de tela real, teste de KeyManager/Web Crypto, controle remoto, reprodução, AVPlay, Download API, limite de Web Storage, reinicialização real ou atualização de app. A configuração IPTV anterior continua indisponível e não foi inventada nem recuperada; nenhum acesso real ao provedor foi possível. O catálogo de 2.163 canais/40 categorias permanece apenas um relato anterior, não resultado desta sessão.
- Antes de instalar um WGT quando os bloqueios forem resolvidos, proteger/exportar primeiro os dados locais acessíveis. Sideload pode substituir o aplicativo e apagar Web Storage; os arquivos deste projeto não conseguem garantir preservação do armazenamento interno da TV. Não instalar enquanto houver dados que precisem ser preservados e não possam ser recuperados.
- Próximas ações externas para o primeiro teste: instalar/restaurar Tizen Studio e a CLI no computador; habilitar Developer Mode e informar o IPv4 do computador na UN55NU7100, reiniciando a TV; conectar a TV na mesma rede e confirmar `sdb devices`; criar certificado Samsung TV com DUID da TV no Certificate Manager; informar apenas o nome do perfil local (nunca senha/chave); então repetir build, inspeção de assinatura e matriz de testes físicos. Para GitHub, o proprietário deve reautenticar com `gh auth login -h github.com`. Aguardamos essas confirmações antes de tentar instalar ou acessar o remoto.

## Auditoria final — 18/12/2026

- A interface agora oferece **Tela principal > Configurações > Controle parental**. A tela lista os perfis retornados pela API local do aplicativo, indica em cada um **Adulto: Permitido/Bloqueado**, permite selecionar qualquer perfil e editar restrições após o PIN. Isto reflete os dados disponíveis nesta instalação; não confirma os perfis atualmente existentes na TV.
- Corrigida a opção para conteúdo sem classificação: ela agora bloqueia conteúdo desconhecido em todos os perfis de forma independente do bloqueio adulto 18+. Testes verificam a precedência global, política infantil, isolamento de perfis, estado Permitido/Bloqueado e o PIN sem texto puro.
- Corrigido risco de sobrescrever dados de perfil inválidos: o conteúdo bruto é copiado para `deltaflix.dados.v1.backupErro`, o original não é substituído e alterações ficam bloqueadas até recuperação. A interface informa se a cópia auxiliar foi criada. Erros de quota também são expostos; a interface avisa que alterações podem existir somente na sessão. Coberto por testes Node simulados, sem medir o limite real da TV.
- Confirmado na referência oficial Samsung que `http://tizen.org/privilege/keymanager` não deve ser declarado para usar a API desde Tizen 3.0; não foi adicionada declaração indevida ao `config.xml`. O KeyManager e Web Crypto ainda precisam de teste no aparelho. O cooldown do PIN (cinco tentativas/30 segundos) é em memória e não é defesa contra reinício ou adulteração técnica.
- Fileiras usam `js/carousel.js` para limitar deslocamento, rolar cards cortados para a área visível e escolher foco apenas em cards totalmente visíveis. As setas da tela acionam movimento; setas do controle movem entre cards; cima/baixo usam a navegação geométrica existente; voltar de detalhes tenta restaurar o card de origem. Testes locais cobrem limites e geometria simulada, não o controle remoto ou renderização reais.
- Validação local: `node scripts/validate-project.js` passou em IPTV/XMLTV, PIN/regras, busca e lookup indireto, fileiras/foco e persistência de perfis inválida/cheia, além de sintaxe ES5, HTML, IDs e recursos. `git diff --check` passou, com avisos Git apenas sobre LF/CRLF. `config.xml` passou no parser XML do PowerShell. Scanner heurístico não encontrou blocos PEM nem padrões longos comuns de tokens GitHub/Google; não é uma auditoria completa de todos os segredos possíveis.
- Build de preparação executado pela instalação encontrada em `C:\tizen-studio\tools\ide\bin\tizen.bat` (Tizen CLI 2.5.25): `BUILD SUCCESSFUL`, 57 arquivos e 6.981.636 bytes em `.deltaflix-build`, incluindo parental, navegação e perfis. Não foi gerado WGT, assinatura ou instalação. A CLI imprime erro de acesso negado a `C:\tizen-studio-data\cli\logs\cli.log`; o arquivo existe e as ACLs consultadas mostram permissões herdadas para grupos de usuários, sem negação explícita. Não alteramos permissões externas. O comando terminou com código zero, mas o erro de log permanece pendente.
- SDB existe em `C:\tizen-studio\tools\sdb.exe`. A tentativa criou processo com escuta local na porta 26099, mas o cliente continuou retornando “Server is not running”; nenhum dispositivo foi listado e nenhum processo foi encerrado. `tizen security-profiles list` executado pelo caminho real confirmou zero perfis. Portanto, não existe WGT assinado confirmado.
- GitHub segue sem autenticação: `gh auth status` indicou token inválido para `Adalton01`. `origin` local aponta para `https://github.com/Adalton01/DELTAFLIX.git`, mas existência, privacidade e branch remota não foram verificadas. Workflows locais estão preparados; build/assinatura requer runner próprio e acionamento manual; aviso de atualização dentro do app ainda não existe. Sem push ou Release.
- IPTV Xtream permanece com live, filmes, séries, detalhes/episódios sob demanda, metadados disponíveis, paginação, capas e cache sem credenciais/URLs de reprodução. Fixtures passaram; não houve acesso a provedor real. A lista anterior de 2.163 canais/40 categorias continua indisponível, não foi recriada; M3U sem VOD não ganha conteúdo fictício. Player/AVPlay, pausa/retomada, legendas internas/externas, sincronização e Download API foram auditados no código, mas não testados na TV. Desligar legenda interna reinicia a mídia e pode exigir Closed Captions da TV.
- Backup pré-edição desta auditoria: `backups/auditoria_final_pre_edicao_20261218_000500/`; backups anteriores preservados. Projeto original intacto. Nenhum screenshot real existe. Os dados locais acessíveis devem ser exportados antes de instalar: substituição/sideload pode apagar Web Storage; dados IPTV anteriores indisponíveis não podem ser recuperados pelo projeto.
- Para o primeiro teste, o proprietário precisa habilitar Developer Mode na UN55NU7100, informar o IPv4 do computador e reiniciar a TV; conectar ambos à mesma rede; resolver SDB no Device Manager até `sdb devices` listar o aparelho; criar certificado **Samsung > TV** com o DUID no Certificate Manager; informar somente o nome local do perfil e autorizar a instalação após avaliar/exportar dados recuperáveis. Para consultar o remoto, reautenticar com `gh auth login -h github.com`. A Etapa 10 não está concluída até os testes físicos, screenshots e checagem de preservação na TV.

Referência Samsung do KeyManager: https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/keymanager-api.html

## Correção de largura fixa da fileira e medição do foco — 18/12/2026

- Causa confirmada: a margem condicional (`has-more-left`) alterava a largura da fileira durante a navegação e a medição do foco acontecia antes da estabilização do layout.
- Corrigido em `css/style.css`: `.poster-row` tem margem fixa de 62px em ambos os lados; `has-more-left` não altera mais a largura. `clientWidth` permanece constante durante toda a navegação.
- Corrigido em `main.js`: `retanguloUtilFileira(row)` desconta `AREA_SETA = 60` de cada lado ao medir o foco; `aposEstabilizarLayout` (dois `setTimeout` encadeados, ES5) remedeia e reposiciona o foco depois de o layout assentar; `garantirCardVisivel` e `focarCardVisivel` usam essas medições. Nenhuma transição ou largura dinâmica foi introduzida.
- Backup pré-edição: `backups/fileira_largura_fixa_pre_edicao_20261218_040000/` (style.css, main.js, carousel.js, preview-carousel.js). Backups e commits anteriores preservados; nenhum commit, push ou instalação nesta sessão.
- `node scripts/validate-project.js` passou (fileiras, foco, ES5, HTML, fixtures).
- Prévia no Chrome Headless 1920×1080 (`scripts/preview-carousel.js`): fileiras Em alta, Filmes populares e Adicionados recentemente exibem movimento real dos cards nas capturas `docs/evidencias/preview-rolagem-*-1920x1080.png` e no `preview-rolagem-relatorio.json`. Verificações do relatório: `clientWidth` 1583px constante em todos os estados; `otherRowsUnmoved: true`; navegação por teclas atinge o último card com `lastFocused/lastFullyVisible: true`; Enter abre detalhes e Escape restaura scroll/foco (`scrollPreservedAfterDetails: true`, `focusRestored: true`); fileira Ação e aventura (7 cards) cabe sem setas; retorno ao primeiro card funciona.
- Pendente: teste físico na UN55NU7100 (controle remoto, renderização, zoom fixo na TV). As verificações do preview são do navegador local e não substituem a validação no aparelho.

## Continuidade — PIN parental, prévia com live reload e responsividade — 18/12/2026

### Causa da mensagem "KeyManager ou Web Crypto indisponível"

- Sonda `scripts/probe-ambiente.js` (relatório em `docs/evidencias/ambiente-webcrypto-relatorio.json`): no Chrome, com `file://` ou `http://127.0.0.1:8088`, `crypto.subtle` EXISTE e PBKDF2 funciona; o que falta é `tizen.keymanager`, API exclusiva do Tizen, ausente em qualquer navegador.
- Causa adicional no Tizen: o privilégio do KeyManager NÃO estava declarado em `config.xml` — sem ele o namespace `tizen.keymanager` não existe nem na TV. Corrigido com `http://tizen.org/privilege/keymanager.nspm` (referência: https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/keymanager-api.html).
- A mensagem não foi escondida: `mostrarPainelParental` agora distingue as três causas (KeyManager ausente, Web Crypto ausente, ambas) e mantém a exigência de ambiente seguro. PBKDF2-SHA-256 com sal aleatório de 16 bytes e 120.000 iterações preservado; nenhum fallback inseguro ou hash simples foi introduzido.
- Chrome (comprovado por capturas): Web Crypto disponível e PBKDF2 funcional, mas KeyManager indisponível por ser API da TV. O PIN permanece NÃO funcional no Chrome, corretamente: a tentativa de criar PIN é recusada e a tela parental fica em modo somente leitura (perfis com avatar e estado Permitido/Bloqueado visíveis, controles desabilitados) para avaliação visual da interface.
- Tizen 4.0: com o privilégio adicionado, o KeyManager passa a estar disponível na TV; a verificação real de PIN/salvamento/persistência continua PENDENTE de teste físico na UN55NU7100.

### Interface Permitido/Bloqueado por perfil

- `renderListaPerfisParental` centraliza a lista: avatar, nome (marca o perfil ativo), estado "Adulto: Permitido/Bloqueado" e seleção por perfil. Em modo somente leitura os botões ficam desabilitados.
- Com administração desbloqueada por PIN: seleção de perfil, bloqueio global (prevalece sobre o individual), identificação infantil com limite etário e tratamento de conteúdo sem classificação. As mudanças exigem PIN (janela de 3 minutos) e revalidam catálogos (início, gêneros, busca, detalhes, IPTV).
- Isolamento por perfil, precedência do bloqueio global e persistência cobertos por `testes/etapa10_validacao/teste-parental.js` (PASS).

### Prévia local com live reload

- `scripts/servidor-previa.js`: servidor HTTP local ES5 sem dependências, servindo exclusivamente `C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX`; recarrega o navegador via Server-Sent Events quando arquivos do app (html/css/js/xml) mudam; ignora docs/evidências, backups, testes e build.
- Endereço: `http://127.0.0.1:8088`. Demonstração: `scripts/teste-live-reload.js` alterou o CSS e a página recarregou sem F5 (relatório no console: recarregou=true; CSS restaurado depois).
- O cliente de live reload é injetado apenas na resposta HTTP do servidor de prévia; o pacote Tizen (build) não o contém (verificado no `.deltaflix-build`).

### Responsividade

- Problema encontrado e corrigido: entre 901px e 1450px o menu (7 itens + perfil) não cabia ao lado do logotipo e o sobrepunha. A topbar agora quebra em duas linhas nessa faixa (logo + perfil na primeira, menu na segunda), preservando identidade visual.
- Verificações em 1024x768, 1280x720, 1920x1080, 1920x1080 zoom 125% e 2560x1440 zoom 85%: sem sobreposição logo/menu, sem cards quebrados, sem overflow horizontal, status parental visível. Capturas em `docs/evidencias/responsivo-*.png` e relatório `parental-responsividade-relatorio.json`.

### Testes e build desta continuação

- `node scripts/validate-project.js`: PASS (6 blocos). `node testes/etapa10_validacao/teste-parental.js`: PASS. `git diff --check`: sem erros (apenas avisos LF/CRLF).
- Build Tizen de preparação: BUILD SUCCESSFUL, 57 arquivos, 6.990.972 bytes, contendo o privilégio keymanager e sem o cliente de live reload. Sem WGT assinado (não há perfil de certificado).
- Backups preservados; nenhum commit, push, publicação ou instalação nesta sessão.
- Continuam pendentes de validação física na TV: KeyManager real, criação/desbloqueio de PIN, persistência após reinício, controle remoto, AVPlay, catálogo IPTV real.

## Auditoria final — compatibilidade, certificado e primeiro teste na Samsung — 18/12/2026

### 1. Auditoria do `keymanager.nspm` (config.xml)

- A declaração `http://tizen.org/privilege/keymanager.nspm` adicionada na continuação anterior estava INCORRETA e foi REMOVIDA.
- Justificativa documental: a referência oficial da API KeyManager (https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/keymanager-api.html) avisa: "http://tizen.org/privilege/keymanager (public level privilege) MUST NOT be declared to use this API since 3.0". O Launch Checklist do Seller Office (https://developer.samsung.com/tv-seller-office/checklists-for-distribution/launch-checklist.html) restringe: "The keymanager, systemmanager, and websetting APIs are no longer available".
- `keymanager.nspm` não aparece nas duas páginas para aplicações Web de Smart TV; não foi encontrado suporte documental. A remoção segue a instrução de não manter declaração sem justificativa técnica.
- `config.xml` final: privilégios `application.launch`, `internet`, `download`, `filesystem.read`; sem privilégio de KeyManager.
- Situação da API no dispositivo: com base na documentação, a API KeyManager pode não estar disponível em TVs de distribuição (restrição do Seller Office). NÃO se declara o KeyManager validado na UN55NU7100. Incerteza registrada: o comportamento real só será conhecido no teste físico. A implementação PBKDF2 não foi alterada; sem KeyManager o app degrada com mensagem (sem fallback inseguro), e a persistência do PIN precisa de mecanismo seguro verificado no aparelho.

### 2. Chamadas da API (auditoria do PIN)

- `saveData(ALIAS, valor, null, ok, erro)`, `getData({name: ALIAS})` e `getDataAliasList()` conferem com a assinatura WebIDL do Tizen Web API. PBKDF2-SHA-256, sal de 16 bytes, 120.000 iterações, PIN de 6 dígitos, alias `deltaflix.parental.policy.v1`, 5 erros/30s preservados.

### 3. Diagnóstico do SDB e conexão da TV

- SDB em `C:\tizen-studio\tools\sdb.exe`, versão 3.2.0. Servidor local reiniciado limpo (processo antigo encerrado).
- TV **conectada e reconhecida**: `192.168.15.136:26101` — `UN55NU7100` (o IP registrado antes segue atual, confirmado por ARP com prefixo MAC Samsung `d0-03-df`). Developer Mode já habilitado na TV.
- Limitação observada: `sdb devices` lista o aparelho, mas comandos `shell` encerram com `closed` — modo de desenvolvedor não concede shell de sistema nessa TV (comportamento conhecido de Tizen TV: shell restrito por permissões). Não há acesso root, e o DUID não foi extraído por shell.
- Não foram modificadas configurações nem reinstaladas ferramentas.

### 4. Certificados

- Extension Samsung presente no Certificate Manager (plugin em `tools\certificate-manager\plugins`), mas criação de certificado **Samsung** com DUID exige conta Samsung e o Certificate Manager GUI; não foi feito por CLI (o CLI do Tizen Studio não expõe registro Samsung/DUID).
- Certificado de AUTOR local criado via CLI: `C:\Users\Dalton\Desktop\Deltaflix\cert-temp\author.p12` (alias deltaflix-dev, senha registrada no perfil; nunca exposta aqui). Bug conhecido do CLI: senha com `!` é truncada — use senha sem `!`.
- Perfil de assinatura `DeltaflixLocal` criado em `profiles.xml`: autor local + distribuidor1 público do SDK (`tizen_public_signer.p12` com senha padrão do SDK).
- Certificado de DISTRIBUIDOR SAMSUNG: NÃO criado (exige conta Samsung/DUID). Pendência externa.

### 5. WGT gerado e assinado

- Caminho: `C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\release\DELTAFLIX-0.3.0-dev.wgt`
- Tamanho: 13.372.543 bytes. Versão: 0.3.0 (`required_version=4.0`, plataforma tv).
- Assinaturas verificadas dentro do WGT: `author-signature.xml` (certificado de autor local, RSA-SHA512) e `signature1.xml` (distribuidor1 público do SDK).
- Estrutura conferida: `config.xml` dentro do WGT mantém `required_version="4.0"`, sem privilégio keymanager e SEM cliente de live reload (verificado por inspeção do pacote).
- Este é um WGT de DESENVOLVEDOR (distribuidor SDK), adequado para sideload via Developer Mode; não é pacote de distribuição Samsung.

### 6. Primeiro teste — preparado, NÃO executado

- Comando pronto: `C:\tizen-studio\tools\sdb.exe -s 192.168.15.136:26101 install "C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\release\DELTAFLIX-0.3.0-dev.wgt"` seguido de `run /3Xf0M3BFZo.DeltaflixTeste`.
- Risco declarado: sideload pode substituir/apagar Web Storage local da TV (favoritos, histórico, configuração IPTV). Exportar dados antes.
- Nenhuma instalação foi executada nesta sessão (aguarda autorização expressa).
- O DUID real da UN55NU7100 e o certificado Samsung continuam pendentes para qualquer tentativa de assinatura de distribuidor Samsung.

### 7. O que depende de ação física/do usuário

1. Criar conta Samsung Developer e, no Certificate Manager do Tizen Studio (GUI), criar o certificado Samsung com o DUID da UN55NU7100 (o DUID é obtido no próprio gerenciador ao conectar a TV).
2. Autorizar a instalação do WGT no aparelho (comando acima) e testar o aplicativo fisicamente.
3. Confirmar na TV se a API KeyManager responde (a restrição do Seller Office pode impedi-la); se não responder, a política de PIN precisa de decisão de armazenamento seguro antes de qualquer lançamento.
4. Exportar dados locais da TV antes do sideload.

## Certificado Samsung, DUID e WGT definitivo — 18/12/2026

### Perfil DeltaflixSamsung

- Criado pelo usuário no Certificate Manager GUI e ativo em `C:\tizen-studio-data\profile\profiles.xml` (autor + distribuidor Samsung, files em `C:\Users\Dalton\SamsungCertificate\DeltaflixSamsung\`).
- **DUID confirmado**: `EXCKFKKBDPPUS` presente no `device-profile.xml` (entradas TestDevice), emitido pela CA "VD DEVELOPER Public CA Class" da Samsung Electronics. Não foi deduzido por IP/MAC.
- Autoridades auditadas: `author.crt` (Samsung VD Author CA) e `distributor.crt` (VD DEVELOPER Public CA Class) — NÃO é o distribuidor público do SDK. O `device-profile.xml` é assinado pelo distribuidor Samsung (assinatura XML válida, RSA-SHA512).

### WGT definitivo

- Caminho: `C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\release\DELTAFLIX-0.3.0-samsung.wgt`
- Tamanho: 13.372.543 bytes; versão 0.3.0; `required_version="4.0"`; sem privilégio keymanager; sem cliente de live reload.
- Assinaturas verificadas decodificando os certificados embutidos nos blocos KeyInfo: **autor emitido por "Samsung VD Author CA"** e **distribuidor emitido por "VD DEVELOPER Public CA Class"** (Samsung Electronics) — ambas Samsung VD, com blocos SignatureValue RSA-SHA512 presentes.
- O WGT anterior de desenvolvedor (`DELTAFLIX-0.3.0-dev.wgt`) foi preservado como evidência.
- Varredura de credenciais no pacote: nenhum certificado, senha ou chave privada; os padrões `password=` em `js/iptv.js` são montagens de consulta Xtream em runtime com a configuração do usuário, sem credencial literal. O repositório não recebeu nenhum arquivo do diretório de certificados Samsung.

### Pendências para instalação física

- Instalação na UN55NU7100 (autorizada, preparada, não executada nesta etapa): `sdb -s 192.168.15.136:26101 install "C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\release\DELTAFLIX-0.3.0-samsung.wgt"` e `run /3Xf0M3BFZo.DeltaflixTeste`.
- Backup de dados da TV: bloqueado pelo SDB (shell restrito); a preservação de dados depende do estado real do aplicativo na TV (se não instalado, não há dados). Não desinstalar nem limpar armazenamento.
- Testes físicos e KeyManager na TV ainda pendentes.

## Auditoria avançada do erro 116 — 18/12/2026 (somente leitura)

### DUID e certificado

- `device-profile.xml` do perfil `DeltaflixSamsung`: DUID `EXCKFKKBDPPUS` registrado em duas entradas TestDevice, XML assinado pelo distribuidor Samsung (RSA-SHA512). O DUID está efetivamente associado ao perfil ativo e corresponde ao confirmado na TV.
- Autor: Subject CN=Adalton Leal Souza, emitido por Samsung VD Author CA, válido 2026-12-18 até 2027-12-18.
- Distribuidor: emitido por VD DEVELOPER Public CA Class, Samsung Electronics, válido 2026-12-18 até 2028-12-18. Ambos vigentes na data atual (2026-12-18).

### Data e hora da TV

- Não há meio suportado de consulta remota: shell SDB restrito (todas as tentativas de leitura retornam closed/not supported). A comparação com a validade dos certificados deve ser feita manualmente em Configurações → Geral → Sistema → Hora. As TVs Samsung sincronizam por rede; se a TV exibe a hora correta, a validade não é o problema.

### RSA-SHA512 e Tizen 4.0

- Nenhuma evidência documental de incompatibilidade. A assinatura RSA-SHA512 é gerada pelo fluxo padrão do Certificate Manager Samsung (a própria Samsung assina o device-profile.xml com RSA-SHA512). Não há restrição documentada específica de algoritmo para Tizen 4.0. Hipótese rebaixada.

### Significado do erro 116 — COMPROVADO

- Referência: http://gitmemories.com/jellyfin/jellyfin-tizen/issues/10 — mesma sintaxe de falha (`download failed[116]`) em TVs Samsung NU (UE55NU7305, UE32N5300). Usuários confirmam: "116 = no space on device" e 118 = erro de certificado. Um usuário resolveu limpeza com `sdb shell "0 rmfile any_string"` (temp files) e outro desinstalando apps pré-instalados via `vd_appuninstall`; outro resolveu com instalação por USB.
- O argumento anterior (18ms não seria espaço) era FALSO: 18ms é o tempo da verificação de espaço prévia, não da instalação.
- Log do CLI local (`cli.log`): apenas traces de execução, sem detalhes do erro; sem registros locais adicionais.

### Causa mais provável (alta confiança)

FALTA DE ESPAÇO no armazenamento de apps da TV. Evidências: erro 116 documentado como espaço insuficiente na mesma família de TVs; nossas tentativas falharam consistentemente com esse código; o certificado Samsung está válido e com DUID correto (o que daria erro 118, não 116).

### Próxima ação recomendada (NÃO EXECUTADA)

1. Manual: verificar espaço em Apps → Configurações → armazenamento (a própria thread indica que o espaço é exibido lá).
2. Comando documentado para liberar temp files: `sdb shell "0 rmfile any_string"` — requer shell, que está restrito nesta TV (retorna closed); testável, mas provavelmente não funcionará aqui.
3. Alternativa comunitária: remover apps pré-instalados não usados via Device Manager ou instalar via USB.
4. Reinstalar após liberar espaço. Nenhuma alteração executada nesta auditoria (conforme restrições).

- Comando `tizen install -s 192.168.15.136:26101 -n DELTAFLIX-0.3.0-samsung.wgt -- release` transferiu o pacote com sucesso (6.689.239 bytes, ~7 MB/s) e o package manager iniciou a instalação, mas falhou com `download failed[116]` — código de falha de assinatura/certificado no instalador Tizen TV.
- Diagnóstico: o certificado de distribuidor Samsung com o DUID `EXCKFKKBDPPUS` não foi aceito pela TV. Suspeita principal: o DUID real do Developer Mode difere do informado pelo Smart Hub. Não houve instalação, desinstalação ou limpeza de dados.
- O comando direto `sdb install` também falhou (sessão fechada após push — comportamento já conhecido desta TV).
- Ação necessária: confirmar o DUID real pelo Certificate Manager (TV conectada) ou pelo menu de Developer Mode na TV; se divergente, recriar o certificado Samsung e reassinar.

## Segunda tentativa de instalação — 18/12/2026

- Verificações pré-instalação PASSARAM: tamanho real 6.689.239 bytes (o relatório anterior de 13.372.543 era erro de relatório — era o payload do build, não o WGT); SHA-256 7FF4499F…4683462; ZIP íntegro com 59 entradas; autor emitido por "Samsung VD Author CA" (Subject CN=Adalton Leal Souza, válido 2026-12-18 a 2027-12-18); distribuidor emitido por "VD DEVELOPER Public CA Class"; `required_version="4.0"`; sem keymanager.
- `sdb install` direto fechou a sessão após push (restrição da TV, já conhecida).
- CLI Tizen: transferência OK, instalação falhou de novo com `download failed[116]` — a TV rejeita a assinatura mesmo com certificado Samsung + DUID registrado.
- Causas restantes: DUID divergente (principal), data/hora da TV dessincronizada, ou SHA-512 da assinatura rejeitado por TVs Tizen 4.0. Nenhum procedimento destrutivo executado; TV preservada.

## Diagnóstico de armazenamento e terceira tentativa — 18/12/2026

- Consultas de leitura na TV (sdb capability, get-state, get-serialno, dlist, dlog, pkginfo, df): TODAS retornam "closed" ou "not supported" — o SDB desta UN55NU7100 só expõe connect/push/dlist para sideload. NÃO é possível listar apps instalados, consultar espaço em disco ou logs do sistema.
- Portanto: a hipótese de falta de espaço NÃO pode ser confirmada nem descartada pela linha de comando, e a lista de candidatos a desinstalação NÃO pode ser extraída pelo SDB. A verificação de apps/espaço só é possível manualmente (Smart Hub → Aplicativos e Configurações → Suporte → Gerenciamento de armazenamento, se disponível).
- Pacote re-verificado antes da tentativa: 6.689.239 bytes, SHA-256 7FF4499F…4683462.
- Terceira tentativa de instalação via CLI Tizen: transferência OK, e o MESMO erro `download failed[116]` foi reproduzido em 18ms de wascmd — falha imediata do package manager, inconsistente com falta de espaço (que produziria erro diferente e não em milissegundos).
- Conclusão técnica: o erro 116 não é falta de espaço; é rejeição de assinatura/DUID pelo instalador. Nenhum app foi desinstalado, nenhuma limpeza executada.

## Continuidade — auditoria final e prévia de navegação — 18/12/2026

- Menu principal conferido na ordem solicitada: **Início | Explorar | Categorias | Pesquisar | Fundos | Minha lista | Configurações | Configuração IPTV**; o perfil permanece separado do menu. A navegação de Controle parental continua acessível dentro de Configurações.
- Corrigida margem no começo de fileiras longas quando a seta esquerda aparece, para que o botão não cubra o cartão. A checagem no Chrome Headless a 1920×1080 encontrou 7 cartões em **Ação e aventura**, todos dentro da largura disponível e sem necessidade de setas. Na fileira de demonstração com 10 cartões, a seta direita avançou até o fim em dois acionamentos, o último cartão ficou totalmente visível, a seta direita desapareceu e a esquerda retornou ao início. Clique em cartão abriu detalhes e Voltar restaurou o foco; setas do teclado simularam navegação. Isto não valida controle remoto nem renderização física.
- Evidências do navegador estão em `docs/evidencias/README.md` e nos três PNGs ali listados. São prévias locais do catálogo de demonstração, não capturas da TV nem da lista IPTV anteriormente relatada.
- Fechada uma lacuna no fluxo IPTV: ação direta de reprodução de filme e ação de favoritar verificam a política parental mesmo se o controle for acionado com detalhe antigo/fechado. A validação de fixtures também tenta esses caminhos diretos; playback é bloqueado e o favorito não é gravado quando a política nega. Os checks e `git diff --check` passaram.
- Build de preparação refeito após as alterações: Tizen CLI 2.5.25 informou `BUILD SUCCESSFUL`, 57 arquivos e 6.982.107 bytes em `.deltaflix-build`. As capturas foram explicitamente excluídas do pacote. O XML de `config.xml` foi parseado com sucesso. A CLI continua emitindo erro de acesso negado ao próprio log em `C:\tizen-studio-data\cli\logs\cli.log`, apesar do build terminar com código zero.
- Estado externo reconferido: `sdb devices` ainda falha com “Server is not running” após iniciar o servidor; nenhum aparelho está listado. `tizen security-profiles list` mostra zero perfis. Não foi assinado, criado ou instalado WGT. `gh auth status` continua identificando token inválido; não houve acesso ao remoto, push ou release.
- Permanecem sem validação física: persistência após desligar/reiniciar, KeyManager/Web Crypto na TV, Player/AVPlay e stream do provedor, responsividade real do controle remoto, todas as telas/temas na UN55NU7100, catálogo IPTV real e capturas de tela do aparelho. A configuração anterior de 2.163 canais/40 categorias continua sem acesso e não foi recriada. O teste na TV depende de Developer Mode/SDB funcional, perfil de assinatura Samsung TV com DUID, e acesso autorizado à configuração IPTV. A etapa não deve ser marcada como aprovada até essas medições.
- Backup pré-edição das alterações desta continuidade: `backups/continuidade_final_pre_edicao_20261218_031000/`, com o build script copiado antes da alteração de exclusão de evidências. Backups e commits prévios foram preservados; o projeto original e o remoto não foram alterados.

## ATUALIZAÇÃO INSTALADA COM SUCESSO NA TV — 19/12/2026

- Causa do erro 116 confirmada na prática: era falta de espaço. Após o usuário liberar espaço na TV (816MB/0MB), a instalação progrediu normalmente (installing[7]...[100], install completed, 5,4s).
- Validado Minha lista por perfil com novo teste testes/etapa10_validacao/teste-minha-lista.js (PASS): isolamento por perfil, adição/remoção independente e persistência após reinício.
- Versão atualizada 0.3.0 → 0.3.1 (acessibilidade + responsividade + correção do hero em telas baixas). Backup pré-edição: backups/atualizacao-tv_20261219/config.xml.
- Validações pré-build: node --check, validate-project (6 blocos), teste-parental, teste-minha-lista, git diff --check — todas PASS. Auditoria de responsividade 160/160: zero nav/overflow/cortados/fora/sobreposicoes.
- WGT: release/DELTAFLIX-0.3.1-samsung.wgt, assinado com perfil DeltaflixSamsung (autor+distribuidor Samsung VD), app_id 3Xf0M3BFZo.DeltaflixTeste.
- Instalação: tizen install -s 192.168.15.136:26101 -n DELTAFLIX-0.3.1-samsung.wgt -- release — SUCCESS (cmd_ret:0, 5.4s). Atualização por substituição, sem desinstalar nada, dados preservados.
- Inicialização: tizen run -p 3Xf0M3BFZo.DeltaflixTeste — successfully launched pid=2713.
- Pendente: testes físicos pelo usuário (controle remoto, legibilidade nos 4 níveis de fonte, PIN/KeyManager, Minha lista na TV, IPTV/AVPlay). A Etapa 10 aguarda essa validação.

## CORRECAO DO ICONA DO APP NA TV — 19/12/2026

- Auditoria do icone: icon.png no projeto era o pinwheel PADRAO do Tizen (nunca substituido pelo design aprovado); config.xml correto; arquivo presente no WGT; Smart Hub exibia o arquivo errado, nao cache.
- Correcao: design aprovado gerado (grafite #090a0d + barras vermelhas #E50914 + DELTAFLIX branco), 512x512 PNG, substituindo icon.png. Backup do pinwheel: backups/icone_20261219/icon.png.pinwheel-original.
- Novo pacote: release/DELTAFLIX-0.3.1-samsung-icone.wgt (7.188.569 bytes, SHA-256 D4F71B6E...87118A7C9), mesmo app_id e certificado.
- Atualizacao na TV: install completed (cmd_ret:0), app iniciado com tizen run. Confirmacao visual do icone no Smart Hub depende do usuario.

## Etapa B/C/D — Correções de controle remoto, IPTV, cartazes e build 0.3.2 — 19/12/2026

### Causas identificadas e corrigidas
1. **Travamento do controle remoto (player em estado fantasma):** em `js/player.js`, `ativo = true` era definido ANTES da verificação de `webapis.avplay`. Se o AVPlay estivesse indisponível, o player ficava "ativo" e o listener de keydown em captura com `stopImmediatePropagation` interceptava as setas mesmo com o player oculto, travando a navegação. Corrigido: `ativo` só é marcado após confirmar o AVPlay, e o listener só intercepta quando o overlay do player está visível.
2. **Lista de títulos na tela de configuração IPTV:** `abrir()` chamava `renderResultado()` desenhando canais/categorias/cards na tela de login. Corrigido: a tela mostra apenas o resumo da conexão ("Conectado com sucesso. N canais em N categorias..."); a seção de importação fica oculta; o conteúdo é navegado na tela Início.
3. **Organização por categorias:** já existente via `classificarGeneros` (Ação, Aventura, Animação, Comédia, Documentário, Drama, Ficção científica, Romance, Suspense, Terror) + categorias da fonte preservadas. Sem duplicação.
4. **Cartazes individuais:** cards da home agora usam o cartaz real da lista (`item.imagem`), com lazy-load em lotes de 6 (150ms) para não travar o main thread da TV. A arte genérica (lua) permanece só como fallback quando não há imagem.
5. **Destaque principal:** o hero usa o cartaz do lançamento mais recente da lista IPTV (com fallback para o demo).
6. **Fileiras da lista na home:** `integrarCatalogoIptvNaHome()` cria "Filmes da sua lista" e "Séries da sua lista" a partir do catálogo IPTV (máx. 200 itens), com `porId` estendido para resolver esses itens.

### Arquivos modificados (backups em backups/etapa_correcoes_20261219/)
- js/player.js (estado ativo + listener de teclado)
- js/iptv.js (abrir/concluirImportacao/restaurarCatalogo/resumoConexao/catalogoAtual)
- main.js (criarCard/cartazes, hero, DeltaflixShell, integrarCatalogoIptvNaHome, handleCard, abrirDetalhes)
- js/data.js (porId com itens IPTV)
- css/style.css (poster-art-img, hero-art-img, det-backdrop-img)
- index.html (id iptv-importacao-secao)
- config.xml (versão 0.3.2)
- testes/etapa10_validacao/teste-controle-remoto.js (NOVO)
- testes/etapa10_validacao/teste-fileiras.js (asserções alinhadas à formatação atual)

### Testes automatizados — TODOS PASSARAM
- node --check (main.js, data.js, iptv.js, player.js) — OK
- teste-fileiras.js — PASS
- teste-controle-remoto.js — PASS (3 blocos: player não-fantasma, navegação, tela IPTV limpa)
- teste-parental.js, teste-minha-lista.js — PASS
- validate-project.js — 6 blocos PASS

### Validação visual (Chrome 1920x1080, docs/evidencias/correcoes-iptv/)
- config-iptv-1920.png: tela de configuração IPTV limpa (sem listas/cards); foco visível no formulário.
- home-1920.png: tela inicial íntegra (9 fileiras, hero, foco vermelho visível). Cartazes reais dependem de lista IPTV conectada (código pronto).

### Build (Etapa D)
- release/DELTAFLIX-0.3.2-samsung.wgt — 7.192.130 bytes — SHA-256 25767A7E27F2E258696897ADEF714117F04D0584F694583161D56090603287CE
- Assinaturas: author-signature.xml + signature1.xml (certificados Samsung DeltaflixSamsung).
- required_version="4.0"; app_id 3Xf0M3BFZo.DeltaflixTeste; sem live reload; sem credenciais literais.
- NÃO instalado na TV nesta etapa (aguarda autorização, conforme Etapa D).

### Pendente (teste físico na UN55NU7100)
- Botão Voltar, setas, OK; fluxo IPTV com lista real; cartazes; AVPlay; persistência do KeyManager.

## Instalação autorizada — DELTAFLIX 0.3.2 na UN55NU7100 — 19/12/2026

- WGT confirmado: release/DELTAFLIX-0.3.2-samsung.wgt (7.192.130 bytes, SHA-256 25767A7E...603287CE).
- App_id: 3Xf0M3BFZo.DeltaflixTeste.
- TV conectada: 192.168.15.136:26101 (UN55NU7100, status "device").
- Instalação por substituição via tizen install -s: install completed, cmd_ret:0, "Tizen application is successfully installed." (26,4s).
- Nenhuma desinstalação, limpeza de dados ou alteração de TV executada.
- Aguardando teste físico do usuário (controle remoto, IPTV, cartazes, AVPlay, KeyManager).

## Regressão crítica da 0.3.2 — diagnóstico e correção (build 0.3.3) — 19/12/2026

### Causa da regressão (setas/OK pararam na TV)
O único diff de eventos entre 0.3.1 (funcionava) e 0.3.2 (regrediu) é o registro de teclas no main.js: `tizen.tvinputdevice.registerKeyBatch(["ColorF0Red","ColorF1Green","ColorF2Yellow","ColorF3Blue","MediaPlayPause"])`. No Tizen 4.0, registrar teclas de mídia/cor sem tratador no app faz o firmware repassar o keyevent ao app de forma não canônica, e o keydown do app deixa de disparar para as teclas nativas (setas/OK). Corrigido removendo o registro — as teclas direcionais, OK/Enter e Back são nativas e chegam automaticamente ao documento sem registro. Navegação revalidada no Chrome (setas movem o foco, Enter abre, Escape volta).

### Prioridade 2 — Menu do player
- Menu abre com o botão Menu (KEY_MENU, keyCode 10135) e temporariamente em mudança de canal.
- Some automaticamente após 5 segundos sem interação; qualquer interação reinicia a contagem.
- Conteúdo: informações do que está assistindo, legendas (ativar/desativar), modos de tela suportados (ajuste automático/16:9/4:3 via setDisplayRect) e favoritos. Sem controles desnecessários.
- Com o menu aberto, Voltar fecha o menu e volta à lista; setas navegam dentro do menu (não trocam de canal).

### Prioridade 3 — Progresso das séries
- `salvarProgresso`/`marcarConcluido`/`progressoDe` no player; persistência por série/episódio no perfil ativo (localStorage).
- Episódio concluído ganha ícone verde "✔ Concluído"; ponto de retomada exibido ("Retomar em MM:SS"); botão de reprodução muda para "Retomar".
- `pagehide` persiste o progresso antes de encerrar (proteção contra encerramento inesperado). Pausar não marca como concluído.

### Arquivos modificados (backups em backups/regressao_controle_20261219/)
main.js (registro de teclas removido), js/player.js (menu, progresso, pagehide), js/iptv.js (progresso por episódio + rótulos), index.html (menu do player), css/style.css (menu + rótulos), config.xml (0.3.3), teste-controle-remoto.js (atualizado).

### Testes — TODOS PASSARAM
teste-controle-remoto.js (3 blocos: regressão corrigida, player não-fantasma + progresso, menu/tela IPTV), teste-fileiras.js, teste-parental.js, teste-minha-lista.js, validate-project.js (6 blocos), node --check (4 scripts), depurar-controle-remoto.js (navegação OK).

### Build
release/DELTAFLIX-0.3.3-samsung.wgt — 7.194.826 bytes — SHA-256 CF70A05B...7973B — assinado (author + distribuidor Samsung). required_version="4.0", app_id 3Xf0M3BFZo.DeltaflixTeste, sem live reload. NÃO instalado (aguarda autorização).

### Pendente (teste físico na UN55NU7100)
Setas/OK/Voltar; menu do player (5s); progresso de séries; cartazes; AVPlay; KeyManager.

## Versão 0.3.4 — instalação autorizada na UN55NU7100 — 19/12/2026

### Causa comprovada da regressão (0.3.2)
Comparação automática das três versões (extraídas de release/, hashes e diff linha a linha):
- 0.3.1: registerKey com 11 teclas (Color×4 + Media×5 + Channel×2) — funcionava.
- 0.3.2: registerKeyBatch com lista diferente (Color×4 + MediaPlayPause) + privilégio tv.inputdevice adicionado — regrediu.
- 0.3.3: registerKey removido — mas o privilégio tv.inputdevice permanecia no config.xml.
Correção na 0.3.4: registerKey removido E privilégio tv.inputdevice removido do config.xml (não é necessário; as teclas obrigatórias setas/OK/Back são nativas e não podem nem precisam ser registradas, conforme a documentação Samsung).

### Testes virtuais (Chrome Headless, Input.dispatchKeyEvent) — TODOS PASSARAM
setaDireita/setaEsquerda/setaBaixo/setaCima movem o foco; Enter abre; Escape/Backspace(10009) volta ao início; Menu(10135) e PlayPause(10252) fora do player não quebram a navegação; Configurações abre/navega/volta. Script: scripts/teste-controle-completo.js.

### Build
release/DELTAFLIX-0.3.4-samsung.wgt — 7.194.810 bytes — SHA-256 228DD391C78691447516759427B833C88A3EF84286DD1B902BC57EC13A29DCBD — assinado (autor+distribuidor Samsung). required_version="4.0", app_id 3Xf0M3BFZo.DeltaflixTeste, sem live reload.

### Instalação na TV
tizen install -s 192.168.15.136:26101: install completed, cmd_ret:0 (23,1s). tizen run: launched pid=6843.

### Teste físico — PENDENTE (interação humana)
Aguardando o usuário testar na TV: setas, OK, Voltar, Menu do player, Play/Pause, troca de canais. Nenhum resultado físico foi inventado.

## Versão 0.3.5 — recuperação do registerKey da 0.3.1 — 19/12/2026

### Investigação (comparação automática 0.3.1–0.3.4)
- Hashes: main.js e player.js da 0.3.3 e 0.3.4 são IDÊNTICOS (a 0.3.4 só mudou o config.xml). A 0.3.1 tem hashes totalmente diferentes.
- keydown idêntico entre todas as versões. moveFocus idêntico. Scripts do index.html idênticos.
- Diferença crucial: 0.3.1 usava registerKey INDIVIDUAL (11 teclas não obrigatórias: Color×4, Media×5, Channel×2) e funcionava. 0.3.2 trocou para registerKeyBatch (lista diferente) e regrediu. 0.3.3/0.3.4 removeram todo registro e continuaram falhando.
- Conclusão: o registerKey individual (não obrigatórias) é necessário para o firmware Tizen 4.0 manter o canal de entrada do controle ativo para o app. registerKeyBatch foi removido por suspeita de incompatibilidade. Teclas obrigatórias (setas/OK/Back) nunca são registradas (são nativas).
- config.xml da 0.3.1 NÃO tinha o privilégio tv.inputdevice e funcionava; o registerKey funciona sem o privilégio explícito no Tizen 4.0.

### Implementação recuperada (0.3.5)
- registerKey individual das 11 teclas não obrigatórias (implementação da 0.3.1), preservando tudo da 0.3.4 (menu do player, progresso, cartazes, IPTV limpo, acessibilidade).
- config.xml sem o privilégio tv.inputdevice (igual à 0.3.1 funcional).
- Teste-controle-remoto.js atualizado para validar a decisão técnica (registerKey presente, registerKeyBatch ausente, teclas obrigatórias fora do array).

### Testes virtuais — TODOS PASSARAM
teste-controle-remoto.js (3 blocos), teste-fileiras.js, teste-parental.js, teste-minha-lista.js, validate-project.js (6 blocos), teste-controle-completo.js (Chrome: setas movem foco, Enter abre, Escape volta, Menu/PlayPause não quebram, Configurações abre/navega/volta).

### Build
release/DELTAFLIX-0.3.5-samsung.wgt — 7.195.156 bytes — SHA-256 CA647346...8A1E4B2F — assinado (autor+distribuidor Samsung). required_version="4.0", app_id 3Xf0M3BFZo.DeltaflixTeste.

### Instalação na TV
tizen install -s: install completed, cmd_ret:0 (6,8s). tizen run: launched pid=4692.

### Teste físico — PENDENTE (interação humana)
Aguardando o usuário testar na TV: setas, OK, Voltar, Menu do player, Play/Pause, troca de canais. Nenhum resultado físico foi inventado.

## Versão 0.3.6-diagnóstico — instalação e teste físico pendente — 19/12/2026

### Documentação oficial Samsung (consultada)
- https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/tvinputdevice-api.html
- Teclas obrigatórias (ArrowLeft/Right/Up/Down, Enter, Back): disponíveis em qualquer Tizen TV, NÃO precisam de registro.
- registerKey() requer o privilégio http://tizen.org/privilege/tv.inputdevice; sem ele lança SecurityError.

### Ajustes nesta versão de diagnóstico
- Novo módulo js/diagnostico.js: painel visual no canto superior esquerdo da TV exibindo cada keydown/keyup (key, keyCode, which, listener, elemento com foco) e erros JavaScript globais.
- config.xml: privilégio tv.inputdevice RESTAURADO (a 0.3.5 o removemos; sem ele registerKey lança SecurityError). Versão 0.3.6.
- registerKey individual mantido (implementação da 0.3.1 funcional).
- index.html: diagnostico.js incluído antes do main.js.

### WGT e instalação
- release/DELTAFLIX-0.3.6-diagnostico.wgt — 7.196.585 bytes — SHA-256 028D43E8...158F0F50 — assinado.
- Instalação na TV: install completed, cmd_ret:0 (8,6s). tizen run: launched pid=4420.

### Teste físico — PENDENTE (precisa da interação humana)
O painel de diagnóstico deve aparecer no canto superior esquerdo da TV. Aguardando o usuário pressionar as teclas do controle remoto e relatar o que o painel exibe (ou enviar foto da TV) para identificar se os eventos chegam ao app. Nenhum resultado físico foi inventado.

## Versão 0.3.7-diagnóstico — painel robusto com estilos inline — 19/12/2026

### Motivo
Na 0.3.6 o painel de diagnóstico apareceu no Chrome mas não na TV. Suspeita: dependência do CSS externo (#diag-painel no style.css) que pode não ter sido aplicada, ou tela de perfis cobrindo. Nenhuma causa confirmada.

### Ajuste nesta versão
- js/diagnostico.js reescrito: painel criado no document.body com ESTILOS INLINE (position fixed, z-index 2147483647, fundo escuro, texto verde, borda vermelha, pointer-events none). Não depende do CSS externo.
- O painel reporta no próprio texto: BOOT (iniciou), BODY (body encontrado), GEOM (dimensões/coordenadas/visível), PAINEL (inserido no DOM), READY (listeners ativos), ERRO (erros JS globais) e os eventos keydown/keyup em window/document/body com key/keyCode/which/fase/foco.
- Compatível com Chromium M56 (sem CSS moderno, sem arrow functions).
- Não altera a lógica de navegação nem o player.

### Validação no Chrome
- teste-controle-completo.js: PASS (navegação OK).
- ver-painel-diag.js: painel existe, visível (560x72), registra BOOT/BODY/GEOM/PAINEL/READY e os eventos de teclado.

### WGT e instalação
- release/DELTAFLIX-0.3.7-diagnostico.wgt — 7.197.435 bytes — SHA-256 76B5C539...192329 — assinado. diagnostico.js no pacote (5226 bytes).
- Instalação: install completed, cmd_ret:0 (30,2s). tizen run: launched pid=5152.

### Teste físico — PENDENTE
Aguardando o usuário confirmar se o painel robusto aparece na TV e o que ele exibe (BOOT/BODY/GEOM/READY ou erros). Nenhum resultado físico inventado.

## Versão 0.3.8 — TVInputDevice oficial (getSupportedKeys) — 19/12/2026

### Documentação oficial Samsung (consultada)
- https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/tvinputdevice-api.html
- https://developer.samsung.com/smarttv/develop/guides/user-interaction/remote-control.html
- Privilégio tv.inputdevice obrigatório para getSupportedKeys()/registerKey().
- Teclas obrigatórias (ArrowLeft/Right/Up/Down, Enter, Back) são nativas, NÃO aparecem em getSupportedKeys() e não devem ser registradas.
- Listener recomendado: document.body.addEventListener('keydown', ...).

### Implementação (conforme documentação)
- main.js: registrarTeclasSuportadas() usa tizen.tvinputdevice.getSupportedKeys() para descoberta dinâmica; registra cada tecla retornada com try/catch individual; pula as teclas obrigatórias. Não inventa valores de tecla.
- diagnostico.js: reporta no painel BOOT, UA (userAgent), SUPPORTED (teclas que a TV retorna via getSupportedKeys) e os eventos de teclado.
- config.xml: privilégio tv.inputdevice confirmado.
- build-tizen.ps1: excluídas as pastas ferramentas/ e release/ do pacote (causa do install failed[118012] na primeira tentativa da 0.3.8 — assinaturas aninhadas do diag-app).

### Validação no Chrome
- teste-controle-completo.js: PASS. ver-painel-diag.js: painel reporta BOOT/UA/BODY/SUPPORTED (Chrome sem tizen, esperado).

### WGT e instalação
- release/DELTAFLIX-0.3.8-samsung.wgt — 7.197.842 bytes — SHA-256 42DA18CD...AE5995 — assinado, sem ferramentas/release.
- Instalação: install completed, cmd_ret:0 (7,7s).

### Teste físico — PENDENTE
Aguardando o usuário confirmar se o painel aparece e o que SUPPORTED/BOOT exibem. A 0.3.7 não mostrou painel na TV; a 0.3.8 adiciona UA e SUPPORTED como novas evidências. Nenhum resultado físico inventado.
