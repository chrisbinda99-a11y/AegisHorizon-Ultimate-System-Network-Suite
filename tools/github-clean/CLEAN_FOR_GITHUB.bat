@echo off
setlocal
echo ============================================================================
echo   AegisHorizon - GitHub Privacy & Secret Sanitizer (Safe Dry-Run)
echo ============================================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0clean_for_github.ps1" %*
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [ERROR] Sanitizer reported an issue. Review output above.
  pause
  exit /b %ERRORLEVEL%
)
echo.
pause
