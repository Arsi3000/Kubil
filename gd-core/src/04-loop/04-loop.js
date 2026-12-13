'use strict';

function startRun(fromBeat = 0) {
    // ПЛАН 8 / A1: трек уровня по жесту старта; при отсутствии — процедурка.
    // Источник метаданных — GD_LEVELS[currentLevelIdx] (на старте currentLevelData
    // ещё может быть ручной картой без поля music).
    if (typeof music.ensureLevelAudio === 'function' && typeof GD_LEVELS !== 'undefined') {
        const meta = GD_LEVELS[currentLevelIdx] || GD_LEVELS[0];
        if (typeof setLevelTempo === 'function') setLevelTempo(meta.bpm);
        music.ensureLevelAudio({
            // BPM трека — из метаданных уровня (A1), не из ручной карты.
            bpm: meta.bpm,
            music: (currentLevelData && currentLevelData.music) || meta.music
        });
    }
    const offsetSec = (parseFloat(offsetInput.value) || 0) / 1000;
    const when = music.ctx.currentTime + LEAD_IN;
    const musicStart = music.start(fromBeat, when);
    startTime = musicStart + offsetSec;
    resetSpeedState(); // P0: сброс speed-сегментов на каждом забеге
    if (fromBeat > 0) {
        const spd = speedAtBeat(fromBeat);
        if (spd !== 1) {
            speedState.mul = spd;
            speedState.segments[0].mul = spd;
        }
    }
    isRunning = true;
    paused = false;
    music.resetLayers();
    if (!resuming) {
        resetRhythm();
        ghostRecording.length = 0;
        ghostNextBeat = 0;
    }
    ghostIndex = 0;
    loadGhost();
}
let resuming = false;

function pauseGame() {
    if (!isRunning || paused) return;
    pausedElapsed = music.ctx.currentTime - startTime;
    isRunning = false;
    paused = true;
    player.holding = false;
    music.stop();
    if (typeof music.pauseLevelAudio === 'function') music.pauseLevelAudio();
    if (pauseActions) pauseActions.classList.add('show');
    setPauseIcon(true);
}
function togglePause() {
    if (!player.alive || !isRunning && !paused) return;
    if (paused) resumeFromPause();
    else pauseGame();
}
async function resumeFromPause() {
    if (!paused) return;
    paused = false;
    if (pauseActions) pauseActions.classList.remove('show');
    setPauseIcon(false);
    player.holding = false;
    ghostNextBeat = Math.floor(music.getBeatFloat() / GHOST_STEP) * GHOST_STEP;
    await music.resume();
    if (typeof music.resumeLevelAudio === 'function') music.resumeLevelAudio();
    const fromBeat = pausedElapsed * CONFIG.BPM / 60;
    resuming = true;
    startRun(fromBeat);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
