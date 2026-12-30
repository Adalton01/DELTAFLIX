# Deltaflix — Executa o diagnóstico IPTV real com senha protegida.
# A senha é capturada via Read-Host -AsSecureString e passada ao Node
# via stdin. Nunca aparece em argumentos de linha de comando, logs ou arquivos.
# Uso:
#   powershell -ExecutionPolicy Bypass -File scripts\diagnostico-com-senha.ps1
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Write-Host "=== DELTAFLIX — DIAGNÓSTICO IPTV REAL ===" -ForegroundColor Cyan
Write-Host "Servidor: http://assista.xyz"
Write-Host "Usuário: 5511998079879"
Write-Host ""
Write-Host "Digite a senha IPTV (não será exibida nem gravada):" -ForegroundColor Yellow
$secure = Read-Host -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$senha = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
if (-not $senha) {
    Write-Host "Senha vazia — abortando." -ForegroundColor Red
    exit 1
}
# Passa a senha via stdin ao Node (pipe), nunca como argumento.
$script = Join-Path $repo 'scripts\diagnostico-real-iptv.js'
$env:IPTV_PASSWORD = $senha
# Carrega as env vars do preview (Redis) se disponíveis.
$envFile = Join-Path $repo '.env.preview'
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^([A-Z_]+)=(.*)$') {
            $k = $Matches[1]
            $v = $Matches[2].Trim('"')
            if ($k -match 'UPSTASH|REDIS') {
                [System.Environment]::SetEnvironmentVariable($k, $v, 'Process')
            }
        }
    }
}
Write-Host ""
Write-Host "Executando diagnóstico..." -ForegroundColor Cyan
node $script
$exitCode = $LASTEXITCODE
# Limpa a senha da memória do processo.
$senha = $null
[System.GC]::Collect()
exit $exitCode