@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-mobile-preview.ps1"
pause
