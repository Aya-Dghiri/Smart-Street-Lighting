
$ErrorActionPreference = "Stop"
$base = "http://localhost:3000"
$results = [System.Collections.Generic.List[string]]::new()
$passed = 0
$failed = 0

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

$results.Add("SMART STREET LIGHTING - USER SECURITY TESTS")
$results.Add("============================================")

$email = "user.test@smartstreet.local"
$securePassword = Read-Host "Enter USER test password" -AsSecureString
$credential = [System.Net.NetworkCredential]::new("", $securePassword)
$password = $credential.Password

try {
    $login = Invoke-RestMethod `
        -Uri "$base/api/auth/login" `
        -Method POST `
        -ContentType "application/json" `
        -Body (ConvertTo-Json @{ email = $email; password = $password }) `
        -TimeoutSec 10

    $token = $login.token
}
catch {
    $token = $null
}

$password = $null
$credential = $null
$securePassword = $null

if (-not $token) {
    $results.Add("[FAIL] USER login failed")
    $failed++
} else {
    $results.Add("[OK] USER login")
    $passed++

    $headers = @{ Authorization = "Bearer $token" }

    Test-Endpoint "USER profile" "GET" "/api/auth/me" 200 $headers
    Test-Endpoint "USER authorized device list" "GET" "/api/devices" 200 $headers
    Test-Endpoint "USER cannot list users" "GET" "/api/users" 403 $headers
    Test-Endpoint "USER cannot access audit logs" "GET" "/api/audit" 403 $headers
    Test-Endpoint "USER cannot create devices" "POST" "/api/devices" 403 $headers @{}
    Test-Endpoint "USER cannot create users" "POST" "/api/users" 403 $headers @{}
}

$results.Add("")
$results.Add("RESULTS")
$results.Add("Passed: $passed")
$results.Add("Failed: $failed")
$results.Add("Total: $($passed + $failed)")
$results.Add("No user or device records were modified.")

$report = $results -join "`r`n"
Write-Output $report
Set-Clipboard -Value $report