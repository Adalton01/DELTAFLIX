# DELTAFLIX — Etapa 10: player, persistência e atualização

## Estado geral

Etapa parcialmente implementada. O código local recebeu o player AVPlay, a importação XMLTV e uma persistência segura para cache consultável offline. As integrações que precisam da lista/conta real, da UN55NU7100 ou de repositório/certificado de release não puderam ser verificadas nem concluídas neste ambiente. Nenhum dado IPTV ou credencial foi inventado.

## Backup e dados de origem

Backup integral feito antes das alterações: `versoes/DeltaflixTeste-Etapa9-backup/` (89 arquivos, 7.216.352 bytes).

A configuração atual e o arquivo de lista não foram encontrados no projeto. O usuário confirmou que não tem acesso a eles e que a importação histórica de 2.163 canais e 40 categorias não foi confirmada como persistida. Esses totais são informação histórica do proprietário, não dados recuperados nesta execução. Nenhum cadastro foi recriado e nenhum conteúdo foi apresentado como recuperado.

## Implementado

- Widget atualizado para versão `0.3.0`; ID da aplicação, package ID e plataforma `tv-samsung-4.0` foram mantidos. Declarado o privilégio de Internet para as chamadas HTTP.
- Reconexão automática ao iniciar ou selecionar o perfil inicial quando existe configuração no KeyManager. A opção explícita **Desconectar** interrompe solicitações e reprodução, mantém a configuração e a lista e grava apenas uma preferência booleana para não reconectar automaticamente até o usuário conectar novamente.
- Credenciais continuam somente no KeyManager. O app nunca as grava em localStorage. O KeyManager está documentado desde Tizen 2.4; o privilégio `keymanager` não deve ser declarado desde Tizen 3.0. A disponibilidade e preservação reais na TV precisam de teste físico: [Samsung KeyManager API](https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/keymanager-api.html).
- Categorias, IDs e nomes de canais são guardados em cache local para consulta offline. O cache exclui URLs de stream, logos remotos e credenciais. Ao reconectar, a lista é substituída por uma importação nova, sem anexar duplicatas. Se a conexão falhar, o cache anterior fica disponível. Canais offline não reproduzem até reconectar, pois seus URLs não são persistidos.
- A tela separa **Desconectar** de **Desconectar e remover lista**. A segunda ação abre uma confirmação explícita e remove a configuração protegida, o cache e favoritos/histórico IPTV dos perfis. **Excluir configuração** remove apenas as credenciais e preserva a lista.
- Favoritos e histórico (últimos 50 canais) usam identificadores estáveis dentro dos dados de cada perfil. Foi acrescentada migração defensiva para perfis antigos sem o objeto `preferencias`.
- Criado o player em tela cheia via `webapis.avplay`: abertura do canal, `prepareAsync`, estados de carregamento/erro, troca por setas, retorno à lista, fechamento ao trocar de canal e cancelamento de callbacks/requisições antigas. Samsung documenta a sequência de AVPlay e `setDisplayRect` relativo à tela de 1920×1080: [AVPlay API](https://developer.samsung.com/smarttv/develop/api-references/samsung-product-api-references/avplay-api.html), [guia AVPlay](https://developer.samsung.com/smarttv/develop/guides/multimedia/media-playback/using-avplay.html).
- EPG XMLTV: importação via URL configurada, associação por ID `tvg-id`/`epg_channel_id`, programa atual/próximo, horários com offset convertidos para o fuso local da TV e cache somente dos dois programas por canal. XML inválido, ausência de programação, CORS e XML acima de 12 MiB são tratados sem remover a lista.
- Os 18 IDs atuais de avatar agora apontam para ilustrações SVG locais originais, sem glifos emoji ou texto dentro das imagens. Cada arquivo mede 128×128; o fallback local também é SVG. A troca mantém os IDs existentes e, portanto, as referências de perfil. O gerador das artes está em `tools/generate-avatar-assets.js`; os PNGs antigos permanecem no diretório, mas não são usados pela galeria.

## Não concluído ou sem validação

- A conta e a lista IPTV reais continuam ausentes. Não foram importados canais nesta execução; não se pode afirmar que os 2.163 canais/40 categorias foram preservados. A reconexão real e a reprodução em canal real permanecem pendentes.
- AVPlay foi implementado, mas não executado no televisor. O teste AVPlay, codecs, navegação real do controle e KeyManager na UN55NU7100 não estão aprovados.
- O catálogo IPTV continua limitado a TV ao vivo. Separação automática de filmes/séries, classificação por gênero, lançamentos, enriquecimento externo confiável, cartazes e detalhes não foram ligados: o provedor e seus metadados não estão disponíveis para validar os formatos e evitar dados falsos.
- A galeria tem 18 avatares, não 200. Ela substitui os ativos emoji por ilustrações originais e mantém seleção por perfil; não foi ampliada a 200.
- A auditoria visual completa de todas as telas e temas não foi feita. SDB iniciou sem dispositivo disponível, a tentativa de conexão à TV `192.168.15.136:26101` falhou e o Tizen CLI falhou ao abrir `C:\tizen-studio-data\cli\logs\cli.log` por acesso negado. Não há capturas Tizen reais; nenhuma captura foi fabricada.
- Existe Tizen 4.0 no SDK, mas há zero perfis de certificado configurados. Não foi gerado nem assinado `.wgt`.
- Não foi criado GitHub Actions, Release ou updater remoto. A raiz Git atual é `C:\Users\Dalton\Desktop`, cujo `origin` é o repositório `Adalton01/qa-lab`, não um repositório Deltaflix. Alterar os workflows/Release ali afetaria o projeto QA Lab. Falta localizar/configurar o repositório Deltaflix e um perfil/certificado autorizado.
- A plataforma preserva local Web Storage em atualizações distribuídas, mas o FAQ Samsung alerta que uma atualização de teste pelo Tizen Studio desinstala o build anterior e apaga esse armazenamento. `.wgt` não pode ser instalado pela USB em TV de consumidor; a instalação de teste depende do fluxo Tizen Studio/Developer Mode. Portanto não foi implementada instalação silenciosa pelo próprio app. Fontes: [persistência e atualização de dados](https://developer.samsung.com/smarttv/develop/faq/data-and-file-handling.html), [instalação de aplicações](https://developer.samsung.com/smarttv/develop/faq/application-installation.html).

## Testes executados

- `node --check` passou em todos os JavaScripts do app, dos testes e do gerador de avatar; o código em tempo de execução mantém sintaxe ES5.
- `node testes/etapa9_validacao/teste-iptv.js` passou: KeyManager simulado, cache sem URL/credencial, restauração, desconexão que preserva a lista, remoção confirmada, validação e falha de rede simulada.
- `node testes/etapa10_validacao/teste-epg.js` passou: mapeamento XMLTV, atual/próximo, offset UTC e XML inválido usando um adaptador de DOMParser de fixture.
- Verificação estática passou: 18 IDs e arquivos ativos, 19 SVGs únicos de 128×128 (inclui fallback), XML do widget bem formado e ausência do texto repetido `imageimageimage` nos arquivos de interface.
- Os testes são locais/simulados. Nenhum teste de navegador em Tizen, emulador, TV, provedor real, instalação, WGT ou GitHub foi aprovado nesta execução.

## Arquivos alterados/criados

- `prototipos/DeltaflixTeste/config.xml`
- `prototipos/DeltaflixTeste/index.html`
- `prototipos/DeltaflixTeste/main.js`
- `prototipos/DeltaflixTeste/css/style.css`
- `prototipos/DeltaflixTeste/js/iptv.js`
- `prototipos/DeltaflixTeste/js/epg.js` (novo)
- `prototipos/DeltaflixTeste/js/player.js` (novo)
- `prototipos/DeltaflixTeste/js/perfis.js`
- `prototipos/DeltaflixTeste/img/avatares/*.svg` (18 ativos e fallback atualizados)
- `tools/generate-avatar-assets.js` (novo)
- `testes/etapa9_validacao/teste-iptv.js`
- `testes/etapa10_validacao/teste-epg.js` (novo)
- `testes/etapa10_validacao/LEIA-ME.md` (novo)

A Etapa 10 para aqui e aguarda aprovação antes de qualquer etapa seguinte.
