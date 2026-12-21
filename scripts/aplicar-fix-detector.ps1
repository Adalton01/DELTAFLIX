$ErrorActionPreference = 'Stop'
$arquivo = 'C:\Users\Dalton\Desktop\Deltaflix\DELTAFLIX\scripts\preview-acessibilidade-teste-detector.js'
$t = Get-Content $arquivo -Raw

$antigo = "            await wait(260);`n            if (!metricaExiste) {"
$novo = "            await wait(260);`n            /* Remediacao: a troca de nivel re-renderiza fileiras; mede novamente`n             * apos o layout assentar para evitar DOM em estado transitório. */`n            await wait(240);`n            if (!metricaExiste) {"

if ($t.Contains($novo)) { Write-Output 'Ja aplicado'; exit 0 }
if (([regex]::Matches($t, [regex]::Escape($antigo))).Count -ne 1) { throw 'Ancora nao unica' }
Set-Content $arquivo -Value $t.Replace($antigo, $novo) -Encoding UTF8 -NoNewline
Write-Output 'Espera adicionada'
