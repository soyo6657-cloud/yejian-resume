@echo off
setlocal
chcp 65001 >nul
title Yejian Handoff Companion
set "DIR=%~dp0"
set "SCRIPT=%DIR%yejian-handoff.mjs"
set "URL=https://soyo6657-cloud.github.io/yejian-resume/handoff/yejian-handoff.mjs"
if not exist "%SCRIPT%" (
  echo Downloading Yejian handoff companion...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri '%URL%' -OutFile '%SCRIPT%' } catch { Write-Host ('Download failed: ' + $_.Exception.Message) }"
)
if not exist "%SCRIPT%" (
  echo.
  echo Download failed. Check your network, or open the URL below, save it as yejian-handoff.mjs beside this file:
  echo %URL%
  pause
  exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18+ is required: https://nodejs.org/
  pause
  exit /b 1
)
node "%SCRIPT%"
echo.
pause
