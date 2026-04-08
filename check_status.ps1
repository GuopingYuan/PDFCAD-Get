Write-Host "=== PDFCAD-Get Service Status ===" -ForegroundColor Cyan
Write-Host ""

# Check processes
Write-Host "Processes:" -ForegroundColor Yellow
$python = Get-Process python -ErrorAction SilentlyContinue
$node = Get-Process node -ErrorAction SilentlyContinue

if ($python) {
    Write-Host "  Python: Running ( $($python.Count) processes )" -ForegroundColor Green
} else {
    Write-Host "  Python: Not running" -ForegroundColor Red
}

if ($node) {
    Write-Host "  Node: Running ( $($node.Count) processes )" -ForegroundColor Green
} else {
    Write-Host "  Node: Not running" -ForegroundColor Red
}

Write-Host ""

# Check URLs
Write-Host "Services:" -ForegroundColor Yellow
$urls = @{
    'Frontend' = 'http://localhost:5174'
    'Backend' = 'http://localhost:8080'
    'AI Service' = 'http://localhost:18000/docs'
}

foreach ($name in $urls.Keys) {
    $url = $urls[$name]
    try {
        $response = Invoke-WebRequest -Uri $url -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
        Write-Host "  $name : ONLINE" -ForegroundColor Green
    } catch {
        Write-Host "  $name : OFFLINE" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Log files in D:\PDFCAD-Get\logs\:" -ForegroundColor Yellow
if (Test-Path "D:\PDFCAD-Get\logs") {
    Get-ChildItem "D:\PDFCAD-Get\logs" | ForEach-Object {
        $size = [math]::Round($_.Length / 1KB, 2)
        Write-Host "  $($_.Name) ($size KB)" -ForegroundColor Gray
    }
} else {
    Write-Host "  No logs folder found" -ForegroundColor Gray
}

Write-Host ""
Write-Host "Press Enter to continue..."
Read-Host
