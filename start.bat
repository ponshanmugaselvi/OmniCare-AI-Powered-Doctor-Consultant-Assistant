@echo off
echo.
echo  OmniCare - AI Doctor Consultant
echo  =================================
echo.

echo [1/4] Checking Ollama...
curl -s http://localhost:11434/api/tags >nul 2>&1
if %errorlevel% neq 0 (
    echo  WARNING: Ollama not running. Start Ollama first.
    echo  Download: https://ollama.ai
) else (
    echo  OK Ollama running
)

echo.
echo [2/4] Setting up Backend...
if not exist backend\venv (
    python -m venv backend\venv
)
call backend\venv\Scripts\activate.bat
pip install -r backend\requirements.txt -q

if not exist backend\.env (
    copy backend\.env.example backend\.env
    echo  CREATED backend\.env - please edit with your credentials
)

echo.
echo [3/4] Starting Backend API...
start "OmniCare Backend" cmd /k "cd backend && ..\backend\venv\Scripts\uvicorn.exe main:app --reload --port 8000"

echo.
echo [4/4] Starting Frontend...
if not exist frontend\node_modules (
    cd frontend && npm install && cd ..
)

if not exist frontend\.env.local (
    copy frontend\.env.example frontend\.env.local
    echo  CREATED frontend\.env.local - please edit with your credentials
)

start "OmniCare Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo  ====================================
echo   Patient Chat:   http://localhost:3000/chat
echo   Doctor Portal:  http://localhost:3000/doctor
echo   API Docs:       http://localhost:8000/docs
echo  ====================================
echo.
echo  Demo: doctor@omnicare.health / doctor123
echo.
pause
