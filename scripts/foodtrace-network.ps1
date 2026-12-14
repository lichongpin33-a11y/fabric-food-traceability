param(
    [ValidateSet('Start', 'Status', 'Demo', 'Query', 'Negative', 'Pause', 'Reset')]
    [string]$Action = 'Status'
)

$ErrorActionPreference = 'Continue'
$env:WSL_UTF8 = '1'

$Distro = 'fabric-ubuntu'
$LinuxUser = 'fabric'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Drive = $ProjectRoot.Substring(0, 1).ToLowerInvariant()
$PathWithoutDrive = $ProjectRoot.Substring(3).Replace('\', '/')
$LinuxProject = "/mnt/$Drive/$PathWithoutDrive"
$NetworkSource = "$LinuxProject/network/foodtrace"
$ChaincodeSource = "$LinuxProject/chaincode/foodtrace"
$NetworkTarget = '/home/fabric/foodtrace-network'
$ChaincodeTarget = '/home/fabric/fabric-samples/foodtrace'

$actionCommand = switch ($Action) {
    'Start' { 'start' }
    'Status' { 'status' }
    'Demo' { 'demo' }
    'Query' { 'query' }
    'Negative' { 'negative' }
    'Pause' { 'down' }
    'Reset' { 'reset' }
}

$legacyCleanup = ''
if ($Action -eq 'Start') {
    $legacyCleanup = @'
docker rm -f peer0org1_basiccc_ccaas peer0org2_basiccc_ccaas \
  >/dev/null 2>&1 || true
docker stop orderer.example.com peer0.org1.example.com peer0.org2.example.com \
  >/dev/null 2>&1 || true
'@
}

$linuxScript = @"
set -e

SOURCE='$NetworkSource'
CHAINCODE_SOURCE='$ChaincodeSource'
TARGET='$NetworkTarget'
CHAINCODE_TARGET='$ChaincodeTarget'

printf 'Syncing four-organization network files...\n'
mkdir -p "`$TARGET"
cp -a "`$SOURCE/." "`$TARGET/"

printf 'Syncing food trace chaincode...\n'
mkdir -p "`$CHAINCODE_TARGET"
cp -a "`$CHAINCODE_SOURCE/." "`$CHAINCODE_TARGET/"

$legacyCleanup

/bin/bash "`$TARGET/scripts/network.sh" $actionCommand
"@

$encoded = [Convert]::ToBase64String(
    [Text.Encoding]::UTF8.GetBytes($linuxScript)
)
$remoteCommand = "printf %s '$encoded' | base64 -d | bash"

$existingKeepAlive = & wsl.exe -d $Distro -u $LinuxUser --exec `
    /usr/bin/pgrep -f '^/bin/sleep infinity$' 2>$null
if (-not $existingKeepAlive) {
    Start-Process `
        -FilePath wsl.exe `
        -ArgumentList '-d', $Distro, '-u', $LinuxUser, '--exec', '/bin/sleep', 'infinity' `
        -WindowStyle Hidden
}

$errorFile = [IO.Path]::GetTempFileName()
try {
    & wsl.exe -d $Distro -u $LinuxUser --exec `
        /bin/bash -lc $remoteCommand 2>$errorFile
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) {
        $details = Get-Content -Raw $errorFile
        throw "Four-organization network command failed ($exitCode):`n$details"
    }
}
finally {
    Remove-Item -LiteralPath $errorFile -Force -ErrorAction SilentlyContinue
}
