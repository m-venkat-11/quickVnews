@echo off
REM ============================================================
REM  MERIDIAN BRIEF — Windows Task Scheduler Setup
REM  Creates a scheduled task that runs live ingestion every 1 hour.
REM  Run this script AS ADMINISTRATOR.
REM ============================================================

set PROJECT_DIR=%~dp0..
set NODE_PATH=node

echo.
echo  MERIDIAN BRIEF — Scheduler Setup
echo  =================================
echo.
echo  This will create a Windows Scheduled Task named "MeridianBriefIngest"
echo  that runs live news ingestion every 60 minutes.
echo.
echo  Project directory: %PROJECT_DIR%
echo.

schtasks /Delete /TN "PrismCurrentIngest" /F >nul 2>&1
schtasks /Delete /TN "MeridianBriefIngest" /F >nul 2>&1

schtasks /Create ^
  /TN "MeridianBriefIngest" ^
  /TR "\"%NODE_PATH%\" \"%PROJECT_DIR%\scripts\ingest-once.mjs\" --live" ^
  /SC DAILY ^
  /ST 00:05 ^
  /RI 60 ^
  /DU 24:00 ^
  /F

if %ERRORLEVEL% EQU 0 (
  echo.
  echo  [OK] Scheduled task "MeridianBriefIngest" created successfully!
  echo  It will run every 60 minutes daily.
  echo.
  echo  To verify:  schtasks /Query /TN "MeridianBriefIngest"
  echo  To remove:  schtasks /Delete /TN "MeridianBriefIngest" /F
  echo  To run now: schtasks /Run /TN "MeridianBriefIngest"
) else (
  echo.
  echo  [ERROR] Failed to create scheduled task.
  echo  Make sure you're running this as Administrator.
)

pause
