$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$store = Join-Path $root '.handoff/push-secrets'
New-Item -ItemType Directory -Path $store -Force | Out-Null

function ToBase64Url([byte[]]$bytes) {
    [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
}

function WriteProtected([string]$target, [string]$value) {
    if (Test-Path -LiteralPath $target) { throw "Secret already exists. Existing keys were preserved." }
    $protected = ConvertFrom-SecureString (ConvertTo-SecureString $value -AsPlainText -Force)
    [IO.File]::WriteAllText($target, $protected)
}

$privatePath = Join-Path $store 'qa-vapid-private.dpapi'
$publicPath = Join-Path $store 'qa-vapid-public.txt'
if (!(Test-Path -LiteralPath $privatePath) -and !(Test-Path -LiteralPath $publicPath)) {
    $vapid = [Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve+NamedCurves]::nistP256)
    try {
        $key = $vapid.ExportParameters($true)
        $point = [byte[]](@(4) + $key.Q.X + $key.Q.Y)
        WriteProtected $privatePath (ToBase64Url $key.D)
        [IO.File]::WriteAllText($publicPath, (ToBase64Url $point))
        [Array]::Clear($key.D, 0, $key.D.Length)
    } finally { $vapid.Dispose() }
}
if (!(Test-Path -LiteralPath $privatePath) -or !(Test-Path -LiteralPath $publicPath)) {
    throw 'Incomplete VAPID pair. Existing files were preserved.'
}
foreach ($name in @('qa-bridge', 'qa-seed', 'qa-drain')) {
    $target = Join-Path $store "$name.dpapi"
    if (!(Test-Path -LiteralPath $target)) {
        $random = [Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
        WriteProtected $target ([Convert]::ToHexString($random).ToLowerInvariant())
        [Array]::Clear($random, 0, $random.Length)
    }
}
Write-Output 'Local QA keys exist. Private values are encrypted for the current Windows account.'
