# Automação de validação, build e release

## O que foi preparado

- `.github/workflows/validate.yml` executa verificações estáticas e os dois testes locais em push, pull request e acionamento manual.
- `.github/workflows/release.yml` só assina em runner Windows próprio rotulado `tizen-studio`. Um push em `main` gera o artefato, sem publicar Release.
- A publicação só pode acontecer pelo acionamento manual do workflow com `publish_release=true`. O job usa `GITHUB_TOKEN` com permissão `contents:write` apenas para criar a Release.
- `scripts/build-tizen.ps1` chama `tizen build-web` com exclusões explícitas e bloqueia o build se encontrar `.git`, testes ou ferramentas no payload. Depois exige um perfil de assinatura Tizen local e valida que saiu exatamente um `.wgt`.
- A versão vem de `config.xml`; as notas ficam em `CHANGELOG.md`. A versão não é incrementada automaticamente em cada commit: a versão só muda junto a uma decisão de release.

## Configuração única do proprietário

1. Reautenticar `gh` em uma sessão local autorizada e confirmar com `gh repo view Adalton01/DELTAFLIX --json isPrivate,url` que o repo existe e está privado. Não foi possível verificar isso nesta sessão.
2. No Tizen Studio instalado em um computador dedicado, instalar Web CLI e plataforma TV Samsung 4.0; criar um perfil de certificado compatível com o aparelho. O perfil precisa permanecer fora do checkout.
3. Registrar um runner próprio Windows para este repositório com os rótulos `self-hosted`, `Windows` e `tizen-studio`. Definir nele `TIZEN_CLI` para o `tizen.bat` instalado e a variável de repositório `DELTAFLIX_TIZEN_PROFILE` com o nome do perfil local.
4. Habilitar Actions no repositório privado. Limitar escrita do `GITHUB_TOKEN` ao job de publicação.
5. Para publicar, revisar o changelog, confirmar a versão de `config.xml` e acionar manualmente o workflow com `publish_release=true`.

Certificados e senhas de assinatura ficam no Certificate Manager/Tizen Studio do runner, nunca no checkout, artifact, log ou GitHub Actions Secrets. Se o runner for efêmero, será necessário um processo de importação de certificados em memória com secrets protegidos e validação do formato exportado; isso ainda não foi configurado.

## Limites conhecidos

- O repo remoto e as permissões de Actions ainda não foram verificados; nenhum workflow foi executado no GitHub.
- Este computador tem Tizen CLI 2.5.25, mas nenhum perfil de certificado e o caminho de log do CLI está inacessível. O build local do payload pode funcionar; o `.wgt` assinado não pode ser produzido aqui.
- O workflow não instala o app na TV e não publica em push de código. O build de release usa runner confiável apenas em `main`/acionamento manual, sem executar PRs não confiáveis nele.
- Não há serviço de atualização acessível pelo app. Um repositório privado não pode ser consultado pela TV sem um endpoint autenticado; embutir token no app seria inseguro. O job pode criar uma Release assinada, mas o fluxo manual de instalação pelo usuário ainda é necessário até existir endpoint aprovado e compatível.
