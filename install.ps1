$ErrorActionPreference = "Stop"

$Repo = "cesarpadula6-cloud/astral-ai-system"
$ApiUrl = "https://api.github.com/repos/$Repo/releases/latest"

Write-Host ""
Write-Host "==========================================" -ForegroundColor White
Write-Host "   ASTRAL AI SYSTEM — INSTALADOR CLI" -ForegroundColor White
Write-Host "==========================================" -ForegroundColor White
Write-Host ""
Write-Host "Consultando última versão em $Repo..."

$Release = Invoke-RestMethod -Uri $ApiUrl -Headers @{ "User-Agent" = "Astral-AI-Install-Script" }
Write-Host "Versão encontrada: $($Release.tag_name)"

$Asset = $Release.assets | Where-Object { $_.name -like "*-setup.exe" } | Select-Object -First 1
if (-not $Asset) {
    $Asset = $Release.assets | Where-Object { $_.name -like "*.msi" } | Select-Object -First 1
}
if (-not $Asset) {
    throw "Nenhum instalador Windows (.exe ou .msi) encontrado na última release."
}

$InstallerPath = Join-Path $env:TEMP $Asset.name
Write-Host "Baixando $($Asset.browser_download_url)..."
Invoke-WebRequest -Uri $Asset.browser_download_url -OutFile $InstallerPath

Write-Host "Executando instalador..."
if ($InstallerPath.EndsWith(".msi")) {
    Start-Process -FilePath "msiexec.exe" -ArgumentList "/i `"$InstallerPath`"" -Wait
} else {
    Start-Process -FilePath $InstallerPath -Wait
}

# Cria comando CLI `astral-ai` no PATH do usuário
$CliDir = Join-Path $env:LOCALAPPDATA "AstralAI\bin"
New-Item -ItemType Directory -Force -Path $CliDir | Out-Null

$CmdShim = Join-Path $CliDir "astral-ai.cmd"
@'
@echo off
setlocal
set "APP1=%LOCALAPPDATA%\Astral AI System\astral-ai-system.exe"
set "APP2=%ProgramFiles%\Astral AI System\astral-ai-system.exe"
if exist "%APP1%" (
  start "" "%APP1%" %*
  exit /b 0
)
if exist "%APP2%" (
  start "" "%APP2%" %*
  exit /b 0
)
echo Astral AI System nao encontrado. Reexecute o instalador.
exit /b 1
'@ | Set-Content -Path $CmdShim -Encoding ASCII

$UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not $UserPath) { $UserPath = "" }
if ($UserPath -notlike "*$CliDir*") {
    $NewPath = if ($UserPath.TrimEnd(";") -eq "") { $CliDir } else { "$($UserPath.TrimEnd(';'));$CliDir" }
    [Environment]::SetEnvironmentVariable("Path", $NewPath, "User")
    $env:Path = "$env:Path;$CliDir"
}

Write-Host ""
Write-Host "Astral AI System instalado com sucesso!" -ForegroundColor Green
Write-Host "Para executar pelo terminal, digite: astral-ai" -ForegroundColor Cyan
Write-Host ""
