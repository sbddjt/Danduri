param([Parameter(Mandatory)][ValidatePattern('^[a-z0-9-]+\.trycloudflare\.com$')][string]$TunnelHost)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$vault = (Resolve-Path .handoff/push-secrets).Path
$seed = [Net.NetworkCredential]::new('', (Get-Content -LiteralPath (Join-Path $vault 'qa-seed.dpapi') -Raw |
    ConvertTo-SecureString)).Password
$origin = "https://$TunnelHost"
$sessions = @{}
foreach ($device in @('android', 'iphone')) {
    $path = Join-Path $vault "qa-login-$device.dpapi"
    if (!(Test-Path -LiteralPath $path)) {
        $password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(10)).ToLowerInvariant()
        ConvertFrom-SecureString (ConvertTo-SecureString $password -AsPlainText -Force) |
            Set-Content -LiteralPath $path -NoNewline
    }
    $password = [Net.NetworkCredential]::new('', (Get-Content -LiteralPath $path -Raw | ConvertTo-SecureString)).Password
    $username = "qa$device"
    $signup = @{action='signup'; nickname=$username; username=$username; password=$password}
    $seedRequest = @{Uri='http://127.0.0.1:8787/api/duo'; Method='Post'; Headers=@{Authorization="Bearer $seed"}
        ContentType='application/json'; Body=($signup | ConvertTo-Json -Compress); SkipHttpErrorCheck=$true}
    $null = Invoke-WebRequest @seedRequest
    $login = @{action='passwordLogin'; username=$username; password=$password}
    $reply = Invoke-RestMethod "$origin/v1/couple" -Method Post -Headers @{Origin=$origin} -ContentType 'application/json' -Body ($login | ConvertTo-Json -Compress) -SessionVariable siteSession
    if (!$reply.ok) { throw "QA login failed for $username" }
    $sessions[$device] = $siteSession
}
$android = Invoke-RestMethod "$origin/v1/couple" -WebSession $sessions.android
$iphone = Invoke-RestMethod "$origin/v1/couple" -WebSession $sessions.iphone
if ($android.space.people.Count -ne 2 -and $iphone.space.people.Count -ne 2) {
    $invite = Invoke-RestMethod "$origin/v1/couple" -WebSession $sessions.android -Method Post -Headers @{Origin=$origin} -ContentType 'application/json' -Body '{"action":"invite"}'
    if ($invite.token -notmatch '^[a-f0-9]{48}$') { throw 'QA invite creation failed' }
    $joined = Invoke-RestMethod "$origin/v1/couple" -WebSession $sessions.iphone -Method Post -Headers @{Origin=$origin} -ContentType 'application/json' -Body (@{action='join';token=$invite.token} | ConvertTo-Json -Compress)
    if (!$joined.ok) { throw 'QA invite acceptance failed' }
} elseif ($android.space.id -ne $iphone.space.id) {
    throw 'QA accounts are already in different couples. No existing relationship was changed.'
}
$android = Invoke-RestMethod "$origin/v1/couple" -WebSession $sessions.android
$iphone = Invoke-RestMethod "$origin/v1/couple" -WebSession $sessions.iphone
$statusRequest = @{action='pushStatus'; device=[guid]::NewGuid().ToString()}
$push = Invoke-RestMethod "$origin/v1/couple" -WebSession $sessions.iphone -Method Post -Headers @{Origin=$origin} -ContentType 'application/json' -Body ($statusRequest | ConvertTo-Json -Compress)
[pscustomobject]@{
    Paired = ($android.space.id -eq $iphone.space.id -and $android.space.people.Count -eq 2)
    WebPushConfigured = [bool]$push.webKey
    FcmConfigured = $push.android -eq $true
}
