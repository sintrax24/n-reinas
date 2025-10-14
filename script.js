// Juego N-Reinas: coloca reinas sin que se ataquen (movimientos de reina: filas, columnas, diagonales)
(function(){
  const boardEl = document.getElementById('board');
  const sizeSelect = document.getElementById('sizeSelect');
  const resetBtn = document.getElementById('resetBtn');
  const messageEl = document.getElementById('message');
  const timerEl = document.getElementById('timer');

  let size = 8;
  let mode = 'strict'; // 'strict' o 'lenient'
  let queens = []; // array de {r,c}
  let startTime = null;
  let timerInterval = null;
    let errorCount = 0;
    let timeLimit = null; // en segundos; si null -> modo cronómetro

  function initControls(){
    for(let n=4;n<=10;n++){
      const opt = document.createElement('option'); opt.value = n; opt.textContent = n+" x "+n; if(n===size) opt.selected=true; sizeSelect.appendChild(opt)
    }
    sizeSelect.addEventListener('change', ()=>{ size = parseInt(sizeSelect.value,10); resetGame(); })
    resetBtn.addEventListener('click', resetGame)
    document.querySelectorAll('input[name="mode"]').forEach(r=> r.addEventListener('change', e=>{
      mode = e.target.value;
      // mostrar/ocultar control de tiempo para modo estricto
      const timeLabel = document.getElementById('timeLimitLabel');
      if(mode === 'strict') timeLabel.style.display = '';
      else timeLabel.style.display = 'none';
      resetGame();
    }))

    // botón aleatorio
    const randomBtn = document.getElementById('randomSizeBtn');
    if(randomBtn) randomBtn.addEventListener('click', ()=>{
      const val = Math.floor(Math.random()*(10-4+1))+4; size = val; sizeSelect.value = val; resetGame();
    });

    // time limit input
    const timeInput = document.getElementById('timeLimit');
    if(timeInput) timeInput.addEventListener('change', ()=>{
      const v = parseInt(timeInput.value,10);
      if(!isNaN(v) && v>0) timeLimit = v; else timeLimit = null;
      resetGame();
    });
    // inicializar timeLimit desde input si existe
    const timeInputInit = document.getElementById('timeLimit'); if(timeInputInit) timeLimit = parseInt(timeInputInit.value,10);
  }

  function startTimer(){
    if(startTime) return;
    startTime = Date.now();
    if(mode === 'strict' && timeLimit){
      // temporizador regresivo
      let remaining = timeLimit;
      timerEl.textContent = remaining.toFixed(2);
      timerInterval = setInterval(()=>{
        const elapsed = (Date.now()-startTime)/1000; remaining = Math.max(0, timeLimit - elapsed);
        timerEl.textContent = remaining.toFixed(2);
        if(remaining <= 0){
          clearInterval(timerInterval); timerInterval = null; onTimeExpired();
        }
      },100);
    } else {
      timerInterval = setInterval(()=>{
        const t = (Date.now()-startTime)/1000; timerEl.textContent = t.toFixed(2);
      },100);
    }
  }
  function stopTimer(){ if(timerInterval){ clearInterval(timerInterval); timerInterval=null } }

  function resetGame(){
    queens = [];
    errorCount = 0;
    hintUsed = 0; updateHintUI();
    solutionCache = null;
    startTime = null; stopTimer(); timerEl.textContent = '0.00';
    messageEl.textContent = 'Coloca reinas haciendo clic en las casillas. Puedes quitar una reina clickeando de nuevo. Modo: '+mode;
    renderBoard();
    updateErrorCounter();
    updateQueenRemaining();
    loadBestStats();
  }

  function onTimeExpired(){
    messageEl.textContent = 'Se acabó el tiempo. Has perdido. Pulsa Reiniciar para intentarlo de nuevo.';
    disableBoard();
  }

  function updateErrorCounter(){
    const el = document.getElementById('errorCount'); if(el) el.textContent = errorCount;
  }

  function updateQueenRemaining(){
    const remEl = document.getElementById('queenRemaining'); if(remEl) remEl.textContent = Math.max(0, size - queens.length);
  }

  function updateQueenCounter(){
    const countEl = document.getElementById('queenCount');
    const targetEl = document.getElementById('queenTarget');
    if(countEl) countEl.textContent = queens.length;
    if(targetEl) targetEl.textContent = size;
  }

  // almacenamiento de mejores tiempos/errores en localStorage
  function bestKey(){ return `nqueens_best_${size}_${mode}` }
  function loadBestStats(){
    try{
      const raw = localStorage.getItem(bestKey());
      if(!raw) return showBest(null);
      const obj = JSON.parse(raw);
      showBest(obj);
    }catch(e){ showBest(null) }
  }
  function showBest(obj){
    const bt = document.getElementById('bestTime'); const be = document.getElementById('bestErrors');
    if(!bt || !be) return;
    if(!obj){ bt.textContent='--'; be.textContent='--'; }
    else { bt.textContent = obj.time.toFixed(2)+'s'; be.textContent = obj.errors; }
  }
  function saveBest(timeSec, errors){
    try{
      const raw = localStorage.getItem(bestKey());
      if(raw){ const prev = JSON.parse(raw); if(prev.time <= timeSec && prev.errors <= errors) return; }
      const obj = { time: timeSec, errors: errors, updated: Date.now() };
      localStorage.setItem(bestKey(), JSON.stringify(obj));
      showBest(obj);
    }catch(e){ }
  }

  // Sonidos simples usando WebAudio
  const audioCtx = (window.AudioContext||window.webkitAudioContext) ? new (window.AudioContext||window.webkitAudioContext)() : null;
  function beep(freq=440,duration=0.12,volume=0.15){ if(!audioCtx) return; const o = audioCtx.createOscillator(); const g = audioCtx.createGain(); o.type='sine'; o.frequency.value=freq; g.gain.value=volume; o.connect(g); g.connect(audioCtx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration); setTimeout(()=>o.stop(), duration*1000 + 30); }
  function playError(){ beep(220,0.14,0.18); }
  function playWin(){ beep(880,0.18,0.2); setTimeout(()=>beep(1120,0.12,0.12),160); }

  // Sugerir solución (placeholder, animación simple)
  let hintUsed = 0;
  let solutionCache = null; // cache a solver solution for use by hints/solve
  const hintBtn = document.getElementById('hintBtn');
  const hintModal = document.getElementById('hintModal');
  const hintText = document.getElementById('hintText');
  const hintConfirm = document.getElementById('hintConfirm');
  const hintCancel = document.getElementById('hintCancel');
  if(hintBtn) hintBtn.addEventListener('click', ()=>{
    giveHint();
  });

  function updateHintUI(){ const el = document.getElementById('hintCount'); if(el) el.textContent = hintUsed; }

  // solver (backtracking) que devuelve un arreglo colPositions[row]=col o null si no hay solución
  function solveN(n){
    const cols = new Array(n).fill(-1);
    const usedCol = new Array(n).fill(false);
    const usedDiag1 = new Array(2*n).fill(false);
    const usedDiag2 = new Array(2*n).fill(false);
    const res = [];
    function place(row){
      if(row===n){ return true; }
      for(let c=0;c<n;c++){
        if(usedCol[c]||usedDiag1[row+c]||usedDiag2[row-c+n]) continue;
        cols[row]=c; usedCol[c]=usedDiag1[row+c]=usedDiag2[row-c+n]=true;
        if(place(row+1)) return true;
        usedCol[c]=usedDiag1[row+c]=usedDiag2[row-c+n]=false; cols[row]=-1;
      }
      return false;
    }
    if(place(0)) return cols.slice(); return null;
  }

  // solver que respeta reinas ya colocadas (fixed: array de {r,c})
  function solveWithFixed(n, fixed){
    // crear mapa por fila
    const fixedMap = new Map();
    for(const q of fixed){
      if(q.r<0 || q.r>=n) return null;
      if(fixedMap.has(q.r) && fixedMap.get(q.r) !== q.c) return null;
      fixedMap.set(q.r, q.c);
    }
    // comprobar que las reinas fijas no se atacan entre sí
    for(let i=0;i<fixed.length;i++){
      for(let j=i+1;j<fixed.length;j++){
        if(attacks(fixed[i].r,fixed[i].c,fixed[j].r,fixed[j].c)) return null;
      }
    }
    const cols = new Array(n).fill(-1);
    const usedCol = new Array(n).fill(false);
    const usedDiag1 = new Array(2*n).fill(false);
    const usedDiag2 = new Array(2*n).fill(false);
    // mark fixed
    for(const [r,c] of fixedMap.entries()){
      if(usedCol[c]||usedDiag1[r+c]||usedDiag2[r-c+n]) return null; // conflict
      cols[r]=c; usedCol[c]=true; usedDiag1[r+c]=true; usedDiag2[r-c+n]=true;
    }
    function place(row){
      if(row===n) return true;
      if(fixedMap.has(row)) return place(row+1);
      for(let c=0;c<n;c++){
        if(usedCol[c]||usedDiag1[row+c]||usedDiag2[row-c+n]) continue;
        cols[row]=c; usedCol[c]=usedDiag1[row+c]=usedDiag2[row-c+n]=true;
        if(place(row+1)) return true;
        usedCol[c]=usedDiag1[row+c]=usedDiag2[row-c+n]=false; cols[row]=-1;
      }
      return false;
    }
    if(place(0)) return cols.slice(); return null;
  }

  function hasAnyConflict(){
    for(let i=0;i<queens.length;i++){
      for(let j=i+1;j<queens.length;j++){
        if(attacks(queens[i].r,queens[i].c,queens[j].r,queens[j].c)) return true;
      }
    }
    return false;
  }

  function giveHint(){
    if(hintUsed>=3){ messageEl.textContent='Ya usaste las 3 pistas disponibles.'; return; }
    // si el tablero actual tiene conflictos, no sugerimos pistas
    if(hasAnyConflict()){
      messageEl.textContent = 'Hay conflictos entre tus reinas actuales. Resuélvelos antes de pedir pista.'; return;
    }
    const solution = solveWithFixed(size, queens);
    if(!solution){ messageEl.textContent='No se encontró una solución compatible con las reinas actuales.'; return; }
    // buscar siguiente posición de la solución que no esté en el tablero
    for(let r=0;r<size;r++){
      const c = solution[r];
      const exists = queens.find(q=>q.r===r && q.c===c);
      if(!exists){
        // mostrar modal y esperar confirmación antes de colocar
        if(hintModal){
          hintText.textContent = `Colocar reina en fila ${r+1}, columna ${c+1}?`;
          hintModal.style.display = 'flex';
          // definir handlers
          const onConfirm = ()=>{
            placeQueen(r,c);
            hintUsed++; updateHintUI(); updateBoardMarkers(); messageEl.textContent = `Pista aplicada (${hintUsed}/3).`;
            playError(); boardEl.classList.add('glow'); setTimeout(()=>boardEl.classList.remove('glow'),700);
            hintModal.style.display = 'none';
            cleanup();
            checkVictory();
          };
          const onCancel = ()=>{
            messageEl.textContent = 'Pista cancelada.';
            hintModal.style.display = 'none';
            cleanup();
          };
          function cleanup(){
            hintConfirm.removeEventListener('click', onConfirm);
            hintCancel.removeEventListener('click', onCancel);
          }
          hintConfirm.addEventListener('click', onConfirm);
          hintCancel.addEventListener('click', onCancel);
        } else {
          // si no hay modal, aplicar directamente
          placeQueen(r,c);
          hintUsed++; updateHintUI(); updateBoardMarkers(); messageEl.textContent = `Pista aplicada (${hintUsed}/3).`;
          playError(); boardEl.classList.add('glow'); setTimeout(()=>boardEl.classList.remove('glow'),700);
          checkVictory();
        }
        return;
      }
    }
    messageEl.textContent='Todas las posiciones de la solución ya están en el tablero.';
  }

  // botón para colocar solución completa
  const solveBtn = document.getElementById('solveBtn');
  if(solveBtn){
    solveBtn.addEventListener('click', ()=>{
      if(!confirm('Colocar solución completa: esto sobrescribirá las reinas actuales. ¿Deseas continuar?')) return;
      if(!solutionCache) solutionCache = solveN(size);
      if(!solutionCache){ messageEl.textContent='No hay solución disponible para este tamaño.'; return; }
      // limpiar tablero y colocar solución
      resetBoardOnly();
      for(let r=0;r<size;r++){
        const c = solutionCache[r];
        placeQueen(r,c);
      }
      updateBoardMarkers(); updateQueenCounter(); updateQueenRemaining();
      showMessage('Solución completa colocada.');
      checkVictory();
    });
  }

  function resetBoardOnly(){
    // quitar reinas visualmente y en estado
    const cells = boardEl.querySelectorAll('.cell.queen');
    cells.forEach(c=>{ c.classList.remove('queen','added'); c.classList.add('removed'); setTimeout(()=>c.classList.remove('removed'),220); });
    queens = [];
    errorCount = 0; updateErrorCounter();
  }

  // helper to show messages in the UI
  function showMessage(text, isError){
    messageEl.textContent = text;
    if(isError){ messageEl.classList.add('error'); setTimeout(()=>messageEl.classList.remove('error'),1200); }
  }

  // colocar una reina con la misma lógica de onCellClick (sin duplicar código)
  function placeQueen(r,c){
    const idx = queens.findIndex(q=>q.r===r && q.c===c);
    if(idx>=0) return; // ya está
    startTimer();
    const conflict = queens.some(q=>attacks(q.r,q.c,r,c));
    queens.push({r,c});
    // animación visual en la celda
    const cell = boardEl.querySelector(`.cell[data-r='${r}'][data-c='${c}']`);
    if(cell){ cell.classList.add('added'); setTimeout(()=>cell.classList.remove('added'),260); }
    if(conflict){
      errorCount++; updateErrorCounter(); playError(); boardEl.classList.add('shake'); setTimeout(()=>boardEl.classList.remove('shake'),420);
      if(mode==='strict'){
        showMessage(`Error detectado. Errores: ${errorCount}/3`, true);
        updateBoardMarkers();
        if(errorCount >= 3){ stopTimer(); showMessage(`Has alcanzado 3 errores. Has perdido. Pulsa Reiniciar para intentarlo de nuevo.`, true); disableBoard(); return; }
        return;
      } else {
        showMessage(`Error detectado: una o más reinas se atacan. Errores: ${errorCount}`, true);
        updateBoardMarkers();
        return;
      }
    }
    showMessage('Reina colocada.');
    updateBoardMarkers();
  }

  function renderBoard(){
    boardEl.innerHTML = '';
    boardEl.style.gridTemplateColumns = `repeat(${size}, var(--cell-size))`;
    for(let r=0;r<size;r++){
      for(let c=0;c<size;c++){
        const cell = document.createElement('div');
        cell.className = 'cell '+(((r+c)%2===0)?'light':'dark');
        cell.dataset.r = r; cell.dataset.c = c;
        updateCellContent(cell);
        cell.addEventListener('click', onCellClick);
        boardEl.appendChild(cell);
      }
    }
    updateQueenCounter();
  }

  function updateCellContent(cell){
    const r = parseInt(cell.dataset.r,10), c = parseInt(cell.dataset.c,10);
    const found = queens.find(q=>q.r===r && q.c===c);
    // no usar texto interno para la reina; usamos el pseudo-elemento CSS (.cell.queen::after)
    cell.textContent = '';
    cell.classList.toggle('queen', !!found);
    // compute if this queen (if present) is in conflict with any other
    cell.classList.remove('error');
    if(found){
      const conflicted = isSquareInConflict(r,c);
      if(conflicted) cell.classList.add('error');
    }
  }

  function onCellClick(e){
    const cell = e.currentTarget; const r = parseInt(cell.dataset.r,10), c = parseInt(cell.dataset.c,10);
    const idx = queens.findIndex(q=>q.r===r && q.c===c);
    if(idx>=0){ // quitar reina
      queens.splice(idx,1); updateBoardMarkers(); return;
    }

    // colocar reina nueva
    startTimer();
    const conflict = queens.some(q=>attacks(q.r,q.c,r,c));
    queens.push({r,c});
    if(conflict){
      // incrementar contador de errores
      errorCount++;
      updateErrorCounter();
      // reproducir sonido y animar
      playError(); boardEl.classList.add('shake'); setTimeout(()=>boardEl.classList.remove('shake'),420);
      if(mode==='strict'){
        // en modo estricto: perder al alcanzar 3 errores
        messageEl.textContent = `Error detectado. Errores: ${errorCount}/3`;
        updateBoardMarkers();
        if(errorCount >= 3){ stopTimer(); messageEl.textContent = `Has alcanzado 3 errores. Has perdido. Pulsa Reiniciar para intentarlo de nuevo.`; disableBoard(); return; }
        checkVictory();
        return;
      } else {
        // leniente: marcar esa casilla como error pero dejar jugar
        messageEl.textContent = `Error detectado: una o más reinas se atacan. Errores: ${errorCount}`;
        updateBoardMarkers(); checkVictory(); return;
      }
    }
    // sin conflicto al colocarla
    messageEl.textContent = 'Reina colocada.';
    updateBoardMarkers();
    checkVictory();
  }

  function disableBoard(){
    boardEl.classList.add('disabled');
    boardEl.querySelectorAll('.cell').forEach(c=>{
      c.style.pointerEvents = 'none';
    });
  }
  function enableBoard(){
    boardEl.classList.remove('disabled');
    boardEl.querySelectorAll('.cell').forEach(c=>{
      c.style.pointerEvents = '';
    });
  }

  function updateBoardMarkers(){
    boardEl.querySelectorAll('.cell').forEach(cell=> updateCellContent(cell));
    updateQueenCounter();
    updateQueenRemaining();
  }

  // Comprueba si una casilla (r,c) está en conflicto con cualquiera de las otras reinas
  function isSquareInConflict(r,c){
    for(const q of queens){
      if(q.r===r && q.c===c) continue; // omitir misma
      if(attacks(q.r,q.c,r,c)) return true;
    }
    return false;
  }

  function attacks(r1,c1,r2,c2){
    if(r1===r2) return true; if(c1===c2) return true; if(Math.abs(r1-r2)===Math.abs(c1-c2)) return true; return false;
  }

  function checkVictory(){
    // victoria: hay exactamente 'size' reinas y ninguna se ataca entre sí
    if(queens.length !== size) return false;
    for(let i=0;i<queens.length;i++){
      for(let j=i+1;j<queens.length;j++){
        if(attacks(queens[i].r,queens[i].c,queens[j].r,queens[j].c)) return false;
      }
    }
    // victoria lograda
    const totalTime = ((Date.now()-startTime)||0)/1000; stopTimer(); messageEl.textContent = `¡Has ganado! Colocaste ${size} reinas sin que se ataquen. Tiempo: ${totalTime.toFixed(2)}s`;
    playWin(); boardEl.classList.add('glow'); setTimeout(()=>boardEl.classList.remove('glow'),1100);
    // guardar mejor tiempo/errores
    saveBest(totalTime, errorCount);
    disableBoard();
    return true;
  }

  // inicialización
  initControls(); renderBoard();
})();