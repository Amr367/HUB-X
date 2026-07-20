@echo off
title X-Hub Launcher
cd /d "%~dp0"

echo ========================================
echo   X-Hub - Starting Backend + Frontend
echo ========================================
echo.

if not exist "backend\.venv\Scripts\python.exe" (
  echo Creating Python virtual environment...
  cd backend
  python -m venv .venv
  cd ..
)

if not exist "backend\xhub.db" (
  echo First run: creating database and seed data...
  cd backend
  call .venv\Scripts\activate.bat
  pip install -r requirements.txt
  if not exist ".env" copy .env.example .env
  python init_db.py
  python seed.py
  cd ..
)

if not exist "frontend\node_modules" (
  echo Installing frontend packages...
  cd frontend
  call npm install
  cd ..
)

echo Starting Backend on http://127.0.0.1:8000
start "X-Hub Backend" cmd /k "cd /d %~dp0backend && .venv\Scripts\activate && uvicorn app.main:app --reload --port 8000"

timeout /t 3 /nobreak >nul

echo Starting Frontend on http://localhost:5173
start "X-Hub Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo Done! Open: http://localhost:5173
echo Admin: admin@students.cu.edu.eg / password123
echo.
pause
