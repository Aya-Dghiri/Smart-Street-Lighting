$ErrorActionPreference = "Stop"

$firmwareDir = Join-Path $PSScriptRoot "SmartStreetLighting"
$outputPath = Join-Path $firmwareDir "secrets.h"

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

$mqttUser = Read-Host "MQTT username [esp32_client]"
if ([string]::IsNullOrWhiteSpace($mqttUser)) {
    $mqttUser = "esp32_client"
}
$secureMqtt = Read-Host "MQTT password" -AsSecureString
$mqttPassword = [System.Net.NetworkCredential]::new("", $secureMqtt).Password
if ([string]::IsNullOrWhiteSpace($mqttPassword)) {
    throw "Mot de passe MQTT obligatoire."
}

$values = @{
    WIFI_SSID     = $ssid
    WIFI_PASSWORD = $wifiPassword
    MQTT_SERVER   = $broker
    MQTT_USER     = $mqttUser
    MQTT_PASSWORD = $mqttPassword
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
