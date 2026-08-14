@echo off
echo Stopping any existing backend on port 8001...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8001 ^| findstr LISTENING') do taskkill /f /pid %%a
echo.
echo Starting Backend Server...
python -m uvicorn src.ekisan.api:app --host 0.0.0.0 --port 8001 --reload
pause
