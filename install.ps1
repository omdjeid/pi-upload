$ErrorActionPreference = "Stop"
$PiDir = Join-Path $env:USERPROFILE ".pi"
$AgentDir = Join-Path $PiDir "agent"
$ExtensionsDir = Join-Path $AgentDir "extensions"
$PackagesDir = Join-Path $PiDir "packages"
$PackageTarget = Join-Path $PackagesDir "pi-upload"

New-Item -ItemType Directory -Force -Path $ExtensionsDir | Out-Null
New-Item -ItemType Directory -Force -Path $PackagesDir | Out-Null

Copy-Item -Force "$PSScriptRoot\index.ts" (Join-Path $ExtensionsDir "pi-file-upload.ts")
if (Test-Path $PackageTarget) { Remove-Item -Recurse -Force $PackageTarget }
Copy-Item -Recurse $PSScriptRoot $PackageTarget -Exclude ".git"

$SettingsPath = Join-Path $AgentDir "settings.json"
if (Test-Path $SettingsPath) {
  $settings = Get-Content $SettingsPath -Raw | ConvertFrom-Json
  if (-not $settings.packages) { $settings | Add-Member -MemberType NoteProperty -Name packages -Value @() }
  $source = "file:///$($PackageTarget.Replace('\','/'))"
  if ($settings.packages -notcontains $source) { $settings.packages += $source }
  $settings | ConvertTo-Json -Depth 20 | Set-Content $SettingsPath -Encoding UTF8
}

Write-Host "Installed pi-upload. Restart Pi, then try /attach or /upload."
