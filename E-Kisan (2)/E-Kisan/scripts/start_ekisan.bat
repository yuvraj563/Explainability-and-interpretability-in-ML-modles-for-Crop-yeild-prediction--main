@echo off
echo ==========================================
echo Starting E-Kisan Application...
echo ==========================================

REM Start Backend (Python FastAPI)
echo Starting Backend Server on port 8001...
start "E-Kisan Backend" cmd /k "cd /d %~dp0.. && python -m uvicorn src.ekisan.api:app --host 0.0.0.0 --port 8001"

REM Start Frontend (React/Vite)
echo Starting Frontend UI...
start "E-Kisan Frontend" cmd /k "cd /d %~dp0..\ui\ekisan-web && npm run dev"

echo ==========================================
echo E-Kisan is launching!
echo Backend: http://localhost:8001/docs
echo Frontend: usually http://localhost:5173
echo ==========================================
pause
