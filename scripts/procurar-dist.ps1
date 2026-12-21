Get-ChildItem 'C:\tizen-studio\tools\certificate-manager\plugins' -Filter '*.jar' | ForEach-Object {
  $jarPath = $_.FullName
  try {
    $zip = [System.IO.Compression.ZipFile]::OpenRead($jarPath)
    $found = $zip.Entries | Where-Object { $_.FullName -match 'DISTRIBUTOR|distributor|\.p12' }
    foreach ($f in $found) { Write-Output ("{0} :: {1}" -f $jarPath, $f.FullName) }
    $zip.Dispose()
  }
  catch {}
}
