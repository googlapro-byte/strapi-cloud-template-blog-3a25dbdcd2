<#
05-rag-stack.ps1
Brings up the local RAG Postgres+pgvector stack via Docker Desktop.
Idempotent - re-running just re-applies the compose file.

Run in a non-elevated PowerShell after Docker Desktop is started and shows 'Engine running'.
This script can be invoked by Claude on the PC itself once Remote Control is live.
#>

$ErrorActionPreference = 'Stop'
Write-Host "=== Starting local RAG stack ===" -ForegroundColor Cyan

# Locate the rag-stack directory next to this script
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ragDir = Join-Path $scriptDir 'rag-stack'
if (-not (Test-Path $ragDir)) {
    Write-Host "rag-stack folder not found next to script: $ragDir" -ForegroundColor Red
    exit 1
}

Set-Location $ragDir

# Ensure .env exists
$envFile = Join-Path $ragDir '.env'
if (-not (Test-Path $envFile)) {
    Write-Host ".env not found in $ragDir." -ForegroundColor Yellow
    Write-Host "Generating one with a random password..." -ForegroundColor Cyan
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pwd = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('/','_').Replace('+','-')
    "RAG_DB_PASSWORD=$pwd" | Set-Content -Path $envFile -Encoding ASCII
    Write-Host "Generated $envFile (keep it private; loss = lose RAG data unless you have backups)." -ForegroundColor Green
}

# Check Docker is reachable
docker info > $null 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "Docker not running. Start Docker Desktop, wait until 'Engine running', then re-run." -ForegroundColor Red
    exit 1
}

Write-Host "`nApplying docker-compose.yml..." -ForegroundColor Cyan
docker compose pull
docker compose up -d

Write-Host "`nWaiting for postgres healthcheck..." -ForegroundColor Cyan
$max = 30
for ($i=0; $i -lt $max; $i++) {
    $health = docker inspect -f '{{.State.Health.Status}}' rag-postgres 2>$null
    if ($health -eq 'healthy') {
        Write-Host "rag-postgres is healthy." -ForegroundColor Green
        break
    }
    Start-Sleep -Seconds 2
}

Write-Host "`nQuick connectivity check..." -ForegroundColor Cyan
docker exec rag-postgres psql -U rag -d rag -c "\dx" | Write-Host
docker exec rag-postgres psql -U rag -d rag -c "\dt" | Write-Host

Write-Host "`n=== RAG stack ready ===" -ForegroundColor Cyan
Write-Host "Connection (host): localhost:5433  user=rag  db=rag" -ForegroundColor White
Write-Host "Password is in $envFile" -ForegroundColor White
Write-Host "Embedding column is vector(1536). Adjust init.sql + recreate volume if you switch to a different dim." -ForegroundColor DarkGray
