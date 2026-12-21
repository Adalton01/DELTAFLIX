$ErrorActionPreference = 'SilentlyContinue'
$found = New-Object System.Collections.ArrayList
$jobs = @()
1..254 | ForEach-Object {
  $ip = "192.168.15.$_"
  $jobs += Start-Job -ScriptBlock { param($ip) (Test-Connection -ComputerName $ip -Count 1 -Quiet) } -ArgumentList $ip
  if ($jobs.Count -ge 40) {
    Wait-Job $jobs -Timeout 10 | Out-Null
    foreach ($j in $jobs) {
      $r = Receive-Job $j
      if ($r -eq $true) { [void]$found.Add($j.ArgumentList[0]) }
      Remove-Job $j -Force
    }
    $jobs = @()
  }
}
if ($jobs.Count) {
  Wait-Job $jobs -Timeout 10 | Out-Null
  foreach ($j in $jobs) {
    $r = Receive-Job $j
    if ($r -eq $true) { [void]$found.Add($j.ArgumentList[0]) }
    Remove-Job $j -Force
  }
}
Write-Output ("Hosts respondendo: " + ($found -join ', '))
