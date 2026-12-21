param(
    [switch]$SkipPackage,
    [string]$CertificateProfile = $env:DELTAFLIX_TIZEN_PROFILE
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$tizen = $env:TIZEN_CLI
if (-not $tizen) { $tizen = (Get-Command tizen.bat -ErrorAction SilentlyContinue).Source }
if (-not $tizen) {
    $installedTizen = Join-Path $env:SystemDrive 'tizen-studio\tools\ide\bin\tizen.bat'
    if (Test-Path -LiteralPath $installedTizen -PathType Leaf) { $tizen = $installedTizen }
}
if (-not $tizen) { throw 'Tizen CLI nÃ£o encontrado. Instale o Web CLI do Tizen Studio ou defina TIZEN_CLI.' }
$outputName = '.deltaflix-build'
$output = Join-Path $repo $outputName
if (Test-Path -LiteralPath $output) {
    $resolvedOutput = (Resolve-Path -LiteralPath $output).Path
    if ($resolvedOutput -ne (Join-Path $repo $outputName)) { throw 'Pasta de build nÃ£o corresponde ao destino esperado; interrompido.' }
    Remove-Item -LiteralPath $resolvedOutput -Recurse -Force
}
$excludes = @('.*','*.md','README.md','testes/*','tools/*','scripts/*','backups/*','backup_sintaxe_*/*','*.backup_*','docs/backup-*/*','docs/backup-*','docs/evidencias/*','img/avatares/*.png','style.css','.package-build/*','ferramentas/*','release/*')
$cliArgs = @('build-web')
foreach ($exclude in $excludes) { $cliArgs += @('-e', $exclude) }
$cliArgs += @('-out', $outputName, '--', $repo)
& $tizen @cliArgs
if ($LASTEXITCODE -ne 0) { throw "Tizen build-web falhou (cÃ³digo $LASTEXITCODE)." }
if (-not (Test-Path -LiteralPath (Join-Path $output 'config.xml'))) { throw 'Build nÃ£o gerou config.xml.' }
if (Test-Path -LiteralPath (Join-Path $output '.git')) { throw 'Build contÃ©m .git; pacote bloqueado por seguranÃ§a.' }
if (Test-Path -LiteralPath (Join-Path $output 'testes')) { throw 'Build contÃ©m testes; pacote bloqueado.' }
if (Test-Path -LiteralPath (Join-Path $output 'tools')) { throw 'Build contÃ©m ferramentas de desenvolvimento; pacote bloqueado.' }
if (Test-Path -LiteralPath (Join-Path $output 'backups')) { throw 'Build contÃ©m backups; pacote bloqueado por seguranÃ§a.' }
$unexpectedBackups = @(Get-ChildItem -LiteralPath $output -Recurse -Force | Where-Object { $_.Name -match '(?i)backup|\.bak$' })
if ($unexpectedBackups.Count -gt 0) {
    $unexpectedBackups | ForEach-Object { Write-Output ("BACKUP BLOQUEADO: " + $_.FullName) }
    throw "Build contém arquivos ou diretórios de backup. Assinatura cancelada."
}
$payload = Get-ChildItem -LiteralPath $output -Recurse -File -Force
$payloadBytes = ($payload | Measure-Object -Property Length -Sum).Sum
Write-Output ("Payload Tizen: {0} arquivos; {1} bytes." -f $payload.Count, $payloadBytes)
if ($SkipPackage) { exit 0 }
if (-not $CertificateProfile) { throw 'Build validado, mas nÃ£o assinado: defina DELTAFLIX_TIZEN_PROFILE com o perfil local autorizado.' }
& $tizen package -t wgt -s $CertificateProfile -- $output
if ($LASTEXITCODE -ne 0) { throw "Tizen package falhou (cÃ³digo $LASTEXITCODE)." }
$packages = Get-ChildItem -LiteralPath $output -Filter '*.wgt' -File -Recurse
if ($packages.Count -ne 1) { throw ("Esperava exatamente um WGT assinado; encontrei {0}." -f $packages.Count) }
$release = Join-Path $repo 'release'
New-Item -ItemType Directory -Force -Path $release | Out-Null
$version = ([xml](Get-Content -LiteralPath (Join-Path $repo 'config.xml') -Raw)).widget.version
$finalPackage = Join-Path $release ("DELTAFLIX-{0}.wgt" -f $version)
Copy-Item -LiteralPath $packages[0].FullName -Destination $finalPackage -Force
$hash = (Get-FileHash -LiteralPath $finalPackage -Algorithm SHA256).Hash
Write-Output ("WGT assinado: {0} ({1} bytes; SHA-256 {2})" -f $finalPackage, (Get-Item $finalPackage).Length, $hash)
