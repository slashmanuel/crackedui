# Packs the built app as an MSIX for the Microsoft Store. Usage: pack.ps1 <exe> <version a.b.c.d> <out.msix>
param([Parameter(Mandatory)][string]$Exe, [Parameter(Mandatory)][string]$Version, [Parameter(Mandatory)][string]$Out)
$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^\d+\.\d+\.\d+\.\d+$') { throw "version must look like 1.2.3.4, got $Version" }
$sdk = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe' | Sort-Object FullName | Select-Object -Last 1
if (-not $sdk) { throw 'makeappx.exe not found: the Windows SDK is needed' }
$here = $PSScriptRoot
$layout = Join-Path ([IO.Path]::GetTempPath()) "crackedui-msix-$PID"
Remove-Item $layout -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory "$layout\Assets" | Out-Null
Copy-Item $Exe "$layout\crackedui-desktop.exe"
foreach ($i in 'StoreLogo', 'Square150x150Logo', 'Square44x44Logo') { Copy-Item "$here\..\src-tauri\icons\$i.png" "$layout\Assets\" }
(Get-Content "$here\AppxManifest.xml" -Raw).Replace('$VERSION$', $Version) | Set-Content "$layout\AppxManifest.xml" -Encoding utf8
& $sdk.FullName pack /o /d $layout /p $Out
if ($LASTEXITCODE) { throw "makeappx failed ($LASTEXITCODE)" }
Remove-Item $layout -Recurse -Force
