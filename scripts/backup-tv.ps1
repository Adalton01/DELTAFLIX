$cmd = 'C:\tizen-studio\tools\sdb.exe'
$dev = '-s 192.168.15.136:26101'
$dest = 'C:\Users\Dalton\Desktop\Deltaflix\backup-tv'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$alvos = @('/opt/usr/apps/3Xf0M3BFZo.DeltaflixTeste', '/opt/usr/data/3Xf0M3BFZo.DeltaflixTeste')
foreach ($a in $alvos) {
  Write-Output "=== pull $a ==="
  $p = Start-Process -FilePath $cmd -ArgumentList $dev, 'pull', $a, $dest -NoNewWindow -Wait -PassThru -RedirectStandardOutput "$dest\log.txt" -RedirectStandardError "$dest\err.txt"
  Get-Content "$dest\log.txt"; Get-Content "$dest\err.txt"
}
