@echo off
setlocal EnableExtensions
title AegisHorizon - 1-Klick EXE Generator (Portable + Setup)
set "SCRIPT_DIR=%~dp0"
echo ============================================================================
echo   AegisHorizon v1.0.0 - Universal 1-Click EXE Builder (No UPX, Full SBOM)
echo ============================================================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%build_exe.ps1" %*
set "EXITCODE=%ERRORLEVEL%"
if %EXITCODE% NEQ 0 (
  echo.
  echo [FEHLER] Build fehlgeschlagen (ExitCode %EXITCODE%^). Siehe Hinweise oben.
  pause
  exit /b %EXITCODE%
)
echo.
echo [FERTIG] Artefakte wurden in \dist\ erstellt (Portable + Setup + SHA256 + SBOM^).
pause
exit /b 0
