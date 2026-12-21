$cmd = "C:\tizen-studio\tools\sdb.exe"
Write-Output "=== shell help (full stdout) ==="
$p = Start-Process -FilePath $cmd -ArgumentList '-s', '192.168.15.136:26101', 'shell', 'help' -NoNewWindow -Wait -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\o1.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\e1.txt'
Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\o1.txt'
Write-Output "--- stderr ---"
Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\e1.txt'
