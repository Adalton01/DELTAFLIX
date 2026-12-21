# Changelog

## Unreleased

- Corrigido o cabeçalho responsivo para manter o nome do perfil visível e acessível.
- Acrescentados comandos de pausa e retomada ao player AVPlay.
- Integração Xtream para catálogo de filmes/séries, episódios sob demanda, filtros por metadados e cache offline sem URLs de stream/credenciais.
- M3U continua limitado ao conteúdo descrito pela playlist; nenhum gênero ou tipo VOD é inventado.
- Validação de extensão, tamanho e conteúdo textual para legendas externas; URLs não ficam gravadas nas preferências do perfil.
- Build Tizen com exclusões explícitas para `.git`, documentação, testes, backups e arquivos de avatar PNG legados.
- Criada validação local/CI e um fluxo opcional de release assinada, condicionado a perfil Tizen instalado e autorização manual.

O número da versão permanece `0.3.0` até validação em dispositivo e decisão de publicar.
