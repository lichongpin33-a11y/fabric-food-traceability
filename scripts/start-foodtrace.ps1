param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Continue'
$env:WSL_UTF8 = '1'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$NetworkScript = Join-Path $PSScriptRoot 'foodtrace-network.ps1'
$ApiScript = Join-Path $PSScriptRoot 'foodtrace-api.ps1'

Write-Host 'Starting four-organization Fabric network...' -ForegroundColor Cyan
& $NetworkScript -Action Start
if (-not $?) {
    throw 'Fabric network failed to start.'
}

Write-Host 'Starting FoodTrace API and web application...' -ForegroundColor Cyan
& $ApiScript -Action Start
if (-not $?) {
    throw 'FoodTrace API failed to start.'
}

$ApiReady = $false
for ($Attempt = 0; $Attempt -lt 10; $Attempt++) {
    & $ApiScript -Action Status
    if ($?) {
        $ApiReady = $true
        break
    }
    Start-Sleep -Seconds 2
}

if (-not $ApiReady) {
    throw 'FoodTrace API health check failed.'
}

$Url = 'http://localhost:3000/login'
Write-Host ''
Write-Host "FoodTrace is ready: $Url" -ForegroundColor Green
Write-Host 'Do not open server/public/index.html directly.' -ForegroundColor Yellow

if (-not $NoBrowser) {
    # Let the WSL localhost port proxy become available to Windows.
    Start-Sleep -Seconds 2
    Start-Process $Url
}
