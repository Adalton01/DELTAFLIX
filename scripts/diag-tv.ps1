$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = 'C:\tizen-studio\tools\sdb.exe'
$psi.Arguments = '-s 192.168.15.136:26101 shell 0 "pkginfo -l 2>/dev/null | head -60"'
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.UseShellExecute = $false
$p = [System.Diagnostics.Process]::Start($psi)
$p.WaitForExit(30000) | Out-Null
Write-Output "=== PKGINFO (leitura) ==="
Write-Output $p.StandardOutput.ReadToEnd()
Write-Output "=== ERR ==="
Write-Output $p.StandardError.ReadToEnd()

$psi2 = New-Object System.Diagnostics.ProcessStartInfo
$psi2.FileName = 'C:\tizen-studio\tools\sdb.exe'
$psi2.Arguments = '-s 192.168.15.136:26101 shell 0 "df -h 2>/dev/null"'
$psi2.RedirectStandardOutput = $true
$psi2.RedirectStandardError = $true
$psi2.UseShellExecute = $false
$p2 = [System.Diagnostics.Process]::Start($psi2)
$p2.WaitForExit(30000) | Out-Null
Write-Output "=== DF (leitura) ==="
Write-Output $p2.StandardOutput.ReadToEnd()
Write-Output "=== ERR ==="
Write-Output $p2.StandardError.ReadToEnd()
