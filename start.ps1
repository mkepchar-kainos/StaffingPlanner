$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$nodeDir = Join-Path $env:LOCALAPPDATA "node\node-v22.12.0-win-x64"
if (Test-Path $nodeDir) { $env:PATH = "$nodeDir;$env:PATH" }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js not found. Install Node 20+ from https://nodejs.org" }
if (-not (Test-Path node_modules)) { npm install }
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

$dbUp = Get-NetTCPConnection -LocalPort 5433 -State Listen -ErrorAction SilentlyContinue
if (-not $dbUp) {
  Start-Process powershell -ArgumentList "-NoExit","-Command","`$env:PATH='$env:PATH'; Set-Location '$PSScriptRoot'; npm run db:local"
  Start-Sleep 12
  npx prisma migrate deploy
}

Start-Job { Start-Sleep 8; Start-Process "http://localhost:3000" } | Out-Null
npm run dev
