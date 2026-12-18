<#
.SYNOPSIS
PowerShell runner for standalone skill repository sql-backup-pitr-restore-drills.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/sql-backup-pitr-restore-drills'
)

$ErrorActionPreference = 'Stop'
$SkillId = '067'
$SkillSlug = 'sql-backup-pitr-restore-drills'
$RepoUrl = 'https://github.com/vbc-official/sql-backup-pitr-restore-drills.git'

$RequiredInputs = @(
    @{ Field = 'RPO & RTO Targets'; Detail = 'Maximum acceptable data loss (e.g., RPO <= 5 min) and recovery time (e.g., RTO <= 30 min).' },
    @{ Field = 'Database Size & WAL Rate'; Detail = 'Total DB size in GB/TB and daily WAL/binlog volume.' },
    @{ Field = 'Engine & Tooling'; Detail = 'PostgreSQL (pgBackRest, WAL-G, Barman, RDS/Cloud SQL) or MySQL (xtrabackup).' },
    @{ Field = 'Compliance & Retention'; Detail = 'Required retention periods (e.g., 7d PITR, 30d daily, 12m monthly).' }
)
$Checklist = @(
    'Backup & PITR architecture configuration (pgBackRest/WAL-G/managed).',
    'Step-by-step PITR recovery runbook with recovery_target_time commands.',
    'Isolated restore drill log recording measured RTO, RPO, and integrity checks.',
    'Alerting rules for pg_stat_archiver failures and stale backups.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Automated Backups, Point-in-Time Recovery (PITR), and Restore Drills'
            Category = 'Database & SQL Engineering'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
