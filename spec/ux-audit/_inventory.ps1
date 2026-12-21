# UX audit inventory — re-run from repo root: pwsh -File spec/ux-audit/_inventory.ps1
$ErrorActionPreference = 'SilentlyContinue'
Set-Location $PSScriptRoot\..\..
$services = @(
  'identity', 'webonone-v2', 'media', 'email', 'data', 'sms',
  'payment', 'design', 'ai', 'support', 'website'
)

Write-Output '## Page file counts (*Page.tsx under features/**/pages)'
foreach ($s in $services) {
  $dir = Join-Path $s 'frontend\src\features'
  if (-not (Test-Path $dir)) { continue }
  $pages = @(Get-ChildItem -Path $dir -Recurse -Filter '*Page.tsx' -File)
  Write-Output "${s}: $($pages.Count)"
}

Write-Output ''
Write-Output '## Dialog components (*Dialog*.tsx)'
foreach ($s in $services) {
  $dir = Join-Path $s 'frontend\src'
  if (-not (Test-Path $dir)) { continue }
  $n = @(Get-ChildItem -Path $dir -Recurse -Filter '*Dialog*.tsx' -File).Count
  if ($n -gt 0) { Write-Output "${s}: $n" }
}

Write-Output ''
Write-Output '## Conformance pattern counts per service (tsx under src)'
$patterns = @{
  'raw_button' = '<button\b'
  'raw_input' = '<input\b'
  'raw_select' = '<select\b'
  'type_date' = 'type="date"'
  'loading_text' = 'Loading\.\.\.|Loading…'
  'h1_features' = '<h1\b'
  'FeaturePage' = 'FeaturePage'
  'SearchInput' = 'SearchInput'
  'CustomDialog' = 'CustomDialog'
}

foreach ($s in $services) {
  $src = Join-Path $s 'frontend\src'
  if (-not (Test-Path $src)) { continue }
  $line = "$s"
  foreach ($key in $patterns.Keys) {
    $pat = $patterns[$key]
    $out = rg $pat $src --glob '*.tsx' -c 2>$null
    if ($LASTEXITCODE -eq 0 -and $out) {
      $sum = ($out | ForEach-Object { if ($_ -match ':(\d+)$') { [int]$Matches[1] } else { 0 } } | Measure-Object -Sum).Sum
      $line += " | $key=$sum"
    } else {
      $line += " | $key=0"
    }
  }
  Write-Output $line
}

Write-Output ''
Write-Output '## List pages missing SearchInput (heuristic: *List*Page without SearchInput in file)'
foreach ($s in $services) {
  $dir = Join-Path $s 'frontend\src'
  if (-not (Test-Path $dir)) { continue }
  $listPages = Get-ChildItem -Path $dir -Recurse -Filter '*List*Page.tsx' -File
  foreach ($f in $listPages) {
    $content = Get-Content -Raw $f.FullName
    if ($content -notmatch 'SearchInput' -and $content -match 'FeaturePage|ItemList') {
      $rel = $f.FullName.Replace((Get-Location).Path + '\', '')
      Write-Output $rel
    }
  }
}

Write-Output ''
Write-Output '## Plain Input search placeholders (exclude SearchInput.tsx)'
$hits = rg 'placeholder=.*[Ss]earch' --glob '*.tsx' @(
  ($services | ForEach-Object { "$_\frontend\src" } | Where-Object { Test-Path $_ })
) 2>$null
if ($hits) {
  $hits | Where-Object { $_ -notmatch 'SearchInput' } | ForEach-Object { Write-Output $_ }
} else {
  Write-Output '(none)'
}