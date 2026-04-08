$urls = @{
    'Frontend' = 'http://localhost:5174'
    'Backend' = 'http://localhost:8080'
    'AI Service' = 'http://localhost:18000/docs'
}

Write-Host "=== Service Check ===" -ForegroundColor Cyan
Write-Host ""

foreach ($name in $urls.Keys) {
    $url = $urls[$name]
    try {
        $response = Invoke-WebRequest -Uri $url -TimeoutSec 3 -UseBasicParsing
        Write-Host "$name : ONLINE (Status: $($response.StatusCode))" -ForegroundColor Green
    } catch {
        Write-Host "$name : OFFLINE" -ForegroundColor Red
        Write-Host "  Error: $($_.Exception.Message)" -ForegroundColor Gray
    }
}

Write-Host ""
