@echo off
setlocal EnableExtensions
title AegisHorizon v1.0.0 - 1-Klick Publish All (Sicherer Dry-Run-Test)
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%..\.."

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%publish_all.ps1" -Version 1.0.0 -DryRun
if errorlevel 1 (
  echo.
  echo [HINWEIS] Dry-Run hat fehlende Voraussetzungen oder Fehler gemeldet. Siehe Ausgabe oben.
  pause
  exit /b 1
)

echo.
echo [OK] Dry-Run erfolgreich! Fuer den Live-Publish starte:
echo      powershell.exe -File release\publish\publish_all.ps1 -Version 1.0.0
pause
exit /b 0
