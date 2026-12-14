$ErrorActionPreference = 'Stop'
$php = Join-Path $env:LOCALAPPDATA 'Programs\alcove-php84\php.exe'
$service = 'postgresql-x64-19'
$startedDatabase = $false
$processes = @()

try {
    if (-not (Test-Path -LiteralPath $php)) { throw "PHP executable missing: $php" }
    $frontend = Join-Path $PSScriptRoot 'frontend'
    $cli = Join-Path $frontend 'node_modules\@angular\cli\bin\ng.js'
    if (-not (Test-Path -LiteralPath $cli)) { throw 'Run npm ci in frontend first.' }
    $node = (Get-Command node.exe).Source
    foreach ($port in 4200, 8000) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
            throw "Port $port is already in use. Stop the existing server and try again."
        }
    }

    # Only shut down PostgreSQL when this session started it.
    if ((Get-Service -Name $service).Status -ne 'Running') {
        Start-Service -Name $service
        $startedDatabase = $true
    }

    $processes += Start-Process -FilePath $php -WorkingDirectory (Join-Path $PSScriptRoot 'backend') -ArgumentList 'artisan serve --host=127.0.0.1 --port=8000' -NoNewWindow -PassThru
    $processes += Start-Process -FilePath $node -WorkingDirectory $frontend -ArgumentList 'node_modules/@angular/cli/bin/ng.js serve --proxy-config proxy.local.json' -NoNewWindow -PassThru

    Write-Host 'Alcove: http://localhost:4200 (Ctrl+C to stop)'
    while (-not ($processes | Where-Object HasExited)) {
        Start-Sleep -Milliseconds 500
    }
    throw 'A development server exited. Check its output above.'
} finally {
    foreach ($process in $processes) {
        if (-not $process.HasExited) {
            taskkill.exe /PID $process.Id /T /F | Out-Null
        }
    }
    if ($startedDatabase) {
        Stop-Service -Name $service
    }
}
