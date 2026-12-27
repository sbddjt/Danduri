param([Parameter(Mandatory)][ValidateSet('android','iphone')][string]$Device)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$path = Join-Path $root ".handoff/push-secrets/qa-login-$Device.dpapi"
$password = [Net.NetworkCredential]::new('', (Get-Content -LiteralPath $path -Raw | ConvertTo-SecureString)).Password
Add-Type -AssemblyName System.Windows.Forms
[void][Windows.Forms.MessageBox]::Show(("아이디  qa$Device" + [Environment]::NewLine + "비밀번호  $password"), '단둘이 실기기 시험 로그인')
