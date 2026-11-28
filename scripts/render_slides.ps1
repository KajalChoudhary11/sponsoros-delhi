# Renders slides/slides.html to slides/NEXUS_Delhi_Sponsorship_Strategy.pdf with headless Microsoft Edge.
# Usage:  powershell -File scripts/render_slides.ps1 -Name "Your Name"
param([string]$Name = "Your Name")
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "slides\slides.html"
$tmp = Join-Path $env:TEMP "nexus_slides_render.html"
(Get-Content $src -Raw -Encoding UTF8).Replace("__NAME__", $Name) | Set-Content $tmp -Encoding UTF8
$out = Join-Path $root "slides\NEXUS_Delhi_Sponsorship_Strategy.pdf"
$edge = @("C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", "C:\Program Files\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
Start-Process $edge -ArgumentList "--headless=new", "--disable-gpu", "--user-data-dir=$env:TEMP\nexus_edge", "--no-pdf-header-footer", "--virtual-time-budget=6000", "--print-to-pdf=$out", "file:///$($tmp -replace '\\','/')" -Wait -WindowStyle Hidden
Write-Output "Wrote $out"
