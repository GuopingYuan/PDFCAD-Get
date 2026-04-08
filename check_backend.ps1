Write-Host "=== Backend Health Check ===" -ForegroundColor Cyan
Write-Host ""

# Test Backend Mock
Write-Host "Testing Backend Mock (http://localhost:8080)..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8080" -TimeoutSec 5 -UseBasicParsing
    Write-Host "Backend Status: $($response.StatusCode)" -ForegroundColor Green
    Write-Host "Response: $($response.Content)" -ForegroundColor Gray
} catch {
    Write-Host "Backend NOT responding: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""

# Test specific API endpoint
Write-Host "Testing API endpoint (http://localhost:8080/api/health)..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8080/api/health" -TimeoutSec 5 -UseBasicParsing
    Write-Host "API Status: $($response.StatusCode)" -ForegroundColor Green
    Write-Host "Response: $($response.Content)" -ForegroundColor Gray
} catch {
    Write-Host "API NOT responding: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""

# Check if Backend Mock file exists
Write-Host "Checking Backend Mock file..." -ForegroundColor Yellow
if (Test-Path "D:\PDFCAD-Get\backend\mock_server.py") {
    Write-Host "Mock server file EXISTS" -ForegroundColor Green
} else {
    Write-Host "Mock server file NOT FOUND" -ForegroundColor Red
}

Write-Host ""

# Check Python process
Write-Host "Checking Python processes..." -ForegroundColor Yellow
$python = Get-Process python -ErrorAction SilentlyContinue
if ($python) {
    Write-Host "Python processes: $($python.Count) running" -ForegroundColor Green
    foreach ($p in $python) {
        Write-Host "  PID: $($p.Id)" -ForegroundColor Gray
    }
} else {
    Write-Host "No Python processes found" -ForegroundColor Red
}

Write-Host ""
Write-Host "Press Enter to continue..."
Read-Host
