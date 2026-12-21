$cmd = "C:\tizen-studio\tools\sdb.exe"
Write-Output "=== shell sem comando (stdin) via process ==="
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $cmd
$psi.Arguments = "-s 192.168.15.136:26101 shell"
$psi.RedirectStandardInput = $true
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.UseShellExecute = $false
$p = [System.Diagnostics.Process]::Start($psi)
Start-Sleep -Seconds 2
$p.StandardInput.WriteLine("ls /opt/etc")
$p.StandardInput.WriteLine("cat /opt/etc/duid")
$p.StandardInput.WriteLine("exit")
Start-Sleep -Seconds 3
Write-Output "=== stdout ==="
Write-Output $p.StandardOutput.ReadToEnd()
$p.WaitForExit(5000) | Out-Null
