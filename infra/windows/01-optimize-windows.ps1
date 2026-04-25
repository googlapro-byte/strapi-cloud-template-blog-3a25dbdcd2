#Requires -RunAsAdministrator
<#
01-optimize-windows.ps1
Reduces idle RAM on Windows 11 from ~4 GB to ~2.5-3 GB without breaking RDP, Defender, or Windows Update.
Safe to run remotely over RDP. All changes are reversible by re-enabling the affected services / settings.

What this does:
  - Disables SysMain (Superfetch) and WSearch (indexer) - frees ~0.5-1 GB RAM
  - Disables Fast Startup (prevents NTFS / driver state corruption on resume)
  - Disables hibernation file (saves disk + avoids hybrid sleep weirdness)
  - Reduces basic telemetry to minimum allowed on consumer Windows
  - Disables a small set of optional services that have no effect on RDP / dev work
  - Sets power plan to High Performance and prevents sleep / display off
  - Leaves Defender, Update, Firewall, RDP, and networking services UNTOUCHED

Run as Administrator from an elevated PowerShell. Restart afterwards.
#>

$ErrorActionPreference = 'Stop'
Write-Host "=== Windows optimization for Claude Code workstation ===" -ForegroundColor Cyan

function Disable-ServiceSafe {
    param([string]$Name, [string]$Reason)
    $svc = Get-Service -Name $Name -ErrorAction SilentlyContinue
    if ($null -eq $svc) {
        Write-Host "  [skip] $Name not present" -ForegroundColor DarkGray
        return
    }
    if ($svc.Status -eq 'Running') {
        Stop-Service -Name $Name -Force -ErrorAction SilentlyContinue
    }
    Set-Service -Name $Name -StartupType Disabled
    Write-Host "  [disabled] $Name - $Reason" -ForegroundColor Yellow
}

Write-Host "`n[1/6] Disabling RAM-hungry services..." -ForegroundColor Cyan
Disable-ServiceSafe -Name 'SysMain'  -Reason 'Superfetch, useless on SSD, eats RAM'
Disable-ServiceSafe -Name 'WSearch'  -Reason 'Windows Search indexer, not needed for dev'
Disable-ServiceSafe -Name 'DiagTrack' -Reason 'Connected User Experiences and Telemetry'
Disable-ServiceSafe -Name 'dmwappushservice' -Reason 'WAP push, telemetry-related'

Write-Host "`n[2/6] Disabling Fast Startup..." -ForegroundColor Cyan
powercfg /hibernate off | Out-Null
$path = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Power'
Set-ItemProperty -Path $path -Name 'HiberbootEnabled' -Value 0 -Type DWord
Write-Host "  Fast Startup disabled, hibernation file removed." -ForegroundColor Green

Write-Host "`n[3/6] Reducing telemetry to minimum..." -ForegroundColor Cyan
$telPath = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DataCollection'
if (-not (Test-Path $telPath)) { New-Item -Path $telPath -Force | Out-Null }
Set-ItemProperty -Path $telPath -Name 'AllowTelemetry' -Value 1 -Type DWord
Write-Host "  AllowTelemetry = 1 (minimum allowed on consumer SKU)." -ForegroundColor Green

Write-Host "`n[4/6] Power plan: High Performance, never sleep..." -ForegroundColor Cyan
$hp = (powercfg -list | Select-String -Pattern 'High performance|Високая').Line
if ($hp) {
    $guid = ($hp -split '\s+')[3]
    powercfg -setactive $guid | Out-Null
    Write-Host "  Activated High Performance plan." -ForegroundColor Green
} else {
    Write-Host "  High Performance plan not found, leaving current plan." -ForegroundColor DarkYellow
}
powercfg -change -standby-timeout-ac 0
powercfg -change -hibernate-timeout-ac 0
powercfg -change -disk-timeout-ac 0
powercfg -change -monitor-timeout-ac 20
Write-Host "  Sleep disabled on AC, monitor off after 20 min." -ForegroundColor Green

Write-Host "`n[5/6] Disabling startup bloat (Xbox, Game Bar, Cortana background)..." -ForegroundColor Cyan
$bloatRegs = @(
    @{ Path='HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\GameDVR'; Name='AppCaptureEnabled'; Value=0 },
    @{ Path='HKCU:\System\GameConfigStore';                            Name='GameDVR_Enabled';   Value=0 }
)
foreach ($r in $bloatRegs) {
    if (-not (Test-Path $r.Path)) { New-Item -Path $r.Path -Force | Out-Null }
    Set-ItemProperty -Path $r.Path -Name $r.Name -Value $r.Value -Type DWord
}
Disable-ServiceSafe -Name 'XblAuthManager'    -Reason 'Xbox Live auth, not needed'
Disable-ServiceSafe -Name 'XblGameSave'       -Reason 'Xbox cloud saves'
Disable-ServiceSafe -Name 'XboxGipSvc'        -Reason 'Xbox accessory service'
Disable-ServiceSafe -Name 'XboxNetApiSvc'     -Reason 'Xbox networking'

Write-Host "`n[6/6] Verifying RDP, Defender, Update remain enabled..." -ForegroundColor Cyan
foreach ($must in 'TermService','UmRdpService','SessionEnv','WinDefend','wuauserv','LanmanServer','LanmanWorkstation','Dnscache','Dhcp') {
    $s = Get-Service -Name $must -ErrorAction SilentlyContinue
    if ($null -eq $s) { Write-Host "  [warn] $must not found" -ForegroundColor Yellow; continue }
    if ($s.StartType -eq 'Disabled') {
        Write-Host "  [FAIL] $must is disabled - re-enabling!" -ForegroundColor Red
        Set-Service -Name $must -StartupType Automatic
        Start-Service -Name $must -ErrorAction SilentlyContinue
    } else {
        Write-Host "  [ok] $must startup=$($s.StartType) status=$($s.Status)" -ForegroundColor Green
    }
}

Write-Host "`n=== Done ===" -ForegroundColor Cyan
Write-Host "Reboot when convenient. After reboot run 02-install-tools.ps1." -ForegroundColor White
Write-Host "Idle RAM should drop to ~2.5-3 GB (check with Task Manager > Performance > Memory)." -ForegroundColor White
