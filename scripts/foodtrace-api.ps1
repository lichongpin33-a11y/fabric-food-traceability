param(
    [ValidateSet('Start', 'Stop', 'Status', 'Test', 'UiTest', 'Logs')]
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
$ServerSource = "$LinuxProject/server"
$TestScript = "$LinuxProject/scripts/test-foodtrace-api.sh"
$ApiTarget = '/home/fabric/foodtrace-api'

function Invoke-FabricLinux {
    param([string]$Script)

    $encoded = [Convert]::ToBase64String(
        [Text.Encoding]::UTF8.GetBytes($Script)
    )
    $remoteCommand = "printf %s '$encoded' | base64 -d | bash"
    $errorFile = [IO.Path]::GetTempFileName()
    try {
        & wsl.exe -d $Distro -u $LinuxUser --exec `
            /bin/bash -lc $remoteCommand 2>$errorFile
        if ($LASTEXITCODE -ne 0) {
            $details = Get-Content -Raw $errorFile
            throw "Food trace API command failed:`n$details"
        }
    }
    finally {
        Remove-Item -LiteralPath $errorFile -Force -ErrorAction SilentlyContinue
    }
}

switch ($Action) {
    'Start' {
        $script = @"
set -e
SOURCE='$ServerSource'
TARGET='$ApiTarget'
mkdir -p "`$TARGET/src" "`$TARGET/public"
cp -a "`$SOURCE/src/." "`$TARGET/src/"
cp -a "`$SOURCE/public/." "`$TARGET/public/"
cp "`$SOURCE/package.json" "`$SOURCE/package-lock.json" "`$TARGET/"
cd "`$TARGET"
if [[ ! -d node_modules ]]; then
  npm ci
fi
npm run build
if curl -fsS http://localhost:3000/health >/dev/null 2>&1; then
  echo 'Food trace API is already running on http://localhost:3000'
  exit 0
fi
setsid bash -lc 'cd /home/fabric/foodtrace-api && exec node dist/index.js' \
  >/tmp/foodtrace-api.log 2>&1 </dev/null &
echo `$! >/tmp/foodtrace-api.pid
for _ in `$(seq 1 20); do
  if curl -fsS http://localhost:3000/health >/dev/null 2>&1; then
    echo 'Food trace API started on http://localhost:3000'
    exit 0
  fi
  sleep 1
done
tail -80 /tmp/foodtrace-api.log >&2
exit 1
"@
        Invoke-FabricLinux $script
    }
    'Stop' {
        $script = @'
if [[ -f /tmp/foodtrace-api.pid ]]; then
  PID=$(cat /tmp/foodtrace-api.pid)
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID"
  fi
  rm -f /tmp/foodtrace-api.pid
fi
for _ in $(seq 1 10); do
  if ! curl -fsS http://localhost:3000/health >/dev/null 2>&1; then
    echo 'Food trace API stopped'
    exit 0
  fi
  sleep 1
done
echo 'Food trace API did not stop cleanly' >&2
exit 1
'@
        Invoke-FabricLinux $script
    }
    'Status' {
        $script = @'
if curl -fsS http://localhost:3000/health; then
  echo
  printf 'PID: '
  cat /tmp/foodtrace-api.pid 2>/dev/null || echo unknown
else
  echo 'Food trace API is not running'
  exit 1
fi
'@
        Invoke-FabricLinux $script
    }
    'Test' {
        $script = "bash '$TestScript'"
        Invoke-FabricLinux $script
    }
    'UiTest' {
        Push-Location $ProjectRoot
        try {
            & node (Join-Path $ProjectRoot 'scripts\ui-capture.mjs')
            if ($LASTEXITCODE -ne 0) {
                throw "Browser UI verification failed with exit code $LASTEXITCODE"
            }
        }
        finally {
            Pop-Location
        }
    }
    'Logs' {
        $script = @'
if [[ -f /tmp/foodtrace-api.log ]]; then
  tail -100 /tmp/foodtrace-api.log
else
  echo 'No API log file exists yet'
fi
'@
        Invoke-FabricLinux $script
    }
}
