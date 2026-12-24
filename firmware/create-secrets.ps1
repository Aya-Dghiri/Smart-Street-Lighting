$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $root "backend\.env"
$firmwareDir = Join-Path $PSScriptRoot "SmartStreetLighting"
$outputPath = Join-Path $firmwareDir "secrets.h"

if (!(Test-Path $envPath)) {
    throw "Fichier backend\.env introuvable."
}

$settings = @{}
foreach ($line in Get-Content -LiteralPath $envPath) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
        $key = $Matches[1]
        $value = $Matches[2].Trim()
        if ($value.Length -ge 2 -and
            (($value.StartsWith('"') -and $value.EndsWith('"')) -or
             ($value.StartsWith("'") -and $value.EndsWith("'")))) {
            $value = $value.Substring(1, $value.Length - 2)
        }
        $settings[$key] = $value
    }
}

foreach ($key in @("MQTT_USERNAME", "MQTT_PASSWORD")) {
    if ([string]::IsNullOrWhiteSpace($settings[$key])) {
        throw "$key absent ou vide dans backend\.env."
    }
}

function ConvertTo-CppString([string]$value) {
    return $value.Replace('\', '\\').Replace('"', '\"')
}

$ssid = Read-Host "Wi-Fi SSID"
if ([string]::IsNullOrWhiteSpace($ssid)) {
    throw "SSID vide."
}

$secureWifi = Read-Host "Wi-Fi password" -AsSecureString
$wifiPassword = [System.Net.NetworkCredential]::new("", $secureWifi).Password

$broker = Read-Host "MQTT broker IP/hostname"
if ([string]::IsNullOrWhiteSpace($broker)) {
    throw "Adresse MQTT obligatoire."
}
if ($broker -notmatch '^[A-Za-z0-9.-]+$') {
    throw "Adresse MQTT invalide."
}

$values = @{
    WIFI_SSID     = $ssid
    WIFI_PASSWORD = $wifiPassword
    MQTT_SERVER   = $broker
    MQTT_USER     = $settings["MQTT_USERNAME"]
    MQTT_PASSWORD = $settings["MQTT_PASSWORD"]
}

$lines = @("#pragma once")
foreach ($key in @("WIFI_SSID", "WIFI_PASSWORD", "MQTT_SERVER", "MQTT_USER", "MQTT_PASSWORD")) {
    $escaped = ConvertTo-CppString $values[$key]
    $lines += "const char* $key = `"$escaped`";"
}

New-Item -ItemType Directory -Force -Path $firmwareDir | Out-Null
$encoding = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllLines($outputPath, $lines, $encoding)

Write-Host "OK : secrets.h genere dans firmware\SmartStreetLighting."
Write-Host "Les valeurs sensibles ne sont pas affichees."
