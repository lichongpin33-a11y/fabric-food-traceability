$ErrorActionPreference = 'Continue'
$env:WSL_UTF8 = '1'

$ApiScript = Join-Path $PSScriptRoot 'foodtrace-api.ps1'
$NetworkScript = Join-Path $PSScriptRoot 'foodtrace-network.ps1'

Write-Host 'Stopping FoodTrace API...' -ForegroundColor Cyan
& $ApiScript -Action Stop

Write-Host 'Pausing Fabric network (ledger data is preserved)...' -ForegroundColor Cyan
& $NetworkScript -Action Pause

Write-Host 'FoodTrace has been stopped.' -ForegroundColor Green
