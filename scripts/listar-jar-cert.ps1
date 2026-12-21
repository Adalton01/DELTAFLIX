Add-Type -AssemblyName System.IO.Compression.FileSystem
$jar = 'C:\tizen-studio\tools\certificate-manager\plugins\org.tizen.common.cert_1.0.0.202510211035.jar'
$zip = [System.IO.Compression.ZipFile]::OpenRead($jar)
Write-Output '=== Entradas Samsung/DUID/extractor ==='
$zip.Entries | Where-Object { $_.FullName -match 'Samsung|DUID|duid|extractor|Extract|distributor|Distributor' } | ForEach-Object { Write-Output $_.FullName }
$zip.Dispose()
Write-Output '=== sign jar ==='
$jar2 = 'C:\tizen-studio\tools\certificate-manager\plugins\org.tizen.common.sign_3.0.0.202505070659.jar'
$zip2 = [System.IO.Compression.ZipFile]::OpenRead($jar2)
$zip2.Entries | Where-Object { $_.FullName -match 'Samsung|DUID|duid|extractor|distributor' } | ForEach-Object { Write-Output $_.FullName }
$zip2.Dispose()
