# Deltaflix — servidor LAN do app web completo (estilo Hosted Web App).
# Sobe o app local em todas as interfaces da LAN (0.0.0.0), para a TV abrir
# http://IP-DO-PC:8080/index.html. Uso:
#   powershell -ExecutionPolicy Bypass -File scripts\servidor-lan.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\servidor-lan.ps1 -Port 9000
param(
    [int]$Port = 8080
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw 'Node.js não encontrado no PATH. Instale o Node.js ou adicione ao PATH.' }
if (-not $env:DF_BIND) { $env:DF_BIND = '0.0.0.0' }
$env:DF_PORT = "$Port"
Write-Output ("DELTAFLIX LAN: iniciando servidor na porta {0}..." -f $Port)
& $node (Join-Path $repo 'scripts\servidor-previa.js') $Port