$ErrorActionPreference = "Stop"
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\smartpos-standalone"))
$port = 8020

if (-not (Test-Path (Join-Path $root "menu.html"))) {
    throw "SMARTPOS UI folder was not found: $root"
}

$ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.AddressState -eq "Preferred"
    } |
    Sort-Object InterfaceIndex |
    Select-Object -First 1 -ExpandProperty IPAddress

Write-Host ""
Write-Host "SMARTPOS phone preview" -ForegroundColor Green
Write-Host ("Laptop: http://127.0.0.1:{0}/menu.html" -f $port)
if ($ip) {
    Write-Host ("Phone:  http://{0}:{1}/menu.html" -f $ip, $port) -ForegroundColor Cyan
}
Write-Host "Keep this window open while testing from the phone."
Write-Host "The phone and laptop must use the same Wi-Fi network."
Write-Host ""

Push-Location $root
try {
    py -m http.server $port --bind 0.0.0.0
}
finally {
    Pop-Location
}
