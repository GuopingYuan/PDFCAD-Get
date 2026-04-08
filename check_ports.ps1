$ports = @(5174, 8080, 18000)
foreach ($port in $ports) {
    $tcp = New-Object System.Net.Sockets.TcpClient
    try {
        $tcp.Connect('localhost', $port)
        Write-Host "Port $port : OPEN" -ForegroundColor Green
        $tcp.Close()
    } catch {
        Write-Host "Port $port : CLOSED" -ForegroundColor Red
    }
}
Write-Host ""
Write-Host "Press any key to exit..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
