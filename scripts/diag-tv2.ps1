$cmd = 'C:\tizen-studio\tools\sdb.exe'
$dev = '-s 192.168.15.136:26101'
function Run-Sdb([string]$argsStr, [string]$titulo) {
  Write-Output "=== $titulo ==="
  $p = Start-Process -FilePath $cmd -ArgumentList $dev, $argsStr -NoNewWindow -Wait -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'
  $o = Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -Raw
  $e = Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\e.txt' -Raw
  if ($o) { $o.Substring(0, [Math]::Min(1400, $o.Length)) }
  if ($e) { Write-Output "[stderr] " + $e.Substring(0, [Math]::Min(300, $e.Length)) }
}
Run-Sdb 'get-state' 'ESTADO'
Run-Sdb 'get-serialno' 'SERIAL'
Run-Sdb 'shell 0 uid' 'UID (teste de shell)'
Run-Sdb 'shell 0 "ls /opt/usr/apps"' 'APPS'
