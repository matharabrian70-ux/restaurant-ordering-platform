@echo off
setlocal
set "APP=%~dp0desktop\publish\desktop.exe"

if exist "%APP%" (
    start "" "%APP%"
    exit /b 0
)

where dotnet >nul 2>nul
if errorlevel 1 (
    echo .NET 10 Desktop Runtime or SDK not found.
    echo Install the .NET 10 Windows Desktop Runtime and Microsoft Edge WebView2 Runtime.
    pause
    exit /b 1
)

dotnet run --project "%~dp0desktop\desktop.vbproj" -c Release
if errorlevel 1 pause