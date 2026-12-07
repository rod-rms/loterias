# Registers (or removes) the Windows scheduled task for the local data runner (DATA-002).
# See docs/ops/LOCAL_DATA_RUNNER.md. User-level task, no administrator rights intended, no secrets.
#
#   powershell -ExecutionPolicy Bypass -File scripts\ops\install-local-runner.ps1            # install
#   powershell -ExecutionPolicy Bypass -File scripts\ops\install-local-runner.ps1 -Uninstall # remove
#   add -WhatIf to see what would happen without changing anything
#
# Keep this file ASCII-only: Windows PowerShell 5.1 reads BOM-less files as ANSI.
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$ClonePath = "D:\Apps\Loterias-updater",
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"
$TaskName = "LotoAtlas Local Data Runner"
$RepoUrl = "https://github.com/rod-rms/loterias.git"
$Times = @("07:00", "12:00", "16:00", "22:15", "23:15")

if ($Uninstall) {
    if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
        if ($PSCmdlet.ShouldProcess($TaskName, "Unregister scheduled task")) {
            Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
            Write-Host "Task removed. The clone ($ClonePath) and the logs were left in place."
        }
    } else {
        Write-Host "Task '$TaskName' is not registered; nothing to remove."
    }
    return
}

function Invoke-Git {
    $output = & git @args
    if ($LASTEXITCODE -ne 0) { throw "git $($args -join ' ') failed with exit code $LASTEXITCODE" }
    return $output
}

$node = (Get-Command node.exe).Source
$null = Get-Command git.exe
$null = Get-Command gh.exe
& gh auth status | Out-Null
if ($LASTEXITCODE -ne 0) { throw "gh is not authenticated: run 'gh auth login' first." }

# The schedule is written in local time and meant as BRT.
if ([System.TimeZoneInfo]::Local.BaseUtcOffset.TotalHours -ne -3) {
    throw "This computer is not on UTC-3 (BRT); adjust the schedule before installing."
}

if (-not (Test-Path $ClonePath)) {
    if ($PSCmdlet.ShouldProcess($ClonePath, "Clone $RepoUrl")) { Invoke-Git clone $RepoUrl $ClonePath }
}
if (-not (Test-Path (Join-Path $ClonePath ".git"))) { throw "$ClonePath is not a git clone." }

# The runner resets this clone to origin/main, so refuse anything that looks like a working copy.
if ((Invoke-Git -C $ClonePath remote get-url origin) -notmatch "rod-rms/loterias(\.git)?$") { throw "$ClonePath is not a clone of rod-rms/loterias." }
$branches = @(Invoke-Git -C $ClonePath for-each-ref --format="%(refname:short)" refs/heads)
if (($branches.Count -ne 1) -or ($branches[0] -ne "main")) { throw "$ClonePath must have exactly one local branch, 'main' (found: $($branches -join ', '))." }
if (Invoke-Git -C $ClonePath status --porcelain) { throw "$ClonePath has uncommitted or untracked files." }
Invoke-Git -C $ClonePath fetch origin --prune
if ((Invoke-Git -C $ClonePath rev-list --count origin/main..main) -ne "0") { throw "$ClonePath has local commits that are not on origin/main." }
if ($PSCmdlet.ShouldProcess($ClonePath, "Fast-forward main and mark as dedicated runner clone")) {
    Invoke-Git -C $ClonePath merge --ff-only origin/main
    Set-Content -Path (Join-Path $ClonePath ".git\lotoatlas-runner-clone") -Value "Dedicated clone of the LotoAtlas local data runner. It is reset to origin/main on every run." -Encoding ascii
}

$script = Join-Path $ClonePath "scripts\ops\local-data-runner.mjs"
if (-not (Test-Path $script)) { throw "$script not found: is the runner merged into main?" }

# powershell hides the console window and hands node's exit code to Task Scheduler.
$command = "& '$node' '$script'; exit `$LASTEXITCODE"
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -Command `"$command`"" -WorkingDirectory $ClonePath
$triggers = $Times | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ }
# Missed starts run as soon as possible; "wake to run" stays off (the default).
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
# Interactive logon: runs only while the user is logged on, which is where the git/gh credentials are available.
$principal = New-ScheduledTaskPrincipal -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited

if ($PSCmdlet.ShouldProcess($TaskName, "Register scheduled task at $($Times -join ', ') daily")) {
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Description "Updates the LotoAtlas datasets and publishes data files only to main (DATA-002)." -Force | Out-Null
    Write-Host "Task '$TaskName' registered ($($Times -join ', ') daily). It has NOT been run now."
}
