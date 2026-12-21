# Catálogo IPTV

## Fonte e limitações dos formatos

- Xtream usa endpoints compatíveis do `player_api.php`: `get_live_categories`/`get_live_streams`, `get_vod_categories`/`get_vod_streams`, `get_series_categories`/`get_series`; detalhes de filme e episódios são pedidos sob demanda por `get_vod_info` e `get_series_info`.
- A API Xtream é implementada por provedores diferentes e os campos/ações podem variar. Endpoints VOD são opcionais: falha em VOD/séries é informada sem interromper TV ao vivo. Campos vazios não são completados por suposição.
- M3U é tratado como a lista de itens `#EXTINF` fornecida. O parser usa nome, `tvg-id`, `tvg-logo` e `group-title`; não inventa uma divisão de filmes/séries quando o formato/provedor não a identifica. Uma URL M3U pode representar canais ao vivo; metadados VOD não são garantidos.

## Organização e reprodução

- Filmes e séries ficam em áreas separadas dentro da configuração IPTV. Cada área tem paginação, capas remotas quando fornecidas pelo servidor, detalhes com metadados presentes e favoritos isolados por perfil.
- Gêneros são extraídos somente dos campos `genre` da fonte. A categoria de distribuição é mostrada como categoria do provedor e não é promovida a gênero. Vários gêneros reconhecidos geram mais de um filtro. Texto livre não reconhecido é agrupado em “Outros gêneros identificados”; metadado ausente é mostrado como “Gênero não informado”.
- “Lançamentos” inclui apenas entradas com campo `added` numérico válido nos últimos 180 dias; ordenação usa a data recebida do provedor. Não é uma verificação independente da data de estreia.
- Séries carregam temporadas e episódios ao abrir o detalhe; URLs de reprodução são montadas apenas em memória. Player reutiliza o AVPlay atual e informa o tipo de conteúdo. Canais M3U restaurados offline ficam visíveis sem URL de reprodução, pois URLs e credenciais não são gravadas no cache.
- A grade de cartazes usa Flexbox e paginação de 60 itens para limitar DOM/imagens por vez; não depende de CSS Grid ou `aspect-ratio`. O JavaScript mantém sintaxe ES5 para o Web Engine Chromium M56 documentado em Tizen 4.0.
- O cache inclui nomes, IDs, categorias e metadados sem URL de stream/credenciais. Metadados de episódios só são persistidos depois de consultar o detalhe da série. Se o limite de armazenamento do Web Storage for excedido, a gravação falha e mantém o cache anterior; isso precisa ser medido com a lista real na TV.

## Validação

`node scripts/validate-project.js` executa fixtures locais de Xtream, cache e XMLTV. Fixtures não validam os endpoints do provedor real, compatibilidade de codecs, KeyManager, AVPlay, controle remoto ou comportamento na Samsung UN55NU7100.

Referências de consulta não oficiais: [índice de endpoints Xtream Codes](https://github.com/worldofiptvcom/xtream-codes-api-documentation/blob/master/ENDPOINT_REFERENCE.md). A API não tem garantia de uniformidade entre serviços; validar com uma conta autorizada é obrigatório. Para o runtime-alvo, a tabela Samsung identifica Tizen 4.0 (TVs 2018) com Chromium M56: [Web Engine Specifications](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html).
