$cmd = 'C:\tizen-studio\tools\sdb.exe'
$dev = '-s 192.168.15.136:26101'
# Consultas somente leitura, sem shell interativo (sdb "shell <cmd>" fecha a sessão nesta TV).
# dlist = lista de dispositivos/pacotes registrados no daemon SDB da TV.
$p = Start-Process -FilePath $cmd -ArgumentList $dev, 'dlist' -NoNewWindow -Wait -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'
Write-Output "=== DLIST ==="
Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\o.txt'
Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'

$p2 = Start-Process -FilePath $cmd -ArgumentList $dev, 'fdlist' -NoNewWindow -Wait -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\o.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'
Write-Output "=== FDLIST ==="
Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\o.txt'
Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\e.txt'
