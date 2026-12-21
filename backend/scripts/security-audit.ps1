
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$backend = Join-Path $root "backend"
Set-Location $root

$results = @("SMART STREET LIGHTING - SECURITY AUDIT","===================================")

function Inspect {
    param($File, $Pattern, $Label)
    $path = Join-Path $root $File
    if (Test-Path $path) {
        $content = Get-Content $path -Raw
        if ($content -match $Pattern) {
            $script:results += "[OK] $Label"
        } else {
            $script:results += "[REVIEW] $Label"
        }
    } else {
        $script:results += "[MISSING] $File"
    }
}

$results += "`n1. AUTHENTICATION"

Inspect "backend\middleware\auth.js" "jwt\.verify" "JWT token verification"
Inspect "backend\middleware\auth.js" "User\.findById" "User reloaded from database"
Inspect "backend\routes\auth.js" "bcrypt" "Password comparison"
Inspect "backend\routes\auth.js" "expiresIn" "JWT expiration configured"
Inspect "backend\models\User.js" "select:\s*false" "Password excluded from default queries"

$results += "`n2. AUTHORIZATION"

Inspect "backend\middleware\auth.js" "requireRole" "Role-based authorization"
Inspect "backend\routes\users.js" "requireRole" "User management protected"
Inspect "backend\routes\audit.js" "requireRole" "Audit endpoint protected"
Inspect "backend\routes\alerts.js" "authenticateToken" "Alert routes authenticated"
Inspect "backend\server.js" "authorizedUsers" "Device-level user authorization"

$results += "`n3. INPUT VALIDATION"

Inspect "backend\server.js" "Number\.isFinite" "Numeric input validation"
Inspect "backend\server.js" "OFFLINE_TIMEOUT" "Telemetry freshness protection"
Inspect "backend\server.js" "receivedTimestamp" "MQTT timestamp validation"
Inspect "backend\models\Telemetry.js" "min:\s*0" "Telemetry lower bound"
Inspect "backend\models\Telemetry.js" "max:\s*100" "Telemetry upper bound"

$results += "`n4. SECRET PROTECTION"

Inspect "backend\.gitignore" "\.env" "Backend environment ignore rules"
Inspect ".gitignore" "\.env" "Root environment ignore rules"
Inspect "backend\.env.example" "JWT_SECRET" "Example JWT configuration"

$tracked = git ls-files
if ($tracked -match '(^|/)\\.env($|\.)' -and $tracked -notmatch '\.env\.example$') {
    $results += "[WARNING] Possible environment file tracked by Git"
} else {
    $results += "[OK] No tracked environment file detected"
}

$results += "`n5. SECURITY REVIEW NOTES"
$results += "[INFO] Static inspection only; no live penetration test performed."
$results += "[INFO] TLS, deployment configuration and physical-device security require separate review."

$results += "`nAUDIT COMPLETE"
$results -join "`r`n"