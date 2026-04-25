<#
03-install-claude.ps1
Installs Claude Code CLI on Windows, prepares C:\projects, clones the working repo,
and seeds %USERPROFILE%\.claude\ with a settings template.

Run in a non-elevated PowerShell (Claude Code is per-user). Requires Node.js (>= 18) and Git.

Manual step at the end: 'claude login' opens a browser for OAuth - log in with your Anthropic account.
#>

$ErrorActionPreference = 'Stop'
Write-Host "=== Installing Claude Code CLI ===" -ForegroundColor Cyan

# Sanity checks
foreach ($cmd in 'node','npm','git') {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Host "$cmd not found in PATH. Run 02-install-tools.ps1 first and reopen the shell." -ForegroundColor Red
        exit 1
    }
}

$nodeVer = (node --version)
Write-Host "Node version: $nodeVer" -ForegroundColor Green

# Install Claude Code globally via npm
Write-Host "`nInstalling @anthropic-ai/claude-code globally..." -ForegroundColor Cyan
npm install -g @anthropic-ai/claude-code
if ($LASTEXITCODE -ne 0) {
    Write-Host "npm install failed. Check network / npm config." -ForegroundColor Red
    exit 1
}

# Verify
$claudeCmd = Get-Command claude -ErrorAction SilentlyContinue
if ($null -eq $claudeCmd) {
    Write-Host "claude command not on PATH. Try: npm config get prefix - add that path to PATH manually." -ForegroundColor Yellow
} else {
    Write-Host "claude installed at: $($claudeCmd.Source)" -ForegroundColor Green
    claude --version
}

# Prepare projects directory
$projectsDir = 'C:\projects'
if (-not (Test-Path $projectsDir)) {
    New-Item -ItemType Directory -Path $projectsDir | Out-Null
    Write-Host "Created $projectsDir" -ForegroundColor Green
}

# Clone the main working repo if not already present
$repoName = 'strapi-cloud-template-blog-3a25dbdcd2'
$repoPath = Join-Path $projectsDir $repoName
if (-not (Test-Path $repoPath)) {
    Write-Host "`nCloning $repoName..." -ForegroundColor Cyan
    Write-Host "(uses HTTPS; switch to SSH later by editing .git/config or via 'git remote set-url')" -ForegroundColor DarkGray
    git clone "https://github.com/googlapro-byte/$repoName.git" $repoPath
} else {
    Write-Host "$repoPath already exists, skipping clone." -ForegroundColor DarkGray
}

# Seed ~/.claude/ with settings template if user does not have one yet
$claudeDir = Join-Path $env:USERPROFILE '.claude'
if (-not (Test-Path $claudeDir)) { New-Item -ItemType Directory -Path $claudeDir | Out-Null }
$settingsDest = Join-Path $claudeDir 'settings.json'
$settingsTemplate = Join-Path $repoPath 'infra\claude-settings.json'
if ((Test-Path $settingsTemplate) -and -not (Test-Path $settingsDest)) {
    Copy-Item $settingsTemplate $settingsDest
    Write-Host "Seeded $settingsDest from template." -ForegroundColor Green
} elseif (Test-Path $settingsDest) {
    Write-Host "$settingsDest already exists, NOT overwriting. Merge manually if needed." -ForegroundColor DarkYellow
}

Write-Host "`n=== Next manual step ===" -ForegroundColor Cyan
Write-Host "Run:  claude login" -ForegroundColor White
Write-Host "Authenticate with your Anthropic account in the browser." -ForegroundColor White
Write-Host "Then run 04-remote-control-task.ps1 to register the autostart task." -ForegroundColor White
