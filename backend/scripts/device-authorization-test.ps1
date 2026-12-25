
$ErrorActionPreference = "Stop"
$base = "http://localhost:3000"
$results = [System.Collections.Generic.List[string]]::new()
$passed = 0
$failed = 0

function Test-Status {
    param($Name, $Path, $Headers, $Expected)

    try {
        $response = Invoke-WebRequest -Uri "$base$Path" -Headers $Headers -UseBasicParsing -TimeoutSec 10
        $status = [int]$response.StatusCode
    }
    catch {
        if ($_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
        } else {
            $status = 0
        }
    }

    if ($status -eq $Expected) {
        $script:passed++
        $script:results.Add("[OK] $Name : HTTP $status")
    } else {
        $script:failed++
        $script:results.Add("[FAIL] $Name : attendu $Expected, obtenu $status")
    }
}

$results.Add("DEVICE-LEVEL AUTHORIZATION TEST")
$results.Add("================================")

# Load ADMIN credentials locally without displaying them.
$envPath = Join-Path $PSScriptRoot "..\.env"
$adminEmail = $null
$adminPassword = $null

foreach ($line in (Get-Content $envPath)) {
    if ($line -match '^\s*ADMIN_EMAIL\s*=\s*(.*)$') {
        $adminEmail = $Matches[1].Trim().Trim('"').Trim("'")
    }
    if ($line -match '^\s*ADMIN_PASSWORD\s*=\s*(.*)$') {
        $adminPassword = $Matches[1].Trim().Trim('"').Trim("'")
    }
}

$adminToken = $null
try {
    $adminLogin = Invoke-RestMethod -Uri "$base/api/auth/login" -Method POST `
        -ContentType "application/json" `
        -Body (ConvertTo-Json @{email=$adminEmail;password=$adminPassword})
    $adminToken = $adminLogin.token
} catch {}

$adminPassword = $null
$adminEmail = $null

if (-not $adminToken) {
    throw "ADMIN login failed. No tests executed."
}

$adminHeaders = @{Authorization="Bearer $adminToken"}

# USER login.
$userPasswordSecure = Read-Host "Enter USER test password" -AsSecureString
$userPassword = [System.Net.NetworkCredential]::new("",$userPasswordSecure).Password

$userToken = $null
try {
    $userLogin = Invoke-RestMethod -Uri "$base/api/auth/login" -Method POST `
        -ContentType "application/json" `
        -Body (ConvertTo-Json @{
            email="user.test@smartstreet.local"
            password=$userPassword
        })
    $userToken = $userLogin.token
} catch {}

$userPassword = $null
$userPasswordSecure = $null

if (-not $userToken) {
    throw "USER login failed. No tests executed."
}

$userHeaders = @{Authorization="Bearer $userToken"}

# Retrieve existing device lists.
$adminDevices = Invoke-RestMethod -Uri "$base/api/devices" -Headers $adminHeaders
$userDevices = Invoke-RestMethod -Uri "$base/api/devices" -Headers $userHeaders

$userIds = @($userDevices | ForEach-Object { $_.deviceId })
$unassigned = @($adminDevices | Where-Object { $userIds -notcontains $_.deviceId })

$results.Add("ADMIN devices found: $($adminDevices.Count)")
$results.Add("USER authorized devices found: $($userDevices.Count)")

if ($userDevices.Count -gt 0) {
    $assignedId = [uri]::EscapeDataString($userDevices[0].deviceId)
    Test-Status "USER can access an assigned device" "/api/devices/$assignedId" $userHeaders 200
} else {
    $results.Add("[SKIP] No device currently assigned to this USER")
}

if ($unassigned.Count -gt 0) {
    $unassignedId = [uri]::EscapeDataString($unassigned[0].deviceId)
    Test-Status "USER cannot access an unassigned device" "/api/devices/$unassignedId" $userHeaders 403
} else {
    $results.Add("[SKIP] No unassigned device available for testing")
}

$results.Add("")
$results.Add("Passed: $passed")
$results.Add("Failed: $failed")
$results.Add("No database records or assignments were modified.")

$report = $results -join "`r`n"
Write-Output $report
Set-Clipboard -Value $report