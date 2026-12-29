# Deltaflix â€” build do WGT leve (Hosted Web App) fora da pasta de origem.
# Empacota SOMENTE icon.png + config.xml wrapper, injeta o IP da LAN como
# DFLIX_SERVIDOR_PADRAO e assina com o perfil DeltaflixSamsung.
# O resultado fica em out_wgt\DELTAFLIX.wgt (pasta FORA do projeto servido),
# evitando download failed[16] por pacote inchado/aninhado.
# Uso:
#   powershell -ExecutionPolicy Bypass -File scripts\build-lan.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\build-lan.ps1 -Servidor http://192.168.15.12:8080
#   powershell -ExecutionPolicy Bypass -File scripts\build-lan.ps1 -SemAssinatura
param(
  [string]$Servidor = '',
  [string]$CertificateProfile = 'DeltaflixSamsung',
  [switch]$SemAssinatura
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

# --- 1. Descobre o IP da LAN automaticamente (se nÃ£o informado) -------------
if (-not $Servidor) {
  $ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' } |
    Select-Object -First 1).IPAddress
  if (-not $ip) { throw 'Nao foi possivel detectar o IP da LAN. Informe -Servidor http://IP:PORTA.' }
  $Servidor = "http://{0}:8080" -f $ip
}
$Servidor = $Servidor.TrimEnd('/')
if ($Servidor -notmatch '^https?://') { throw 'Servidor deve comecar com http:// ou https://' }
Write-Output ("Servidor configurado no wrapper: {0}" -f $Servidor)

# --- 2. Monta a pasta de staging FORA da raiz servida -----------------------
$staging = Join-Path $env:TEMP ('deltaflix-wgt-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $staging | Out-Null

Copy-Item -LiteralPath (Join-Path $repo 'icon.png') -Destination (Join-Path $staging 'icon.png') -Force

# config.xml do wrapper: mesmo app_id (3Xf0M3BFZo.DeltaflixTeste) para
# ATUALIZAR o app instalado sem desinstalar (preserva dados na TV).
$configXml = @'
<?xml version="1.0" encoding="UTF-8"?>
<widget xmlns="http://www.w3.org/ns/widgets" xmlns:tizen="http://tizen.org/ns/widgets" id="http://yourdomain/Template01" version="0.3.1" viewmodes="maximized">
	<tizen:application id="3Xf0M3BFZo.DeltaflixTeste" package="3Xf0M3BFZo" required_version="4.0"/>
	<name>DELTAFLIX</name>
	<icon src="icon.png"/>
	<tizen:privilege name="http://tizen.org/privilege/application.launch"/>
	<tizen:privilege name="http://tizen.org/privilege/internet"/>
	<tizen:privilege name="http://tizen.org/privilege/download"/>
	<tizen:privilege name="http://tizen.org/privilege/filesystem.read"/>
	<tizen:privilege name="http://tizen.org/privilege/tv.inputdevice"/>
	<content src="index.html"/>
	<access origin="*" subdomains="true"/>
	<tizen:allow-navigation>*</tizen:allow-navigation>
	<feature name="http://tizen.org/feature/screen.size.normal.1080.1920"/>
	<tizen:metadata key="http://samsung.com/tv/metadata/prelaunch.support" value="true"/>
	<tizen:profile name="tv"/>
	<tizen:setting background-support="disable" context-menu="enable" encryption="disable" hwkey-event="enable" install-location="auto" screen-orientation="landscape"/>
</widget>
'@
# VersÃ£o bumpa a cada build para o instalador aceitar substituiÃ§Ã£o.
$versao = (Get-Date -Format 'yyyyMMdd.HHmm')
$configXml = $configXml -replace 'version="0\.3\.1"', ('version="0.' + ([int]([DateTime]::Now.ToUniversalTime() - [datetime]'2026-01-01').TotalDays) + '.' + $versao.Substring(0, 4) + '.' + $versao.Substring(5) + '"')
Set-Content -LiteralPath (Join-Path $staging 'config.xml') -Value $configXml -Encoding UTF8

# index.html do wrapper: redireciona para o servidor hospedado.
$indexHtml = @"
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<title>DELTAFLIX</title>
<style>html,body{margin:0;background:#090a0d;color:#fff;font-family:Arial,Helvetica,sans-serif;height:100%}
#df-carregando{display:flex;align-items:center;justify-content:center;flex-direction:column;height:100%;text-align:center}
#df-logo{font-size:64px;font-weight:800;letter-spacing:10px}
#df-logo b{color:#E50914}
#df-aviso{margin-top:24px;color:#ffb3ad;font-size:22px;max-width:80%;line-height:1.5}
#df-barra{width:0;height:4px;background:#E50914;border-radius:2px;margin-top:16px;animation:dfBar 2s ease-out infinite}
@keyframes dfBar{0%{width:0;opacity:0}40%{width:280px;opacity:1}100%{width:360px;opacity:0}}</style>
</head>
<body>
<div id="df-carregando">
  <div id="df-logo">DELTA<b>FLIX</b></div>
  <div id="df-barra"></div>
  <p id="df-aviso">Conectando ao servidor...</p>
</div>
<script>
(function () {
  var SERVIDOR = '$Servidor';
  var aviso = document.getElementById('df-aviso');
  var tentativas = 0;
  var MAX = 3;
  function abrir() {
    /* Cache-busting: o WebView do Tizen 4.0 guarda cache; o _cb garante
     * que o icone carregue a versao nova do servidor a cada abertura. */
    var cb = Date.now();
    window.location.replace(SERVIDOR + '/index.html?_cb=' + cb + '&wrapper=1');
  }
  function verificar() {
    tentativas += 1;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', SERVIDOR + '/index.html?_cb=' + Date.now(), true);
    xhr.timeout = 4000;
    xhr.onload = function () { abrir(); };
    xhr.onerror = xhr.ontimeout = function () {
      if (tentativas >= MAX) {
        aviso.textContent = 'Servidor offline: ' + SERVIDOR + '. Verifique o servidor (scripts\\servidor-lan.ps1) e a rede. Tentando abrir mesmo assimâ€¦';
        window.setTimeout(abrir, 250);
        return;
      }
      aviso.textContent = 'Servidor indisponivel (' + SERVIDOR + '). Nova tentativa (' + tentativas + '/' + MAX + ')â€¦';
      window.setTimeout(verificar, 150);
    };
    try { xhr.send(); } catch (e) { abrir(); }
  }
  window.setTimeout(verificar, 30);
})();
</script>
</body>
</html>
"@
Set-Content -LiteralPath (Join-Path $staging 'index.html') -Value $indexHtml -Encoding UTF8

Write-Output ("Staging: {0}" -f $staging)

# --- 3. Empacota --------------------------------------------------------------
$outWgt = Join-Path $repo 'out_wgt'
New-Item -ItemType Directory -Force -Path $outWgt | Out-Null

$tizen = $env:TIZEN_CLI
if (-not $tizen) {
  $installedTizen = Join-Path $env:SystemDrive 'tizen-studio\tools\ide\bin\tizen.bat'
  if (Test-Path -LiteralPath $installedTizen -PathType Leaf) { $tizen = $installedTizen }
}

if ($SemAssinatura) {
  $wgtTmp = Join-Path $staging 'DELTAFLIX.wgt'
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  if (Test-Path -LiteralPath $wgtTmp) { Remove-Item -LiteralPath $wgtTmp -Force }
  [System.IO.Compression.ZipFile]::CreateFromDirectory($staging, $wgtTmp)
}
else {
  if (-not $tizen) { throw 'Tizen CLI nao encontrado. Instale o Tizen Studio ou use -SemAssinatura.' }
  & $tizen package -t wgt -s $CertificateProfile -- $staging
  if ($LASTEXITCODE -ne 0) { throw "Tizen package falhou (codigo $LASTEXITCODE)." }
  $gerado = Get-ChildItem -LiteralPath $staging -Filter '*.wgt' -File
  if ($gerado.Count -ne 1) { throw ("Esperava 1 WGT assinado; encontrei {0}." -f $gerado.Count) }
  $wgtTmp = $gerado[0].FullName
}

$final = Join-Path $outWgt 'DELTAFLIX.wgt'
Copy-Item -LiteralPath $wgtTmp -Destination $final -Force
Remove-Item -LiteralPath $staging -Recurse -Force

$tamanho = (Get-Item $final).Length
$sha = New-Object System.Security.Cryptography.SHA256Managed
try {
  $fs = [System.IO.File]::OpenRead($final)
  $hashBytes = $sha.ComputeHash($fs)
  $fs.Close()
}
finally { $sha.Dispose() }
$hash = -join ($hashBytes | ForEach-Object { $_.ToString('X2') })
Write-Output ("WGT leve: {0}" -f $final)
Write-Output ("Tamanho: {0} bytes | SHA-256: {1}" -f $tamanho, $hash)
if ($tamanho -gt 500KB) { throw 'WGT acima de 500 KB - nao e o wrapper leve esperado. Abortando.' }
Write-Output 'Wrapper leve validado (< 500 KB).'


