@echo off
setlocal

echo [+] Installing Git v2.45.2 (Windows 64-bit)...

:: Download URL
set "URL=https://github.com/git-for-windows/git/releases/download/v2.45.2.windows.1/Git-2.45.2-64-bit.exe"
set "EXE=%TEMP%\Git-2.45.2-64-bit.exe"

:: Download
echo • Downloading Git installer...
curl -L -o "%EXE%" "%URL%"

if not exist "%EXE%" (
    echo ❌ Download failed. Please check network.
    pause
    exit /b 1
)

:: Install silently
echo • Installing Git...
"%EXE%" /VERYSILENT /NORESTART /DIR="C:\Program Files\Git"

:: Wait for install
timeout /t 30 >nul

:: Verify
echo • Verifying installation...
where git >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Git installed successfully.
    echo    Version: && git --version
) else (
    echo ❌ Git installation failed.
    echo    Please run installer manually and check PATH.
)

pause