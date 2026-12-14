param(
    [switch]$BuildImage
)

$ErrorActionPreference = 'Continue'
$env:WSL_UTF8 = '1'

$Distro = 'fabric-ubuntu'
$LinuxUser = 'fabric'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Drive = $ProjectRoot.Substring(0, 1).ToLowerInvariant()
$PathWithoutDrive = $ProjectRoot.Substring(3).Replace('\', '/')
$LinuxSource = "/mnt/$Drive/$PathWithoutDrive/chaincode/foodtrace"
$LinuxTarget = '/home/fabric/fabric-samples/foodtrace'

$buildCommand = ''
if ($BuildImage) {
    $buildCommand = @'
docker build \
  -f "$TARGET/Dockerfile" \
  -t foodtrace_ccaas_image:latest \
  "$TARGET"
'@
}

$linuxScript = @"
set -e

SOURCE='$LinuxSource'
TARGET='$LinuxTarget'

printf 'Syncing chaincode source...\n'
mkdir -p "`$TARGET"
cp -a "`$SOURCE/." "`$TARGET/"
cd "`$TARGET"

printf 'Running tests...\n'
go test -mod=vendor -cover ./...

printf 'Running race detector...\n'
go test -mod=vendor -race ./...

printf 'Running go vet...\n'
go vet -mod=vendor ./...

printf 'Compiling chaincode...\n'
go build -mod=vendor ./...

$buildCommand

printf 'Food trace chaincode validation passed.\n'
"@

$encoded = [Convert]::ToBase64String(
    [Text.Encoding]::UTF8.GetBytes($linuxScript)
)
$remoteCommand = "printf %s '$encoded' | base64 -d | bash"
$errorFile = [IO.Path]::GetTempFileName()

try {
    & wsl.exe -d $Distro -u $LinuxUser --exec `
        /bin/bash -lc $remoteCommand 2>$errorFile
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) {
        $details = Get-Content -Raw $errorFile
        throw "Food trace validation failed ($exitCode):`n$details"
    }
}
finally {
    Remove-Item -LiteralPath $errorFile -Force -ErrorAction SilentlyContinue
}
