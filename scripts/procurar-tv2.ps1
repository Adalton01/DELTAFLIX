$cmd = 'C:\tizen-studio\tools\sdb.exe'
$ips = @('192.168.15.135','192.168.15.161','192.168.15.162','192.168.15.27','192.168.15.76','192.168.15.88')
foreach ($ip in $ips) {
  Write-Output "=== $ip ==="
  $p = Start-Process -FilePath $cmd -ArgumentList 'connect', ($ip + ':26101') -NoNewWindow -Wait -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'
  Start-Sleep -Seconds 2
  $r = & $cmd devices
  $r | Where-Object { $_ -match $ip } | ForEach-Object { Write-Output $_ }
}
