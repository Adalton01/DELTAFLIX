Add-Type -AssemblyName System.Drawing
$src = 'C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\icon-novo.jpg'
$dst = 'C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\icon.png'
$img = [System.Drawing.Image]::FromFile($src)
# 512x512 é o padrão recomendado para ícone de app TV no manifest do Tizen.
$bmp = New-Object System.Drawing.Bitmap 512, 512
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($img, 0, 0, 512, 512)
$g.Dispose()
$img.Dispose()
$bmp.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
$out = Get-Item $dst
Write-Output ("icon.png gerado: {0}x512 - {1} bytes" -f $out.Length, 512)
