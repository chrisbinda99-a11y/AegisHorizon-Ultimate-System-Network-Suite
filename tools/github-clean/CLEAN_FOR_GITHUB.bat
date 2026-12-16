@echo off
setlocal EnableExtensions
set "SCRIPT_DIR=%~dp0"
echo ============================================================================
echo   AegisHorizon - GitHub Privacy ^& Secret Sanitizer (Safe Dry-Run)
echo ============================================================================
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%clean_for_github.ps1" %*
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [ERROR] Sanitizer reported an issue. Review output above.
  pause
  exit /b %ERRORLEVEL%
)
echo.
pause
exit /b 0
