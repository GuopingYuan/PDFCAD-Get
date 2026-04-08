$ProgressPreference = 'SilentlyContinue'

Write-Host '====================================' -ForegroundColor Cyan
Write-Host 'PDFCAD-Get Complete Setup and Start' -ForegroundColor Cyan
Write-Host '====================================' -ForegroundColor Cyan
Write-Host ''

# Clean up
Write-Host '[Cleanup] Killing old processes...' -ForegroundColor Yellow
Get-Process python -ErrorAction SilentlyContinue | Stop-Process -Force
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 2

# Setup AI Service
Write-Host '[1/3] Setting up AI Service...' -ForegroundColor Green
$aiPath = 'D:\PDFCAD-Get\ai-service'
Push-Location $aiPath

if (-not (Test-Path 'venv')) {
    Write-Host '  Creating virtual environment...'
    & python -m venv venv 2>&1 | Out-Null
    Write-Host '  Installing dependencies...'
    & .\venv\Scripts\pip.exe install -q uvicorn fastapi python-multipart 2>&1 | Out-Null
} else {
    Write-Host '  Virtual environment exists, updating...'
    & .\venv\Scripts\pip.exe install -q --upgrade uvicorn fastapi 2>&1 | Out-Null
}
Write-Host '  OK - AI Service ready' -ForegroundColor Green

# Setup Frontend
Write-Host '[2/3] Setting up Frontend...' -ForegroundColor Green
$frontendPath = 'D:\PDFCAD-Get\frontend'
Push-Location $frontendPath

if (-not (Test-Path 'node_modules')) {
    Write-Host '  Installing npm dependencies (may take 2-5 min)...'
    & npm install --legacy-peer-deps --no-progress 2>&1 | Out-Null
    Write-Host '  OK - npm dependencies installed' -ForegroundColor Green
} else {
    Write-Host '  OK - npm dependencies exist' -ForegroundColor Green
}

# Start Services
Write-Host '[3/3] Starting all services...' -ForegroundColor Green
Write-Host ''

# AI Service
Write-Host '  Starting AI Service (port 18000)...' -NoNewline
$aiProcess = Start-Process "$aiPath\venv\Scripts\python.exe" -ArgumentList 'main.py' -PassThru -WorkingDirectory $aiPath -WindowStyle Minimized
Write-Host " (PID: $($aiProcess.Id))" -ForegroundColor Green
Start-Sleep 3

# Backend Mock
Write-Host '  Starting Backend Mock (port 8080)...' -NoNewline
$backendPath = 'D:\PDFCAD-Get\backend'
$backendProcess = Start-Process python -ArgumentList 'mock_server.py' -PassThru -WorkingDirectory $backendPath -WindowStyle Minimized
Write-Host " (PID: $($backendProcess.Id))" -ForegroundColor Green
Start-Sleep 2

# Frontend
Write-Host '  Starting Frontend (port 5174)...' -NoNewline
$frontendPath = 'D:\PDFCAD-Get\frontend'
$frontendProcess = Start-Process cmd -ArgumentList '/c npm run dev' -PassThru -WorkingDirectory $frontendPath -WindowStyle Minimized
Write-Host " (PID: $($frontendProcess.Id))" -ForegroundColor Green

Write-Host ''
Write-Host '====================================' -ForegroundColor Cyan
Write-Host 'Startup Complete!' -ForegroundColor Cyan
Write-Host '====================================' -ForegroundColor Cyan
Write-Host ''
Write-Host 'Waiting for services to initialize...' -ForegroundColor Yellow
Write-Host ''

# Wait and check services
$maxWait = 45
$checked = 0
$allReady = $false

while ($checked -lt $maxWait -and -not $allReady) {
    Start-Sleep 3
    $checked += 3
    
    $ai = Test-NetConnection -ComputerName localhost -Port 18000 -WarningAction SilentlyContinue | Out-Null
    $backend = Test-NetConnection -ComputerName localhost -Port 8080 -WarningAction SilentlyContinue | Out-Null  
    $frontend = Test-NetConnection -ComputerName localhost -Port 5174 -WarningAction SilentlyContinue | Out-Null
    
    $aiReady = $ai.TcpTestSucceeded -eq $true
    $backendReady = $backend.TcpTestSucceeded -eq $true
    $frontendReady = $frontend.TcpTestSucceeded -eq $true
    
    $allReady = $aiReady -and $backendReady -and $frontendReady
    
    if (-not $allReady) {
        $remaining = $maxWait - $checked
        Write-Host "  Waiting... ($remaining seconds remaining)" -ForegroundColor Cyan
    }
}

Write-Host ''
Write-Host '====================================' -ForegroundColor Cyan
Write-Host 'All Services Started!' -ForegroundColor Cyan
Write-Host '====================================' -ForegroundColor Cyan
Write-Host ''
Write-Host 'Access URLs:' -ForegroundColor Green
Write-Host ''
Write-Host '   Frontend:    http://localhost:5174' -ForegroundColor Cyan
Write-Host '   Backend:     http://localhost:8080' -ForegroundColor Cyan
Write-Host '   AI Service:  http://localhost:18000/docs' -ForegroundColor Cyan
Write-Host ''
Write-Host 'Tip: If a service is not responding, check the corresponding window for errors' -ForegroundColor Yellow
Write-Host ''
