$ErrorActionPreference = 'Stop'
$arquivo = 'C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\scripts\preview-acessibilidade.js'
$t = Get-Content $arquivo -Raw

$antigo = "            break;`n          }`n        }`n        p = p.parentElement;"
$novo = "            break;`n          }`n          /* Overflow acessivel por rolagem em ancestral (carrossel): o contêiner`n           * de rolagem e o responsavel; interrompe a subida para nao marcar`n           * falsos positivos contra ancestrais externos com overflow hidden. */`n          if ((scrollsX && (r.right > right + 1 || r.left < left - 1)) ||`n              (scrollsY && (r.bottom > bottom + 1 || r.top < top - 1))) {`n            break;`n          }`n        }`n        p = p.parentElement;"

if ($t.Contains($novo)) { Write-Output 'Fix ja aplicado no principal'; exit 0 }
$n = ([regex]::Matches($t, [regex]::Escape($antigo))).Count
Write-Output ("ocorrencias da ancora: " + $n)
if ($n -eq 0) { throw 'Ancora nao encontrada no principal' }
if ($n -gt 1) { throw 'Ancora ambigua no principal' }
Set-Content $arquivo -Value $t.Replace($antigo, $novo) -Encoding UTF8 -NoNewline
Write-Output 'Fix aplicado no principal'
