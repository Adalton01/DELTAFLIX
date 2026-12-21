# Primeiro teste na Samsung UN55NU7100

## 1. Habilitar o modo de desenvolvedor

1. Ligue a TV e abra **APPS**.
2. Com o controle remoto, digite `12345` para abrir a configuração de Developer Mode.
3. Ative **Developer Mode** e informe o IPv4 deste computador (descubra com `ipconfig`, no adaptador conectado à mesma rede da TV).
4. Confirme e reinicie a TV. Se o reinício normal não aplicar a configuração, desligue e religue a alimentação conforme a orientação Samsung para o Developer Mode.
5. Anote o endereço IP da TV em **Configurações > Geral > Rede > Status da Rede**. Não envie senha, certificado nem credenciais IPTV.

## 2. Conectar SDB/Tizen Studio

Com TV e computador na mesma rede, abra **Tizen Studio > Tools > Device Manager > Remote Device Manager**, adicione o IP atual da TV e ative a conexão. Nesta instalação, os executáveis estão em `C:\tizen-studio\tools\sdb.exe` e `C:\tizen-studio\tools\ide\bin\tizen.bat`; o diretório ainda não está no PATH. No PowerShell, se necessário, execute `& 'C:\tizen-studio\tools\sdb.exe' start-server`, depois `& 'C:\tizen-studio\tools\sdb.exe' connect <IP-DA-TV>` e `& 'C:\tizen-studio\tools\sdb.exe' devices`. Na sessão atual, o SDB criou um processo com escuta local na porta 26099, mas os comandos do cliente continuaram retornando “Server is not running”. Nenhum dispositivo aparece e nenhum processo foi encerrado. Se o Device Manager também falhar, pare e informe a mensagem apresentada antes de alterar o ambiente.

## 3. Criar certificado de teste

É necessária a Samsung Certificate Extension, conta Samsung Developer e identificação DUID da TV. Em **Tools > Certificate Manager**, crie perfil **Samsung > TV**, crie/importa certificado de autor e registre o certificado distribuidor para o dispositivo. Anote apenas o nome do perfil local para configurar `DELTAFLIX_TIZEN_PROFILE`; não copie chaves/senhas para o repositório. A consulta local desta sessão confirmou zero perfis e nenhum certificado foi criado.

## 4. Build e validação

O build de preparação usa a CLI instalada em `C:\tizen-studio\tools\ide\bin\tizen.bat` mesmo sem PATH. O build assinado deve executar validação, `build-web`, `tizen package -t wgt -s <perfil>` e inspeção do WGT. A CLI ainda registra erro de acesso ao arquivo `C:\tizen-studio-data\cli\logs\cli.log`, apesar das ACLs atuais mostrarem permissões herdadas para usuários autenticados; não alteramos ACLs. Se o build reportar erro ou código diferente de zero, não ignore a falha. Antes de instalar, faça backup/exportação dos dados acessíveis e avalie com cuidado: substituir/sideload pode apagar Web Storage, inclusive perfis, favoritos, histórico, preferências e catálogo em cache. A configuração IPTV anterior não está disponível para recuperação. Não instale se houver dados que precisem ser preservados e não possam ser recuperados; a instalação exige autorização explícita após esse risco ser explicado.

## 5. Matriz inicial na TV

- Abrir a aplicação e confirmar o perfil DALTON, navegação pelo controle e áreas seguras 16:9.
- Configurar uma conta IPTV autorizada diretamente na TV. Confirmar KeyManager sem mostrar credenciais no relatório.
- Conferir quantidade/categorias de canais, filmes e séries contra o provedor; testar detalhe, capa, gênero e lançamento somente quando a fonte fornecer os campos.
- Testar canal ao vivo, filme e episódio usando formatos suportados pela UN55NU7100; observar pause/resume, zapping, erros e saída do player.
- Testar legenda desligada por padrão, ativação explícita, faixa interna e arquivo externo SAMI/TTML autorizado.
- Desconectar rede e reabrir: verificar cache, perfis, favoritos, histórico, EPG e mensagem de estado.
- Verificar as telas/temas e capturar fotos ou screenshots reais do televisor para registrar cortes/alinhamento. Captura de navegador não vale como validação física.
- Navegar por **Tela principal > Configurações > Controle parental**; confirmar o PIN, testar o bloqueio global e selecionar cada perfil para conferir o estado **Adulto: Permitido/Bloqueado** e a restrição infantil.
- Na tela principal, testar setas visuais, setas do controle, foco entre fileiras, primeiro/último card e retorno do detalhe ao mesmo card. Registrar qualquer card cortado com foto da TV.

Fontes oficiais: [ativar Developer Mode e conectar TV](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html), [criar certificados](https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode/creating-certificates.html), [FAQ Samsung de conexão e SDB](https://developer.samsung.com/faq?ct=CT011000).
