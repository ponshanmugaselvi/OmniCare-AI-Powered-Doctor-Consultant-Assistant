#!/usr/bin/env pwsh
# OmniCare — Windows Quick Start Script
# Run: .\start.ps1

Write-Host "`n🏥 OmniCare — AI Doctor Consultant Assistant" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

# Check Ollama
Write-Host "1. Checking Ollama..." -ForegroundColor Yellow
try {
    $ollamaCheck = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -Method GET -ErrorAction Stop
    Write-Host "   ✅ Ollama is running" -ForegroundColor Green
    $models = $ollamaCheck.models | ForEach-Object { $_.name }
    Write-Host "   📦 Models available: $($models -join ', ')" -ForegroundColor Gray

    if (-not ($models -match "gemma")) {
        Write-Host "   ⬇️  Pulling gemma3:4b model..." -ForegroundColor Yellow
        ollama pull gemma3:4b
    }
} catch {
    Write-Host "   ⚠️  Ollama not detected. Starting..." -ForegroundColor Red
    Write-Host "   Please install Ollama from: https://ollama.ai" -ForegroundColor Yellow
    Write-Host "   Then run: ollama pull gemma3:4b" -ForegroundColor Yellow
}

# Check .env files
Write-Host "`n2. Checking configuration..." -ForegroundColor Yellow
if (-not (Test-Path "backend\.env")) {
    Copy-Item "backend\.env.example" "backend\.env"
    Write-Host "   📝 Created backend\.env (please fill in Supabase credentials)" -ForegroundColor Yellow
} else {
    Write-Host "   ✅ backend\.env exists" -ForegroundColor Green
}

if (-not (Test-Path "frontend\.env.local")) {
    Copy-Item "frontend\.env.example" "frontend\.env.local"
    Write-Host "   📝 Created frontend\.env.local (please fill in Supabase credentials)" -ForegroundColor Yellow
} else {
    Write-Host "   ✅ frontend\.env.local exists" -ForegroundColor Green
}

# Install backend deps
Write-Host "`n3. Setting up Backend..." -ForegroundColor Yellow
Push-Location backend

if (-not (Test-Path "venv")) {
    Write-Host "   Creating Python virtual environment..." -ForegroundColor Gray
    python -m venv venv
}

Write-Host "   Installing Python dependencies..." -ForegroundColor Gray
.\venv\Scripts\pip install -r requirements.txt --quiet

# Start backend in background
Write-Host "   🚀 Starting FastAPI backend on port 8000..." -ForegroundColor Green
$backendJob = Start-Job -ScriptBlock {
    Set-Location $using:PWD
    .\venv\Scripts\uvicorn.exe main:app --reload --port 8000
}
Pop-Location

# Install frontend deps
Write-Host "`n4. Setting up Frontend..." -ForegroundColor Yellow
Push-Location frontend

if (-not (Test-Path "node_modules")) {
    Write-Host "   Installing Node.js dependencies..." -ForegroundColor Gray
    npm install --silent
}

# Start frontend
Write-Host "   🚀 Starting Next.js frontend on port 3000..." -ForegroundColor Green
$frontendJob = Start-Job -ScriptBlock {
    Set-Location $using:PWD
    npm run dev
}
Pop-Location

Write-Host "`n✅ OmniCare is starting up!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "🌐 Patient Chat:     http://localhost:3000/chat" -ForegroundColor Cyan
Write-Host "🏥 Doctor Dashboard: http://localhost:3000/doctor" -ForegroundColor Cyan
Write-Host "⚡ API Docs:         http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "`n📋 Demo Login:" -ForegroundColor Yellow
Write-Host "   Doctor:  doctor@omnicare.health / doctor123" -ForegroundColor Gray
Write-Host "   Patient: patient@omnicare.health / patient123" -ForegroundColor Gray
Write-Host "`nPress Ctrl+C to stop all services`n" -ForegroundColor Yellow

# Wait and keep running
try {
    while ($true) { Start-Sleep 5 }
} finally {
    Stop-Job $backendJob, $frontendJob
    Write-Host "`n🔴 OmniCare stopped." -ForegroundColor Red
}
