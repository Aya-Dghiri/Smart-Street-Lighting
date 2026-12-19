
$ErrorActionPreference = "Stop"
$base = "http://localhost:3000"
$passed = 0
$failed = 0
$token = $null

function Test-Api {
    param(
        [string]$Name,
        [string]$Method,
        [string]$Path,
        [int]$Expected,
        [object]$Body = $null,
        [bool]$Authenticated = $true
    )

    $headers = @{}
    if ($Authenticated -and $token) {
        $headers["Authorization"] = "Bearer $token"
    }

    $params = @{
        Uri = "$base$Path"
        Method = $Method
        Headers = $headers
        UseBasicParsing = $true
        TimeoutSec = 15
    }

    if ($null -ne $Body) {
        $params["ContentType"] = "application/json"
        $params["Body"] = ConvertTo-Json -InputObject $Body -Depth 10 -Compress
    }

    try {
        $response = Invoke-WebRequest @params
        $status = [int]$response.StatusCode
    }
    catch {
        if ($_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
        }
        else {
            $status = 0
        }
    }

    if ($status -eq $Expected) {
        Write-Host "[OK] $Name : HTTP $status" -ForegroundColor Green
        $script:passed++
    }
    else {
        Write-Host "[ECHEC] $Name : attendu $Expected, obtenu $status" -ForegroundColor Red
        $script:failed++
    }
}

Write-Host "`n=== SMART STREET LIGHTING - BACKEND TESTS ===" -ForegroundColor Cyan

# Tests sans authentification
Test-Api "Protection endpoint /auth/me" "GET" "/api/auth/me" 401 $null $false
Test-Api "Validation login vide" "POST" "/api/auth/login" 400 @{} $false

# Connexion ADMIN
$email = Read-Host "Email ADMIN" 
if ([string]::IsNullOrWhiteSpace($email)) {
    $email = "admin@smartstreet.local"
}

$securePassword = Read-Host "Mot de passe ADMIN" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)

    $loginBody = @{
        email = $email
        password = $password
    }

    $login = Invoke-RestMethod `
        -Uri "$base/api/auth/login" `
        -Method POST `
        -ContentType "application/json" `
        -Body (ConvertTo-Json $loginBody) `
        -TimeoutSec 15

    $token = $login.token
}
catch {
    Write-Host "`nConnexion ADMIN impossible. V‚rifie le serveur et tes identifiants." -ForegroundColor Red
    exit 1
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    $password = $null
    $loginBody = $null
    $securePassword.Dispose()
}

if ([string]::IsNullOrWhiteSpace($token)) {
    Write-Host "Aucun token re‡u." -ForegroundColor Red
    exit 1
}

Write-Host "`nConnexion ADMIN r‚ussie." -ForegroundColor Green

# Routes en lecture
Test-Api "Profil connect‚" "GET" "/api/auth/me" 200
Test-Api "Liste utilisateurs ADMIN" "GET" "/api/users" 200
Test-Api "Liste appareils" "GET" "/api/devices" 200
Test-Api "D‚tail lamp-01" "GET" "/api/devices/lamp-01" 200
Test-Api "Historique t‚l‚m‚trie" "GET" "/api/telemetry" 200
Test-Api "Statistiques t‚l‚m‚trie" "GET" "/api/telemetry/stats" 200
Test-Api "Statistiques ‚nergie" "GET" "/api/energy/stats" 200
Test-Api "Liste alertes" "GET" "/api/alerts" 200
Test-Api "Journal audit ADMIN" "GET" "/api/audit" 200

# Validations invalides : aucune modification attendue
Test-Api "Refus cr‚ation appareil invalide" "POST" "/api/devices" 400 @{
    deviceId = "invalid-test"
    name = "Invalid test"
    source = "invalid"
}

Test-Api "Refus mode appareil invalide" "PUT" "/api/devices/lamp-01" 400 @{
    mode = "invalid"
}

Test-Api "Refus configuration automation vide" "PUT" "/api/devices/lamp-01/automation" 400 @{}

Test-Api "Refus commande LED invalide" "POST" "/api/devices/lamp-01/command" 400 @{
    led = "invalid"
}

Test-Api "Refus cr‚ation utilisateur invalide" "POST" "/api/users" 400 @{
    name = "Test"
    email = "invalid-test@smartstreet.local"
    password = "short"
}

Write-Host "`n========== RESULTAT FINAL ==========" -ForegroundColor Cyan
Write-Host "Tests r‚ussis : $passed" -ForegroundColor Green
Write-Host "Tests ‚chou‚s : $failed" -ForegroundColor Red
Write-Host "Total : $($passed + $failed)"