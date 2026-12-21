$cmd = 'C:\tizen-studio\tools\sdb.exe'
$dev = '-s 192.168.15.136:26101'
# dlog: buffer de log do sistema da TV (somente leitura) — pode revelar o motivo do erro 116.
$p = Start-Process -FilePath $cmd -ArgumentList $dev, 'dlog', '-t', '5', '-d' -NoNewWindow -Wait -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'
$o = Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -Raw
if ($o) {
  # filtra linhas de instalação/pacote
  $linhas = $o -split "`n" | Select-String -Pattern 'install|pkg|cert|wgt|3Xf0M3BFZo|sign|error|fail' | Select-Object -Last 40
  $linhas | ForEach-Object { $_.Line.Trim() }
}
else {
  Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\e.txt' -Raw
}
