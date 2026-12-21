# Tamanho do DELTAFLIX e recursos da TV

Medições locais em 18/12/2026, antes da recompressão de imagens:

| Medida | Resultado | Observação |
|---|---:|---|
| Workspace `Deltaflix` inteiro | 54.203.483 bytes (~51,7 MiB) antes dos artefatos de build temporários | Inclui cópias, documentação, testes e backups; não é o aplicativo instalado. |
| Projeto original `prototipos/DeltaflixTeste` | 7.266.482 bytes, 92 arquivos | Contém `.buildResult` e projeto aninhado antigos/duplicados. |
| Arquivos rastreados do clone | 7.045.617 bytes, 86 arquivos | Inclui testes e documentação; o repositório Git em si é adicional. |
| Payload Tizen limpo gerado pelo CLI com exclusões | 6.942.671 bytes, 55 arquivos (verificação final desta continuação) | Inclui somente recursos/runtime da aplicação; não inclui `.git`, testes, documentos, backups, ferramentas ou PNGs de avatar legados. A execução terminou `BUILD SUCCESSFUL`, mas o CLI também imprimiu erro de permissão no log. |
| Estimativa ZIP/Deflate anterior do payload | 6.656.836 bytes (~6,35 MiB) | Simulação local anterior; **não é um WGT** e não foi repetida com o payload desta execução. Assinatura e metadados finais alteram o tamanho. |
| WGT assinado final | Indisponível | Não há perfil de certificado local (zero perfis configurados); nenhum pacote foi assinado. |

Na medição final desta continuação, a pasta do clone tem 7.313.668 bytes em 105 arquivos, sem `.git` e sem os diretórios de build; inclui o backup pontual de código. O tamanho de workspace e os dados do projeto original na tabela são medições da auditoria anterior e não representam uma nova medição nesta continuação.

Os arquivos de fundo são o maior componente: 24 JPEGs, 6.614.449 bytes; no payload representam cerca de 96% dos bytes. Estão entre 87 KB e 655 KB, com dimensões de 1600 px de largura. Recompressão exploratória com GDI+ em qualidade 82 aumentou o total (6.815.095 bytes); reduzir para qualidade 62 ainda resultou em 5.415.518 bytes e poderia degradar os fundos. As imagens foram preservadas sem regravação. Os PNGs antigos de avatar não são usados e o build os exclui; os 19 SVGs ativos/fallback ocupam 27.360 bytes.

A Samsung recomenda, como metas de otimização não mandatórias, até 5 MB de memória de instalação e até 20 MB de dados. O payload estimado excede a meta de instalação em aproximadamente 1,4 MB; isso não é um limite rígido de instalação. A documentação de recursos lista limites gerais de 380 MB para UHD e 300 MB para FHD; apps em teste pelo Tizen Studio podem ter limite de 120 MB. Esses números não substituem a medição do modelo/firmware da TV. O espaço livre real da UN55NU7100 não foi consultado.

O catálogo de 2.163 canais/40 categorias não está disponível para dimensionar cache IPTV real. A estimativa de dados EPG/cache fica pendente até haver lista autorizada e medição. Samsung recomenda Web Storage para dados abaixo de 5 MB; acima disso, avaliar Filesystem API e limites de flash. Não há cópias offline de stream nem mídia completa no catálogo atual.

Fontes Samsung: [gestão de memória/flash em TVs](https://developer.samsung.com/smarttv/develop/ai-tv-platform-standards/hw-resource-management.html), [otimização de armazenamento Web](https://developer.samsung.com/smarttv/develop/guides/web-app-flash-storage-optimization-guide.html), [otimização de memória Web](https://developer.samsung.com/smarttv/develop/guides/web-app-memory-optimization-guide.html), [especificação oficial do UN55NU7100](https://image-us.samsung.com/SamsungUS/home/televisions-and-home-theater/tvs/uhd-tv/nu7100/NU7100_TV_Spec_Sheet_Final.pdf).
