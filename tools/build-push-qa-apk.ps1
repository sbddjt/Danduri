param([Parameter(Mandatory)][ValidatePattern('^[a-z0-9-]+\.(trycloudflare\.com|onrender\.com)$')][string]$TrialHost)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$directory = Join-Path $env:LOCALAPPDATA 'DanduriPushQA'
$client = (Resolve-Path -LiteralPath (Join-Path $directory 'google-services.json')).Path
$server = (Resolve-Path -LiteralPath (Join-Path $directory 'firebase-service-account.json')).Path
$clientConfig = Get-Content -LiteralPath $client -Raw | ConvertFrom-Json
$serverConfig = Get-Content -LiteralPath $server -Raw | ConvertFrom-Json
$android = @($clientConfig.client | Where-Object { $_.client_info.android_client_info.package_name -eq 'kr.ohucollect.day.pushqa' })
if ($android.Count -ne 1 -or !$android[0].client_info.mobilesdk_app_id -or !$android[0].api_key.current_key) {
    throw 'Firebase client JSON must contain the registered app kr.ohucollect.day.pushqa.'
}
if ($serverConfig.type -ne 'service_account' -or !$serverConfig.private_key -or
    $clientConfig.project_info.project_id -ne $serverConfig.project_id) {
    throw 'The QA service account and client JSON must belong to the same Firebase project.'
}
$env:DANDURI_ANDROID_PUSH_QA = '1'
$env:DANDURI_RENDER_HOST = $TrialHost
$env:DANDURI_FIREBASE_CLIENT_JSON = $client
$env:ANDROID_HOME = (Resolve-Path .handoff/android-sdk).Path
$env:GRADLE_USER_HOME = (Resolve-Path .handoff/gradle).Path
& .\android\gradlew.bat -p android :app:assembleDebug
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Copy-Item -LiteralPath android/app/build/outputs/apk/debug/app-debug.apk -Destination .handoff/out/Danduri-Push-QA.apk
