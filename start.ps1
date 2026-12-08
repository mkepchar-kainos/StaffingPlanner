$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$nodeDir = Join-Path $env:LOCALAPPDATA "node\node-v22.12.0-win-x64"
if (Test-Path $nodeDir) { $env:PATH = "$nodeDir;$env:PATH" }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js not found. Install Node 20+ from https://nodejs.org" }
if (-not (Test-Path node_modules)) { npm install }

Start-Job { Start-Sleep 8; Start-Process "http://localhost:3000" } | Out-Null
npm run dev
