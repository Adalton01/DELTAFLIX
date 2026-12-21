$cmd = 'C:\tizen-studio\tools\sdb.exe'
$dev = '-s 192.168.15.136:26101'
# Ferramenta de investigação de pacotes: tentar caminhos alternativos de dados de apps TV
$alvos = @(
  '/opt/usr/data/3Xf0M3BFZo',
  '/opt/usr/apps/3Xf0M3BFZo',
  '/home/owner/content',
  '/home/owner/media'
)
foreach ($a in $alvos) {
  Write-Output "=== pull $a ==="
  $p = Start-Process -FilePath $cmd -ArgumentList $dev, 'pull', $a, 'C:\Users\Dalton\Desktop\Deltaflix\backup-tv' -NoNewWindow -Wait -PassThru -RedirectStandardOutput 'C:\Users\Dalton\Desktop\Deltaflix\backup-tv\log.txt' -RedirectStandardError 'C:\Users\Dalton\Desktop\Deltaflix\backup-tv\err.txt'
  Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\backup-tv\log.txt'
  Get-Content 'C:\Users\Dalton\Desktop\Deltaflix\backup-tv\err.txt'
}
