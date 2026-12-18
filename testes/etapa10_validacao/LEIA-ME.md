# Validação da Etapa 10

Execute na raiz do projeto:

```text
node testes/etapa9_validacao/teste-iptv.js
node testes/etapa10_validacao/teste-epg.js
```

O primeiro teste usa um KeyManager e rede simulados. Ele verifica que o cache não contém URLs de stream ou senha, que a lista pode ser restaurada, que desconectar a preserva e que a remoção confirmada a apaga.

O segundo testa a lógica de fuso/seleção XMLTV com um adaptador de DOMParser de fixture. Não valida o parser nativo do Chromium Tizen nem uma URL EPG real.

Não há capturas de tela nesta pasta. A TV não foi encontrada pelo SDB e não respondeu ao endpoint de conexão anotado em diagnóstico anterior. AVPlay, KeyManager e aparência Tizen 4.0 permanecem sem teste real.
