// Web Audio API & Game Loop Engine
window.RhythmEngine = (() => {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    
    let audioCtx, audioBuffer, audioSource;
    let chart = [];
    let isPlaying = false;
    let isPaused = false; 
    let startTime = 0;
    const calibrationOffset = 0.05; 
    
    // Game State
    let state = { score: 0, combo: 0, maxCombo: 0, hits: 0, totalNotes: 0 };
    const lanes = 4;
    const scrollSpeed = 450; 
    
    const keys = ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'];
    const keySymbols = ['←', '↓', '↑', '→'];
    const keyState = [false, false, false, false];

    // DOM Elements
    const elScore = document.getElementById('hud-score');
    const elCombo = document.getElementById('hud-combo');
    const elAcc = document.getElementById('hud-acc');
    const elJudgment = document.getElementById('judgment-text');
    
    const elPauseMenu = document.getElementById('pause-menu');
    const btnResume = document.getElementById('btn-resume');
    const btnExit = document.getElementById('btn-exit');

    const colorPrimary = '#00ffff'; 
    const colorSecondary = '#9d00ff';

    // ---hit sound ---
    let hitSoundBuffer = null;

    // Fungsi untuk memuat hit sound (dipanggil di init)
    async function loadHitSound() {
        try {
            const response = await fetch('/audio/hit.mp3');
            if (!response.ok) throw new Error('Hit sound not found');
            const arrayBuffer = await response.arrayBuffer();
            hitSoundBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        } catch (error) {
            console.warn('Gagal memuat hit sound:', error);
        }
    }

    // Fungsi untuk memutar hit sound
    function playHitSound() {
        if (!hitSoundBuffer || !audioCtx) return;
        try {
            const source = audioCtx.createBufferSource();
            source.buffer = hitSoundBuffer;
            const gain = audioCtx.createGain();
            gain.gain.value = 0.3; // volume
            source.connect(gain);
            gain.connect(audioCtx.destination);
            source.start();
        } catch (e) {
            console.warn('Gagal memutar hit sound:', e);
        }
    }
    // --- Akhir tambahan ---

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);

    // Ubah init menjadi async
    async function init(songData) {
        resize();
        // Reset state tanpa health
        state = { score: 0, combo: 0, maxCombo: 0, hits: 0, totalNotes: 0 };
        chart = typeof songData.chart_data === 'string' ? JSON.parse(songData.chart_data) : songData.chart_data;
        chart.forEach(n => n.hit = false);
        state.totalNotes = chart.length;
        
        isPaused = false;
        elPauseMenu.classList.add('hidden');
        updateHUD();
        
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        // Muat hit sound
        await loadHitSound();
        
        try {
            const response = await fetch(songData.audio_url);
            const arrayBuffer = await response.arrayBuffer();
            audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
            
            audioSource = audioCtx.createBufferSource();
            audioSource.buffer = audioBuffer;
            audioSource.connect(audioCtx.destination);
            
            startTime = audioCtx.currentTime + 1.5; 
            audioSource.start(startTime);
            isPlaying = true;
            
            requestAnimationFrame(gameLoop);
        } catch (error) {
            console.error("Audio gagal dimuat:", error);
            alert("Gagal memuat lagu! Cek path audio di database.");
        }
    }

    function togglePause() {
        if (!isPlaying) return; 
        
        isPaused = !isPaused;
        
        if (isPaused) {
            audioCtx.suspend(); 
            elPauseMenu.classList.remove('hidden'); 
        } else {
            audioCtx.resume(); 
            elPauseMenu.classList.add('hidden'); 
            requestAnimationFrame(gameLoop); 
        }
    }

    function exitGame() {
        isPlaying = false;
        isPaused = false;
        elPauseMenu.classList.add('hidden');
        if(audioSource) audioSource.stop();
        if(audioCtx) audioCtx.close();
        
        switchView('menu');
    }

    btnResume.addEventListener('click', togglePause);
    btnExit.addEventListener('click', exitGame);

    function updateHUD() {
        elScore.innerText = state.score;
        elCombo.innerText = state.combo;
        const acc = state.totalNotes === 0 ? 100 : Math.round((state.hits / chart.length) * 100);
        elAcc.innerText = `${acc}%`;
        
        if(state.combo > 10 && state.combo % 10 === 0) {
            elCombo.parentElement.classList.remove('shake');
            void elCombo.parentElement.offsetWidth; 
            elCombo.parentElement.classList.add('shake');
        }
    }

    function showJudgment(text, color) {
        elJudgment.innerText = text;
        elJudgment.style.color = color;
        elJudgment.classList.remove('anim-pop');
        void elJudgment.offsetWidth;
        elJudgment.classList.add('anim-pop');
    }

    function registerHit(lane) {
        if(!isPlaying || isPaused) return; 
        
        const currentTime = audioCtx.currentTime - startTime - calibrationOffset;
        const hitWindow = 0.15; 
        
        let targetNote = chart.find(n => n.l === lane && !n.hit && n.t > currentTime - hitWindow && n.t < currentTime + hitWindow);
        
        if (targetNote) {
            targetNote.hit = true;
            
            // --- Mainkan suara hit ---
            playHitSound();
            
            const diff = Math.abs(targetNote.t - currentTime);
            
            if (diff < 0.05) { 
                state.score += 300; state.combo++; state.hits++;
                showJudgment('PERFECT', '#00ffff');
            } else if (diff < 0.1) { 
                state.score += 100; state.combo++; state.hits++;
                showJudgment('GREAT', '#00ff00');
            } else { 
                state.score += 50; state.combo++; state.hits++;
                showJudgment('GOOD', '#ffff00');
            }
        } else {
            state.combo = 0; 
        }
        
        if(state.combo > state.maxCombo) state.maxCombo = state.combo;
        updateHUD();
    }

    function endGame(status) {
        isPlaying = false;
        if(audioSource) audioSource.stop(); 
        
        let grade = 'C';
        const acc = (state.hits / state.totalNotes) * 100;
        
        if(acc === 100) grade = 'SS';
        else if(acc > 90) grade = 'S';
        else if(acc > 80) grade = 'A';
        else if(acc > 70) grade = 'B';

        document.getElementById('res-grade').innerText = grade;
        document.getElementById('res-grade').style.color = colorPrimary;
        document.getElementById('res-score').innerText = state.score;
        document.getElementById('res-combo').innerText = state.maxCombo;
        document.getElementById('res-acc').innerText = acc.toFixed(1);
        
        if (typeof currentSongId !== 'undefined' && currentSongId) {
            fetch('/api/scores', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ song_id: currentSongId, score: state.score, max_combo: state.maxCombo, accuracy: acc, grade: grade })
            });
        }

        setTimeout(() => switchView('result'), 1000);
    }

    function drawArrow(ctx, x, y, size, direction, strokeColor, isGlow) {
        ctx.save();
        ctx.translate(x, y);
        
        if (direction === 0) ctx.rotate(-Math.PI / 2);
        else if (direction === 1) ctx.rotate(Math.PI);
        else if (direction === 2) ctx.rotate(0);
        else if (direction === 3) ctx.rotate(Math.PI / 2);
        
        ctx.beginPath();
        ctx.moveTo(0, -size / 2);           
        ctx.lineTo(size / 2, size / 6);     
        ctx.lineTo(size / 4, size / 6);     
        ctx.lineTo(size / 4, size / 2);     
        ctx.lineTo(-size / 4, size / 2);    
        ctx.lineTo(-size / 4, size / 6);    
        ctx.lineTo(-size / 2, size / 6);    
        ctx.closePath();
        
        if (isGlow) {
            ctx.shadowBlur = 15;
            ctx.shadowColor = strokeColor;
        } else {
            ctx.shadowBlur = 0;
        }
        
        ctx.fillStyle = 'rgba(10, 10, 18, 0.8)'; 
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = strokeColor;
        ctx.stroke();
        
        ctx.restore();
    }

    function gameLoop() {
        if(!isPlaying) return;
        if(isPaused) return; 
        
        const currentTime = audioCtx.currentTime - startTime;
        ctx.clearRect(0, 0, canvas.width, canvas.height); 

        const laneWidth = 80;
        const startX = (canvas.width / 2) - ((lanes * laneWidth) / 2);
        const hitY = canvas.height * 0.85;

        for(let i=0; i<lanes; i++) {
            const lx = startX + (i * laneWidth);
            const centerX = lx + (laneWidth / 2);
            
            ctx.fillStyle = 'rgba(255,255,255,0.02)';
            ctx.fillRect(lx, 0, laneWidth - 2, canvas.height);
            
            const arrowColor = keyState[i] ? colorSecondary : colorPrimary;
            drawArrow(ctx, centerX, hitY, 50, i, arrowColor, keyState[i]);
            
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.font = '24px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(keySymbols[i], centerX, hitY + 50);
        }

        let allDone = true;

        chart.forEach(note => {
            if(note.hit) return;
            const timeDiff = note.t - currentTime;
            
            if(timeDiff > 2.5) { allDone = false; return; } 
            
            if(timeDiff < -0.15) { 
                note.hit = true;
                state.combo = 0;
                showJudgment('MISS', '#ff0000');
                updateHUD();
                return;
            }
            
            allDone = false;
            const y = hitY - (timeDiff * scrollSpeed);
            const x = startX + (note.l * laneWidth) + (laneWidth / 2);

            drawArrow(ctx, x, y, 46, note.l, '#ffffff', true);
        });

        const isAudioFinished = audioBuffer && currentTime >= audioBuffer.duration;
        const isChartFinished = allDone && chart.length > 0 && currentTime > chart[chart.length-1].t + 2;

        if (isAudioFinished || isChartFinished) {
            endGame('CLEARED');
        } else {
            requestAnimationFrame(gameLoop);
        }
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            togglePause();
            return;
        }

        if (keys.includes(e.key)) {
            e.preventDefault(); 
        }
        
        if (isPaused) return;

        const idx = keys.indexOf(e.key);
        if(idx !== -1 && !keyState[idx]) { 
            keyState[idx] = true; 
            registerHit(idx); 
        }
    });

    window.addEventListener('keyup', (e) => {
        const idx = keys.indexOf(e.key);
        if(idx !== -1) {
            keyState[idx] = false;
        }
    });

    document.querySelectorAll('.touch-lane').forEach(el => {
        el.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if(isPaused) return;
            const lane = parseInt(el.getAttribute('data-lane'));
            keyState[lane] = true; 
            registerHit(lane);
        });
        el.addEventListener('touchend', (e) => {
            e.preventDefault();
            const lane = parseInt(el.getAttribute('data-lane'));
            keyState[lane] = false;
        });
    });

    return { init };
})();