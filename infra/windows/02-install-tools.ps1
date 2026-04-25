#Requires -RunAsAdministrator
<#
02-install-tools.ps1
Installs base toolchain via winget: Git, Node (via nvm-windows), Python, Docker Desktop,
Google Cloud SDK, Windows Terminal. Idempotent - re-running skips already installed packages.

Run as Administrator. After Docker Desktop install, you must reboot once and start it manually
to accept the EULA. After that 03-install-claude.ps1 can run.
#>

$ErrorActionPreference = 'Stop'
Write-Host "=== Installing base toolchain via winget ===" -ForegroundColor Cyan

# Verify winget exists
if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host "winget not found. Install 'App Installer' from Microsoft Store first." -ForegroundColor Red
    exit 1
}

$packages = @(
    @{ Id='Git.Git';                     Reason='Git CLI' },
    @{ Id='CoreyButler.NVMforWindows';   Reason='Node version manager (nvm-windows)' },
    @{ Id='Python.Python.3.12';          Reason='Python 3.12' },
    @{ Id='Docker.DockerDesktop';        Reason='Docker Desktop (RAG Postgres + dev containers)' },
    @{ Id='Google.CloudSDK';             Reason='gcloud CLI for GCP automation' },
    @{ Id='Microsoft.WindowsTerminal';   Reason='Better terminal' },
    @{ Id='Microsoft.PowerShell';        Reason='PowerShell 7 (pwsh)' },
    @{ Id='OpenJS.NodeJS.LTS';           Reason='Node.js LTS as fallback if nvm not used yet' }
)

foreach ($p in $packages) {
    Write-Host "`n--> $($p.Id) ($($p.Reason))" -ForegroundColor Cyan
    $installed = winget list --id $p.Id --exact --accept-source-agreements 2>$null | Select-String -Pattern $p.Id
    if ($installed) {
        Write-Host "    already installed, skipping." -ForegroundColor DarkGray
        continue
    }
    winget install --id $p.Id --exact --silent --accept-package-agreements --accept-source-agreements
    if ($LASTEXITCODE -ne 0) {
        Write-Host "    [warn] winget exit code $LASTEXITCODE for $($p.Id)" -ForegroundColor Yellow
    }
}

Write-Host "`n=== Post-install steps ===" -ForegroundColor Cyan
Write-Host "1. CLOSE this PowerShell and open a new one (PATH refresh)." -ForegroundColor White
Write-Host "2. Reboot Windows once - Docker Desktop and nvm need it." -ForegroundColor White
Write-Host "3. Start Docker Desktop manually, accept EULA, switch to Linux containers if asked." -ForegroundColor White
Write-Host "4. In new shell run:  nvm install lts ; nvm use lts" -ForegroundColor White
Write-Host "5. Then run 03-install-claude.ps1." -ForegroundColor White
