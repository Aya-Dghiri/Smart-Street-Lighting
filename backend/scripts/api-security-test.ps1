
$ErrorActionPreference = "Stop"
$base = "http://localhost:3000"
$results = [System.Collections.Generic.List[string]]::new()
$passed = 0
$failed = 0
$token = $null

function Test-Endpoint {
    param(
        [string]$Name,
        [string]$Method,
        [string]$Path,
        [int]$Expected,
        [hashtable]$Headers = @{},
        $Body = $null
    )

    try {
        $params = @{
            Uri = "$base$Path"
            Method = $Method
            Headers = $Headers
            TimeoutSec = 10
        }

        if ($null -ne $Body) {
            $params.ContentType = "application/json"
            $params.Body = ConvertTo-Json -InputObject $Body -Depth 8
        }

        $response = Invoke-WebRequest @params -UseBasicParsing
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

$results.Add("SMART STREET LIGHTING - API SECURITY TESTS")
$results.Add("==========================================")

# 1. Public and unauthenticated access
Test-Endpoint "API root" "GET" "/" 200
Test-Endpoint "Protected profile without token" "GET" "/api/auth/me" 401
Test-Endpoint "Devices without token" "GET" "/api/devices" 401
Test-Endpoint "Users without token" "GET" "/api/users" 401
Test-Endpoint "Alerts without token" "GET" "/api/alerts" 401

# 2. Invalid token
$invalidHeaders = @{ Authorization = "Bearer invalid.token.value" }
Test-Endpoint "Invalid JWT" "GET" "/api/auth/me" 401 $invalidHeaders

# 3. Admin login using local .env without displaying credentials
$envPath = Join-Path $PSScriptRoot "..\.env"

if (-not (Test-Path $envPath)) {
    $results.Add("[SKIP] Admin login: backend .env not found")
} else {
    $envLines = Get-Content $envPath
    $adminEmail = $null
    $adminPassword = $null

    foreach ($line in $envLines) {
        if ($line -match '^\s*ADMIN_EMAIL\s*=\s*(.*)$') {
            $adminEmail = $Matches[1].Trim().Trim('"').Trim("'")
        }
        if ($line -match '^\s*ADMIN_PASSWORD\s*=\s*(.*)$') {
            $adminPassword = $Matches[1].Trim().Trim('"').Trim("'")
        }
    }

    if ($adminEmail -and $adminPassword) {
        try {
            $login = Invoke-RestMethod `
                -Uri "$base/api/auth/login" `
                -Method POST `
                -ContentType "application/json" `
                -Body (ConvertTo-Json @{
                    email = $adminEmail
                    password = $adminPassword
                }) `
                -TimeoutSec 10

            $token = $login.token

            if ($token) {
                $passed++
                $results.Add("[OK] Admin login")
            } else {
                $failed++
                $results.Add("[FAIL] Admin login: token missing")
            }
        }
        catch {
            $failed++
            $results.Add("[FAIL] Admin login: HTTP request failed")
        }
    } else {
        $results.Add("[SKIP] Admin login: credentials not available in local .env")
    }

    $adminEmail = $null
    $adminPassword = $null
    $envLines = $null
}

if ($token) {
    $headers = @{ Authorization = "Bearer $token" }

    # 4. Authenticated admin access
    Test-Endpoint "Admin profile" "GET" "/api/auth/me" 200 $headers
    Test-Endpoint "Admin devices" "GET" "/api/devices" 200 $headers
    Test-Endpoint "Admin users" "GET" "/api/users" 200 $headers
    Test-Endpoint "Admin alerts" "GET" "/api/alerts" 200 $headers
    Test-Endpoint "Admin audit logs" "GET" "/api/audit" 200 $headers
    Test-Endpoint "Admin telemetry" "GET" "/api/telemetry" 200 $headers
    Test-Endpoint "Admin energy statistics" "GET" "/api/energy/stats" 200 $headers

    # 5. Invalid request validation
    Test-Endpoint "Invalid user creation" "POST" "/api/users" 400 $headers @{}
    Test-Endpoint "Invalid device creation" "POST" "/api/devices" 400 $headers @{}
    Test-Endpoint "Invalid alert status filter" "GET" "/api/alerts?status=UNKNOWN" 400 $headers
} else {
    $results.Add("[SKIP] Authenticated tests: no admin token")
}

$results.Add("")
$results.Add("RESULTS")
$results.Add("Passed: $passed")
$results.Add("Failed: $failed")
$results.Add("Total: $($passed + $failed)")
$results.Add("Note: tests are non-destructive; no user/device records are changed.")

$report = $results -join "`r`n"
Write-Output $report
Set-Clipboard -Value $report