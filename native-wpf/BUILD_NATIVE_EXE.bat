@echo off
setlocal
title AegisHorizon - 100%% Native WPF EXE Builder (0%% Browser)
echo ============================================================================
echo   AegisHorizon v1.0.0 - 100%% Native .NET 8 WPF Single-File EXE Builder
echo ============================================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0CREATE_NATIVE_WPF_EXE.ps1" %*
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [FEHLER] Native WPF Build fehlgeschlagen. Siehe Meldung oben.
  pause
  exit /b %ERRORLEVEL%
)
echo.
pause
