$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend = Join-Path $Root "backend"
$Frontend = Join-Path $Root "frontend"
$EtlScript = Join-Path $Root "etl_master_dataset.py"

function Test-PortListening {
    param([int]$Port)
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1)
}

Write-Host "Installing backend dependencies..."
Push-Location $Backend
npm install
Pop-Location

Write-Host "Installing frontend dependencies..."
Push-Location $Frontend
npm install
Pop-Location

Write-Host "Installing ETL Python dependencies..."
python -m pip install pandas openpyxl send2trash numpy

Write-Host "Running ETL once to refresh master_dataset.xlsx..."
python $EtlScript

Write-Host "Starting backend and frontend..."
if (Test-PortListening 4000) {
    Write-Host "Backend already running on port 4000. Skipping start."
} else {
    Start-Process powershell -WorkingDirectory $Backend -ArgumentList "-NoExit","-Command","npm run dev"
}
if (Test-PortListening 5173) {
    Write-Host "Frontend already running on port 5173. Skipping start."
} else {
    Start-Process powershell -WorkingDirectory $Frontend -ArgumentList "-NoExit","-Command","npm run dev"
}

 

Write-Host "Done. Open http://localhost:5173"

