#Requires -RunAsAdministrator
<#
04-remote-control-task.ps1
Registers a Windows Scheduled Task that auto-starts Claude Code Remote Control on user logon.
The task restarts the process up to 3 times if it crashes, and logs output to %USERPROFILE%\.claude\remote-control.log.

Run as Administrator. Pass -User to target a specific local account; default is the current user.
#>

[CmdletBinding()]
param(
    [string]$User = "$env:USERDOMAIN\$env:USERNAME",
    [string]$SessionName = 'Main Dev'
)

$ErrorActionPreference = 'Stop'
Write-Host "=== Registering ClaudeRemoteControl scheduled task ===" -ForegroundColor Cyan

$taskName = 'ClaudeRemoteControl'
$logDir = Join-Path $env:USERPROFILE '.claude'
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
$logFile = Join-Path $logDir 'remote-control.log'

# Resolve claude.cmd path (npm global on Windows installs claude.cmd next to claude.ps1)
$claudeCmd = Get-Command claude -ErrorAction SilentlyContinue
if ($null -eq $claudeCmd) {
    Write-Host "claude not on PATH. Run 03-install-claude.ps1 first." -ForegroundColor Red
    exit 1
}

# We invoke via cmd.exe so output redirection works regardless of PowerShell host
$cmdPath = "$env:WINDIR\System32\cmd.exe"
$claudeBin = $claudeCmd.Source
$arguments = "/c `"`"$claudeBin`" remote-control --name `"$SessionName`" --persist >> `"$logFile`" 2>&1`""

# Remove existing task with the same name
Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue | Unregister-ScheduledTask -Confirm:$false

$action  = New-ScheduledTaskAction  -Execute $cmdPath -Argument $arguments
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $User
$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -StartWhenAvailable `
    -ExecutionTimeLimit (New-TimeSpan -Days 0) `
    -MultipleInstances IgnoreNew

$principal = New-ScheduledTaskPrincipal -UserId $User -LogonType Interactive -RunLevel Limited

Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Principal $principal `
    -Description 'Claude Code Remote Control - persistent shared session for Mac and mobile clients' | Out-Null

Write-Host "Task '$taskName' registered for user $User." -ForegroundColor Green
Write-Host "Trigger: At logon. Action: $cmdPath $arguments" -ForegroundColor DarkGray

Write-Host "`nStarting task now..." -ForegroundColor Cyan
Start-ScheduledTask -TaskName $taskName
Start-Sleep -Seconds 5

# Show status and grab session URL/QR if claude exposes it
$task = Get-ScheduledTask -TaskName $taskName
$info = Get-ScheduledTaskInfo -TaskName $taskName
Write-Host "State: $($task.State)  LastRunTime: $($info.LastRunTime)  LastTaskResult: $($info.LastTaskResult)" -ForegroundColor Green

Write-Host "`nTail of $logFile (Ctrl+C to stop watching):" -ForegroundColor Cyan
if (Test-Path $logFile) {
    Get-Content $logFile -Tail 40
} else {
    Write-Host "(no log yet, give it a few seconds and inspect manually)" -ForegroundColor DarkYellow
}

Write-Host "`n=== Next steps ===" -ForegroundColor Cyan
Write-Host "1. Find the join URL/QR in the log above (or run: claude remote-control status)." -ForegroundColor White
Write-Host "2. On Mac: Claude Code Desktop -> Add Remote Session -> paste URL or scan QR." -ForegroundColor White
Write-Host "3. On phone: Claude app -> Remote Sessions -> 'Main Dev' or scan QR." -ForegroundColor White
Write-Host "4. Allow push notifications on phone (for tool approvals)." -ForegroundColor White
Write-Host "5. From the joined session, ask Claude to run 05-rag-stack.ps1 - Claude on PC takes over from here." -ForegroundColor White
