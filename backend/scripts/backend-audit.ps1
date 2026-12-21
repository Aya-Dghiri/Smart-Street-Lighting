
$ErrorActionPreference = "Continue"

$backend = Split-Path $PSScriptRoot -Parent
$root = Split-Path $backend -Parent
Set-Location $root

$results = @()

function Check-File {
    param([string]$Path)

    if (Test-Path $Path) {
        $script:results += "[OK] File: $Path"
    }
    else {
        $script:results += "[MISSING] File: $Path"
    }
}

function Check-Pattern {
    param(
        [string]$Path,
        [string]$Pattern,
        [string]$Label
    )

    $fullPath = Join-Path $root $Path

    if (-not (Test-Path $fullPath)) {
        $script:results += "[SKIP] $Label - file missing"
        return
    }

    $content = Get-Content $fullPath -Raw

    if ($content -match $Pattern) {
        $script:results += "[OK] $Label"
    }
    else {
        $script:results += "[REVIEW] $Label"
    }
}

$results += "SMART STREET LIGHTING - BACKEND AUDIT"
$results += "======================================"

$files = @(
    "backend\server.js",
    "backend\package.json",
    "backend\.env.example",
    "backend\models\User.js",
    "backend\models\Device.js",
    "backend\models\Telemetry.js",
    "backend\models\Alert.js",
    "backend\models\AuditLog.js",
    "backend\middleware\auth.js",
    "backend\routes\auth.js",
    "backend\routes\users.js",
    "backend\routes\alerts.js",
    "backend\routes\audit.js",
    "backend\services\alertService.js",
    "backend\services\auditService.js",
    "backend\scripts\smoke-test.ps1",
    "backend\scripts\mqtt-validation.js",
    "documentation\01_Backend_Architecture.md",
    "documentation\02_API_REST.md",
    "documentation\03_MQTT_MongoDB.md",
    "documentation\04_Security_Alerts_Audit.md",
    "documentation\05_Tests_Backend.md",
    "documentation\06_Diagrammes_Techniques.md"
)

$results += ""
$results += "1. REQUIRED FILES"

foreach ($file in $files) {
    Check-File $file
}

$results += ""
$results += "2. SERVER IMPLEMENTATION"

$checks = @(
    @("backend\server.js", 'mqttClient\.on\(["'']message', "MQTT message handler"),
    @("backend\server.js", "telemetryProcessingQueues", "Per-device message queue"),
    @("backend\server.js", "OFFLINE_TIMEOUT", "Offline timeout"),
    @("backend\server.js", "LED_SET", "LED command"),
    @("backend\server.js", "api/energy/stats", "Energy statistics API"),
    @("backend\server.js", "api/telemetry", "Telemetry API"),
    @("backend\server.js", "api/devices", "Devices API"),
    @("backend\middleware\auth.js", "jwt.verify", "JWT verification"),
    @("backend\middleware\auth.js", "requireRole", "Role authorization"),
    @("backend\routes\auth.js", "bcrypt", "Password hashing/checking"),
    @("backend\services\alertService.js", "OFFLINE", "Offline alert handling"),
    @("backend\services\auditService.js", "recordAudit", "Audit logging")
)

foreach ($item in $checks) {
    Check-Pattern $item[0] $item[1] $item[2]
}

$results += ""
$results += "3. DEPENDENCIES"

$packagePath = Join-Path $backend "package.json"

if (Test-Path $packagePath) {
    try {
        $package = Get-Content $packagePath -Raw | ConvertFrom-Json
        $deps = @{}
        if ($package.dependencies) {
            $deps = $package.dependencies
        }

        $required = @(
            "express",
            "mongoose",
            "mqtt",
            "bcryptjs",
            "jsonwebtoken",
            "cors",
            "dotenv"
        )

        foreach ($dep in $required) {
            if ($deps.ContainsKey($dep)) {
                $results += "[OK] $dep"
            }
            else {
                $results += "[MISSING] $dep"
            }
        }
    }
    catch {
        $results += "[ERROR] Could not read package.json"
    }
}

$results += ""
$results += "4. GIT AND SECRET PROTECTION"

Push-Location $root

$ignored = git check-ignore backend/.env 2>$null
if ($LASTEXITCODE -eq 0) {
    $results += "[OK] backend/.env is ignored by Git"
}
else {
    $results += "[REVIEW] backend/.env ignore rule"
}

$trackedEnv = git ls-files -- backend/.env
if ([string]::IsNullOrWhiteSpace($trackedEnv)) {
    $results += "[OK] backend/.env is not tracked"
}
else {
    $results += "[WARNING] backend/.env is tracked"
}

$status = git status --short
if ([string]::IsNullOrWhiteSpace(($status -join ""))) {
    $results += "[OK] Git working tree clean"
}
else {
    $results += "[INFO] Git has uncommitted changes"
    $results += $status
}

Pop-Location

$results += ""
$results += "AUDIT FINISHED"
$results += "Static checks only - runtime tests are separate."

$results -join "`r`n"