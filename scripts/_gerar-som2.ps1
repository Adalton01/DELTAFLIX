$ErrorActionPreference = 'Stop'
$sr = 44100.0
$dur = 2.4
$nsamples = [int]($sr * $dur)
$data = New-Object 'float[]' $nsamples
function Add-Pad($startMs, $durMs, $freq, $amp, $attackMs, $releaseMs) {
  $s0 = [int]($sr * $startMs / 1000.0)
  $n = [int]($sr * $durMs / 1000.0)
  $att = [int]($sr * $attackMs / 1000.0)
  $rel = [int]($sr * $releaseMs / 1000.0)
  for ($i = 0; $i -lt $n; $i++) {
    $idx = $s0 + $i
    if ($idx -ge $nsamples) { break }
    $t = $i / $sr
    $env2 = 1.0
    if ($i -lt $att) { $env2 = $i / $att }
    if ($i -gt ($n - $rel)) { $env2 = [Math]::Min($env2, ($n - $i) / $rel) }
    $soft = [Math]::Sin(2 * [Math]::PI * $freq * $t) * 0.72 + [Math]::Sin(4 * [Math]::PI * $freq * $t) * 0.2
    $data[$idx] += $soft * $amp * $env2
  }
}
function Add-Sub($startMs, $durMs, $amp) {
  $s0 = [int]($sr * $startMs / 1000.0)
  $n = [int]($sr * $durMs / 1000.0)
  $att = [int]($sr * 0.25 * $sr)
  for ($i = 0; $i -lt $n; $i++) {
    $idx = $s0 + $i
    if ($idx -ge $nsamples) { break }
    $t = $i / $sr
    $env2 = 1.0
    if ($i -lt $att) { $env2 = $i / $att }
    $tail = [Math]::Exp(-2.2 * $t)
    $data[$idx] += [Math]::Sin(2 * [Math]::PI * 55 * $t) * $amp * $env2 * $tail
    $data[$idx] += [Math]::Sin(2 * [Math]::PI * 82.4 * $t) * $amp * 0.6 * $env2 * $tail
  }
}
function Add-Shimmer($startMs, $durMs, $freq, $amp) {
  $s0 = [int]($sr * $startMs / 1000.0)
  $n = [int]($sr * $durMs / 1000.0)
  $att = [int]($sr * 0.35 * $sr / 1000.0 * 1000)
  $att = [int]($sr * 0.3)
  for ($i = 0; $i -lt $n; $i++) {
    $idx = $s0 + $i
    if ($idx -ge $nsamples) { break }
    $t = $i / $sr
    $env2 = 1.0
    if ($i -lt $att) { $env2 = $i / $att }
    $tail = [Math]::Exp(-1.8 * $t)
    $trem = 1.0 + 0.15 * [Math]::Sin(2 * [Math]::PI * 5.2 * $t)
    $data[$idx] += [Math]::Sin(2 * [Math]::PI * $freq * $t) * $amp * $env2 * $tail * $trem
  }
}
# Acordes suaves (Dm - F - A sus): pad quente com attack/release longos
Add-Sub 60 1500 0.32
Add-Pad 80 1900 146.83 0.16 320 600
Add-Pad 150 1800 174.61 0.14 380 600
Add-Pad 230 1700 220.0 0.13 420 650
Add-Pad 420 1600 293.66 0.10 500 700
Add-Shimmer 700 1600 440.0 0.05
# Master: tanh suave + normalizacao + fade-out final
for ($i = 0; $i -lt $nsamples; $i++) {
  $v = [Math]::Tanh($data[$i] * 1.1) * 0.8
  $left = ($nsamples - $i) / ($sr * 0.3)
  if ($left -lt 1) { $v *= $left }
  $data[$i] = [float]($v * 32767)
}
$outPath = Join-Path (Get-Location) 'assets\audio\delta-intro.wav'
$bw = New-Object System.IO.BinaryWriter([System.IO.File]::Create($outPath))
$dataSize = $nsamples * 2
$bw.Write([byte[]]@(0x52,0x49,0x46,0x46))
$bw.Write([BitConverter]::GetBytes([int](36 + $dataSize)))
$bw.Write([byte[]]@(0x57,0x41,0x56,0x45))
$bw.Write([byte[]]@(0x66,0x6D,0x74,0x20))
$bw.Write([BitConverter]::GetBytes([int]16))
$bw.Write([BitConverter]::GetBytes([int16]1))
$bw.Write([BitConverter]::GetBytes([int16]1))
$bw.Write([BitConverter]::GetBytes([int]$sr))
$bw.Write([BitConverter]::GetBytes([int]($sr * 2)))
$bw.Write([BitConverter]::GetBytes([int16]2))
$bw.Write([BitConverter]::GetBytes([int16]16))
$bw.Write([byte[]]@(0x64,0x61,0x74,0x61))
$bw.Write([BitConverter]::GetBytes([int]$dataSize))
for ($i = 0; $i -lt $nsamples; $i++) {
  $bw.Write([BitConverter]::GetBytes([int16][Math]::Round($data[$i])))
}
$bw.Close()
$t = (Get-Item $outPath).Length
Write-Output ($outPath + ': ' + $t + ' bytes, ' + $dur + 's, mono 44100 Hz 16bit')