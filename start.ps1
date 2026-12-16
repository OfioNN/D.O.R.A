# Uruchamia DORĘ w trybie deweloperskim: backend (uvicorn, port 8000) w tle i frontend (Vite, port 5173).
# Ctrl+C zatrzymuje oba. Wymaga uv i Node.js (README).
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

if (-not (Test-Path "$root\frontend\node_modules")) { npm install --prefix "$root\frontend" }

# uv run sam instaluje brakujące zależności z uv.lock.
$backend = Start-Process uv -ArgumentList 'run', 'uvicorn', 'dora.main:app', '--port', '8000' `
  -WorkingDirectory "$root\backend" -NoNewWindow -PassThru
try {
  Write-Host 'DORA: http://localhost:5173 (backend: http://127.0.0.1:8000/health). Ctrl+C kończy.'
  npm run dev --prefix "$root\frontend"
} finally {
  # Całe drzewo procesów: uv uruchamia Pythona jako proces potomny.
  if (-not $backend.HasExited) { taskkill /T /F /PID $backend.Id | Out-Null }
}
