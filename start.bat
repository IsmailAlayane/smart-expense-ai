@echo off
title Smart Expense AI - Demarrage Global
echo ========================================================
echo        LANCEMENT DE SMART EXPENSE AI
echo ========================================================
echo.

echo [1/3] Demarrage du Microservice ML (Port 8001)...
start "Smart Expense AI - ML Service (8001)" cmd /k "cd /d %~dp0ml && set PYTHONPATH=. && .\venv\Scripts\python.exe -m uvicorn service.main:app --host 127.0.0.1 --port 8001 --reload"

echo [2/3] Demarrage de l'API Backend FastAPI (Port 8000)...
start "Smart Expense AI - Backend API (8000)" cmd /k "cd /d %~dp0backend && set PYTHONPATH=. && .\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

echo [3/3] Demarrage de l'Interface Frontend (Port 5173)...
start "Smart Expense AI - Frontend Web (5173)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ========================================================
echo Tous les services sont lances dans des fenetres distinctes !
echo Rendez-vous sur votre navigateur a : http://localhost:5173
echo ========================================================
echo.
pause
