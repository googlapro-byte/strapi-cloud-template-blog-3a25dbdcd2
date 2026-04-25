<#
pretool-guard.ps1
PreToolUse hook for Claude Code on Windows. Reads the tool invocation JSON from stdin
and blocks (exit 2) anything that matches a destructive pattern that the allow/ask lists
might miss because of quoting or pipelines.

Install location: %USERPROFILE%\.claude\hooks\pretool-guard.ps1
Wire-up: hooks.PreToolUse in %USERPROFILE%\.claude\settings.json

Exit codes:
  0  - allow
  2  - block (Claude will surface the message to the user and not run the tool)
#>

$ErrorActionPreference = 'Stop'

$raw = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($raw)) { exit 0 }

try {
    $input = $raw | ConvertFrom-Json
} catch {
    # If we can't parse, fail safe - allow, log to stderr
    [Console]::Error.WriteLine("pretool-guard: could not parse stdin JSON: $($_.Exception.Message)")
    exit 0
}

if ($input.tool_name -ne 'Bash') { exit 0 }
$cmd = [string]$input.tool_input.command
if ([string]::IsNullOrWhiteSpace($cmd)) { exit 0 }

# Patterns that should never run without an explicit human go-ahead in chat,
# even if they slipped through allowlist matching due to compound shells.
$forbidden = @(
    @{ Pattern = 'rm\s+-rf\s+/(?!tmp\b|var/tmp\b)'; Reason = 'rm -rf at filesystem root' },
    @{ Pattern = 'Remove-Item\s+.*-Recurse\s+.*-Force.*[A-Z]:\\'; Reason = 'Recursive force-delete on a drive root' },
    @{ Pattern = '\bDROP\s+(DATABASE|TABLE|SCHEMA)\b'; Reason = 'SQL DROP without explicit approval' },
    @{ Pattern = '\bTRUNCATE\s+TABLE\b'; Reason = 'TRUNCATE without explicit approval' },
    @{ Pattern = 'gcloud\s+(projects|billing|iam)\s+'; Reason = 'GCP project / billing / IAM change' },
    @{ Pattern = 'gcloud\s+compute\s+firewall-rules\s+(create|update).*0\.0\.0\.0/0'; Reason = 'Opening firewall to 0.0.0.0/0' },
    @{ Pattern = 'terraform\s+(apply|destroy)\b'; Reason = 'terraform apply/destroy must be confirmed in chat' },
    @{ Pattern = 'git\s+push\s+(--force|-f)\b'; Reason = 'Force push' },
    @{ Pattern = 'git\s+reset\s+--hard\b'; Reason = 'git reset --hard' },
    @{ Pattern = 'shutdown\s+/[sr]\b'; Reason = 'System shutdown or reboot' },
    @{ Pattern = 'format\s+[a-zA-Z]:\\'; Reason = 'Disk format' },
    @{ Pattern = ':\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:'; Reason = 'Fork bomb' }
)

foreach ($rule in $forbidden) {
    if ($cmd -match $rule.Pattern) {
        $msg = "Blocked by pretool-guard: $($rule.Reason). Command: $cmd"
        [Console]::Error.WriteLine($msg)
        # Emit a structured response Claude can show to the user
        $resp = @{
            decision = 'block'
            reason   = $rule.Reason
        } | ConvertTo-Json -Compress
        [Console]::Out.WriteLine($resp)
        exit 2
    }
}

exit 0
