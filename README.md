# Juego N-Reinas

Juego web simple donde el jugador debe colocar reinas en un tablero de ajedrez sin que se ataquen entre sí. El objetivo es colocar N reinas en un tablero N x N.

Características:
- Tamaños desde 4x4 hasta 10x10.
- Dos modos de juego:
  - Estricto: si colocas una reina en conflicto, pierdes y se muestra el tiempo.
  - Leniente: si colocas una reina en conflicto, la casilla se resalta como error pero puedes seguir jugando.
- Cronómetro que empieza al colocar la primera reina.
- Haz clic en una casilla para colocar o quitar una reina.

Cómo ejecutar (forma sencilla)

1) Usar el script PowerShell (Windows):

  - Abre PowerShell y ejecuta `.
un.ps1` desde la carpeta del proyecto (o doble clic sobre `run.ps1` si tu sistema lo permite).
  - El script intentará iniciar un servidor local con Python en http://localhost:8000 y abrirá el navegador.
  - Si no hay Python instalado, abrirá `index.html` directamente.

2) Usar el script para cmd (Windows):

  - Ejecuta `run.bat` con doble clic o desde la línea de comandos; también intenta iniciar un servidor Python y abre la página.

3) Abrir directamente:

  - Haz doble clic en `index.html` para abrirlo en tu navegador.

Ejemplo rápido (PowerShell):

```powershell
cd C:\Users\Usuario\Desktop\juego_Nreinas
.\run.ps1
```

Notas de implementación:
- La detección de ataques usa reglas de la reina de ajedrez: misma fila, misma columna o misma diagonal.
- En modo leniente se permite colocar reinas conflictivas: quedan marcadas (clase `error`) para que las corrijas.

Si quieres mejoras (mejor tiempo almacenado, sugerir solución automática, efectos sonoros), dime cuál y lo implemento.
