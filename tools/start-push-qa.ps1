param([Parameter(Mandatory)][ValidatePattern('^[a-z0-9-]+\.trycloudflare\.com$')][string]$TunnelHost,
      [string]$FirebaseServerJson)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$vault = (Resolve-Path .handoff/push-secrets).Path
function ReadProtected([string]$file) {
    [Net.NetworkCredential]::new('', (Get-Content -LiteralPath (Join-Path $vault $file) -Raw | ConvertTo-SecureString)).Password
}
$env:DANDURI_PUSH_LOCAL_QA = '1'
$env:DANDURI_COUPLE_ORIGIN = 'http://127.0.0.1:8787'
$env:DANDURI_HOSTED = ''
$env:DANDURI_DATABASE_URL = ''
$env:DANDURI_REQUIRE_COUPLE = '1'
$env:DANDURI_SOCIAL_PROVIDERS = ''
$env:DANDURI_SOCIAL_SECRET = ReadProtected 'qa-bridge.dpapi'
$env:DANDURI_VAPID_PUBLIC_KEY = Get-Content -LiteralPath (Join-Path $vault 'qa-vapid-public.txt') -Raw
$env:DANDURI_VAPID_PRIVATE_KEY = ReadProtected 'qa-vapid-private.dpapi'
$env:DANDURI_VAPID_SUBJECT = "https://$TunnelHost"
$env:DANDURI_PUSH_DRAIN_SECRET = ReadProtected 'qa-drain.dpapi'
$env:DANDURI_FCM_SERVICE_ACCOUNT_JSON = ''
if ($FirebaseServerJson) {
    $file = (Resolve-Path -LiteralPath $FirebaseServerJson).Path
    $raw = [IO.File]::ReadAllText($file)
    $account = $raw | ConvertFrom-Json
    if ($account.type -ne 'service_account' -or !$account.project_id -or !$account.private_key) {
        throw 'FCM requires the QA Firebase service account JSON.'
    }
    $env:DANDURI_FCM_SERVICE_ACCOUNT_JSON = $raw
}
$localState = (New-Item -ItemType Directory -Path .handoff/push-qa -Force).FullName
$env:DANDURI_CACHE_PATH = Join-Path $localState 'push-qa-cache.sqlite3'
$env:DANDURI_PUBLIC_PLACES_PATH = Join-Path $localState 'no-commercial-index.sqlite3'
$env:PYTHONPATH = (Resolve-Path .handoff/python-deps).Path + [IO.Path]::PathSeparator + (Resolve-Path .handoff/push-python).Path
$python = Join-Path $env:LOCALAPPDATA 'Python/pythoncore-3.15-64/python.exe'
& $python -X utf8 -m uvicorn backend.main:APP --host 127.0.0.1 --port 8799 --proxy-headers --forwarded-allow-ips 127.0.0.1 --no-access-log
exit $LASTEXITCODE
