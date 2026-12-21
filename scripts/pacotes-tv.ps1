$cmd = 'C:\tizen-studio\tools\sdb.exe'
$dev = '-s 192.168.15.136:26101'
# Tenta listar pacotes via comando de daemon (somente leitura). Variantes conhecidas do SDB TV:
$variantes = @(
  @{a = 'shell 0 "pkginfo"'; t = 'PKGINFO' },
  @{a = 'shell 0 "pkginfo -i"'; t = 'PKGINFO -i' },
  @{a = 'getprop'; t = 'GETPROP' }
)
foreach ($v in $variantes) {
  Write-Output ("=== " + $v.t + " ===")
  $p = Start-Process -FilePath $cmd -ArgumentList $dev, $v.a -NoNewWindow -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'
  if (-not $p.WaitForExit(20000)) { Stop-Process -Id $p.Id -Force; Write-Output 'timeout' }
  else {
    $o = Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -Raw
    if ($o) { $o.Substring(0, [Math]::Min(1200, $o.Length)) }
    $e = Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\e.txt' -Raw
    if ($e) { Write-Output ('[err] ' + $e.Substring(0, [Math]::Min(200, $e.Length))) }
  }
}
