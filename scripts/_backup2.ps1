$ErrorActionPreference = 'Stop'
$P = 'C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX'
if (!(Test-Path $P)) { throw 'Pasta DELTAFLIX nao encontrada.' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$B = Join-Path $P ('BACKUPS\DELTAFLIX_VERCEL_' + $stamp)
New-Item -ItemType Directory -Path $B -Force | Out-Null
$rc = & robocopy $P $B /E /XD node_modules .git BACKUPS /XF *.wgt /NFL /NDL /NJH /NJS
if ($rc -ge 8) { throw ('robocopy falhou, codigo ' + $rc) }
$n = (Get-ChildItem $B -Recurse -File).Count
Write-Output ('BACKUP: ' + $B + ' (' + $n + ' arquivos)')