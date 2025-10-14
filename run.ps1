# Ejecuta el juego en Windows (PowerShell)
# Intenta usar Python para iniciar un servidor estático. Si no existe, abre index.html directamente.

$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Push-Location $projectDir

# Intentar con python3, python, py
$proc = $null
try {
  Write-Host "Intentando iniciar servidor con 'python'..."
  $proc = Start-Process -FilePath 'python' -ArgumentList '-m','http.server','8000' -PassThru -WindowStyle Normal -ErrorAction Stop
} catch {
  try {
    Write-Host "Intentando iniciar servidor con 'py'..."
    $proc = Start-Process -FilePath 'py' -ArgumentList '-3','-m','http.server','8000' -PassThru -WindowStyle Normal -ErrorAction Stop
  } catch {
    try {
      Write-Host "Intentando iniciar servidor con 'python3'..."
      $proc = Start-Process -FilePath 'python3' -ArgumentList '-m','http.server','8000' -PassThru -WindowStyle Normal -ErrorAction Stop
    } catch {
      $proc = $null
    }
  }
}

if($proc -ne $null){
  Write-Host "Servidor iniciado en http://localhost:8000 — abriendo navegador..."
  Start-Process "http://localhost:8000"
  Write-Host "Cierra la ventana del servidor o finaliza el proceso para detenerlo."
} else {
  Write-Host "No se pudo iniciar un servidor con Python; abriendo index.html directamente."
  Start-Process "index.html"
}
Pop-Location