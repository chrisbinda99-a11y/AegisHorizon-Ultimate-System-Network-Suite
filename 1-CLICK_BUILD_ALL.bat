@echo off
setlocal EnableExtensions
title AegisHorizon v1.0.0 - 1-Klick Master Build, Extraction ^& Multi-Plattform Release
set "REPO_DIR=%~dp0"
cd /d "%REPO_DIR%"

echo ============================================================================
echo  AegisHorizon - 1-Klick Master Build, Extraction ^& Multi-Plattform Release
echo ============================================================================
echo.

echo [1/5] Baue WebView2 Portable EXE + Inno Setup 6 Installer + SBOM...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%build-exe\build_exe.ps1" -Version 1.0.0 %*
if errorlevel 1 goto :fail

echo.
echo [2/5] Baue 100%% Native .NET 8 WPF Single-File EXE...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%native-wpf\CREATE_NATIVE_WPF_EXE.ps1" -Version 1.0.0
if errorlevel 1 goto :fail

echo.
echo [3/5] Pruefe 1-Klick-EXE-Extraction (--extract-only^)...
"%REPO_DIR%dist\AegisHorizon_v1.0.0_Portable_x64.exe" --extract-only "%TEMP%\AegisHorizon_ExtractCheck"
if errorlevel 1 goto :fail
if not exist "%TEMP%\AegisHorizon_ExtractCheck\index.html" (
  echo [FEHLER] index.html wurde bei --extract-only nicht entpackt!
  goto :fail
)
rmdir /s /q "%TEMP%\AegisHorizon_ExtractCheck" >nul 2>&1

echo.
echo [4/5] Synchronisiere SHA-256, Store-Logos ^& Upload-Manifeste (MS Store, WinGet, Scoop, Choco, PAD^)...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%release\sync_release_manifests.ps1" -Version 1.0.0
if errorlevel 1 goto :fail

echo.
echo [5/5] Fuehre Release-Gate-Pruefung (verify_release.ps1 -StrictRelease^) aus...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%release\verify_release.ps1" -StrictRelease
if errorlevel 1 goto :fail

echo.
echo ============================================================================
echo  FERTIG! Alle EXEs, Portable-ZIP, SHA256SUMS, SBOMs ^& dist\upload-ready\ bereit!
echo ============================================================================
pause
exit /b 0

:fail
echo.
echo [FEHLER] Der 1-Klick-Release-Build wurde mit einem Fehler beendet.
pause
exit /b 1
