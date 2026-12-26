@echo off
setlocal
pushd "%~dp0" || exit /b 1
set PYTHONUTF8=1
where py >nul 2>&1
if errorlevel 1 (python update.py) else (py -3 update.py)
set status=%errorlevel%
popd
pause
exit /b %status%
