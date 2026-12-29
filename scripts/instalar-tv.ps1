# Deltaflix — instala/atualiza o WGT leve na Samsung UN55NU7100 via SDB/tizen CLI.
# Instalação por substituição (mesmo package id): os dados do app na TV
# (localStorage, perfis, favoritos) são preservados — NUNCA desinstala.
# Também limpa os temporários do instalador na TV antes de instalar, para
# evitar download failed[116] por espaço em sdk_tools/tmp.
# Uso:
#   powershell -ExecutionPolicy Bypass -File scripts\instalar-tv.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\instalar-tv.ps1 -Sdb '192.168.15.136:26101'
param(
    [string]$Wgt = '',
    [string]$Sdb = '',
    [switch]$SoLimpar,
    [switch]$Launch
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sdbExe = Join-Path $env:SystemDrive 'tizen-studio\tools\sdb.exe'
if (-not (Test-Path $sdbExe)) { throw "sdb.exe nao encontrado em $sdbExe." }
$tizen = Join-Path $env:SystemDrive 'tizen-studio\tools\ide\bin\tizen.bat'
if (-not (Test-Path $tizen)) { throw 'tizen.bat nao encontrado.' }

# --- Dispositivo -------------------------------------------------------------
if (-not $Sdb) {
    $lista = (& $sdbExe devices) | Out-String
    $m = [regex]::Match($lista, '(\d+\.\d+\.\d+\.\d+:\d+)\s+device')
    if (-not $m.Success) { throw ('Nenhuma TV conectada. Dispositivos: ' + $lista) }
    $Sdb = $m.Groups[1].Value
}
Write-Output ("Alvo SDB: {0}" -f $Sdb)

# --- Limpeza de temporários do instalador na TV ------------------------------
# Comando documentado pela comunidade para liberar /home/owner/share/tmp/sdk_tools/tmp.
# O shell pode responder "closed" em TVs restritas; nesse caso seguimos adiante.
try {
    $r = (& $sdbExe -s $Sdb shell '0 rmfile any_string') 2>$null | Out-String
    Write-Output ("Limpeza tmp na TV: {0}" -f $r.Trim())
}
catch {
    Write-Output ('Limpeza tmp ignorada: ' + $_.Exception.Message)
}

if ($SoLimpar) { exit 0 }

# --- WGT ---------------------------------------------------------------------
if (-not $Wgt) { $Wgt = Join-Path $repo 'out_wgt\DELTAFLIX.wgt' }
if (-not (Test-Path -LiteralPath $Wgt)) { throw "WGT nao encontrado: $Wgt" }
$tamanho = (Get-Item -LiteralPath $Wgt).Length
Write-Output ("WGT: {0} ({1} bytes)" -f $Wgt, $tamanho)

# --- Instalação por substituição (preserva dados) ----------------------------
$dir = Split-Path -Parent $Wgt
$nome = Split-Path -Leaf $Wgt
Write-Output 'Instalando (substituicao, sem desinstalar)...'
& $tizen install -s $Sdb -n $Wgt
if ($LASTEXITCODE -ne 0) { throw "tizen install falhou (codigo $LASTEXITCODE)." }
Write-Output 'Instalacao concluida.'

if ($Launch) {
    & $tizen run -s $Sdb -p 3Xf0M3BFZo.DeltaflixTeste
    if ($LASTEXITCODE -ne 0) { Write-Output ('Aviso: run falhou (codigo ' + $LASTEXITCODE + ').') }
    else { Write-Output 'App iniciado na TV.' }
}