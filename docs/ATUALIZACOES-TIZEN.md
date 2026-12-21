# Atualizações no Samsung Tizen 4.0

A auditoria do código atual não encontrou cliente de atualização, tela de versão disponível nem endpoint de manifesto. O relatório Etapa 10 também dizia que updater e Release não estavam implementados. A intenção da etapa não equivale a uma implementação existente; por isso não foi criado um cliente paralelo que prometa instalar o app.

O fluxo automático local agora pode validar, compilar e assinar um WGT em runner configurado. O workflow prepara uma Release somente após acionamento manual explícito. O DELTAFLIX ainda não tem como consultar uma Release privada diretamente da TV: credenciais GitHub dentro do aplicativo seriam extraíveis e não são uma opção segura. Um feed público ou backend autenticado exigiria escolha e configuração do proprietário.

Para sideload/teste, a instalação passa pelo fluxo de desenvolvimento Tizen/SDB. A FAQ da Samsung informa que um update de teste pelo Tizen Studio pode desinstalar a versão anterior e apagar o Web Storage; não se deve prometer preservação nesses testes. Atualização distribuída assinada pode seguir outro fluxo, mas deve manter o mesmo application/package ID e certificado e precisa ser comprovada no modelo alvo. Não há instalação silenciosa pelo DELTAFLIX aprovada ou validada.

Fontes Samsung: [CLI de build, assinatura e instalação](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html), [dados e atualizações de apps](https://developer.samsung.com/smarttv/develop/faq/data-and-file-handling.html), [instalação de aplicações](https://developer.samsung.com/smarttv/develop/faq/application-installation.html).
