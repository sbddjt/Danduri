param([Parameter(Mandatory)][string]$WranglerConfig)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$config = (Resolve-Path -LiteralPath $WranglerConfig).Path
$contents = Get-Content -LiteralPath $config -Raw
if ($contents -notmatch '(?m)^name\s*=\s*"danduri-push-staging"\s*$' -or
    $contents -notmatch '(?m)^database_name\s*=\s*"danduri-push-staging"\s*$' -or
    $contents -match 'REPLACE_WITH') { throw 'Use a configuration for the separate staging Worker and D1 only.' }
$vault = (Resolve-Path .handoff/push-secrets).Path
$npm = (Resolve-Path .handoff/out/node-npm/package/bin/npm-cli.js).Path
$env:npm_config_cache = (Resolve-Path .handoff/out).Path + '/push-npm-cache'
foreach ($item in @(
    @{Name='DANDURI_SOCIAL_SECRET'; File='qa-bridge.dpapi'},
    @{Name='STAGING_SEED_SECRET'; File='qa-seed.dpapi'},
    @{Name='DANDURI_VAPID_PRIVATE_KEY'; File='qa-vapid-private.dpapi'}
)) {
    $value = [Net.NetworkCredential]::new('', (Get-Content -LiteralPath (Join-Path $vault $item.File) -Raw |
        ConvertTo-SecureString)).Password
    $value | node $npm exec --yes --package=wrangler -- wrangler secret put $item.Name --config $config --name danduri-push-staging
    if ($LASTEXITCODE -ne 0) { throw "Wrangler failed to store $($item.Name)." }
}
