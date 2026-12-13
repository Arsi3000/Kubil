'use strict';

//  Input
function tryActivateOrb() {
    const px = player.x, py = player.y, pw = player.w, ph = player.h;
    for (const obj of level) {
        if (obj.type !== 'orb' || !obj.implemented) continue;
        if (collectedOrbs.has(obj.uid)) continue;
        const overlapX = (px + pw) > obj.x && px < (obj.x + obj.w);
        const overlapY = py < (obj.y + obj.h) && (py + ph) > obj.y;
        if (!overlapX || !overlapY) continue;
        collectedOrbs.add(obj.uid);
        if (obj.color === 'yellow') {
            player.vy = TEMPO.jumpImpulse;
            player.grounded = false;
        } else if (obj.color === 'red') {
            player.vy = TEMPO.jumpImpulse * 1.5;
            player.grounded = false;
        } else if (obj.color === 'green') {
            // ПЛАН 8 / B: зелёный орб — разворот гравитации + короткий откат назад.
            flipGravity();
            player.vy = TEMPO.jumpImpulse * 0.9 * player.gravityDir;
            player.grounded = false;
        } else if (obj.color === 'blue') {
            flipGravity();
        } else if (obj.color === 'dash') {
            player.vy = TEMPO.jumpImpulse * 0.5;
            player.grounded = false;
            speedState.mul = Math.min(1.849, speedState.mul * 1.15);
        } else if (obj.color === 'black') {
            flipGravity();
            player.vy = TEMPO.jumpImpulse * 0.6 * player.gravityDir;
        } else if (obj.color === 'spider') {
            const gyS = window.innerHeight - CONFIG.groundHeight;
            player.y = player.gravityDir > 0 ? gyS - player.h : 0;
            flipGravity();
        }
        player.rotation += Math.PI / 2;
        music.sfx('jump');
        scoreRhythm();
        music.pulseLayer('hihat', 2);
        return true;
    }
    return false;
}

function onAction(type) {
    if (editor.classList.contains('active')) return;
    if (!isRunning || !player.alive || paused) return;
    const gy = window.innerHeight - CONFIG.groundHeight;
    if (type === 'down' && tryActivateOrb()) return; // орб съел тап
    if (player.mode === 'cube') {
        player.holding = (type === 'down');
        if (type === 'up') player.comboJumps = 0; // отпустили — серия прервалась
        if (type === 'down' && player.grounded) {
            player.vy = TEMPO.jumpImpulse;
            player.comboJumps = 1; // «кузнечик»: первый прыжок серии
            player.grounded = false;
            player.rotation += Math.PI / 2;
            if (tutorialShown) hideTutorial(); // K2: игрок сделал прыжок — подсказка не нужна
            music.sfx('jump');
            scoreRhythm();
            music.pulseLayer('hihat', 2);
            for (let i = 0; i < 10; i++) spawnP(player.x - cameraX, gy - 0, rand(-100, 100), rand(-150, -40), '#0ff', rand(0.3, 0.6), rand(2, 4));
        }
    } else if (player.mode === 'ship') {
        player.holding = (type === 'down');
    } else if (player.mode === 'ball') {
        if (type === 'down') {
            player.gravityTarget = -player.gravityTarget;
            player.gravityDir = player.gravityTarget;
            player.vy = -player.gravityDir * TEMPO.ballImpulse;
            updateGravityIndicator();
            music.sfx('jump');
            scoreRhythm();
            music.pulseLayer('hihat', 2);
            for (let i = 0; i < 8; i++) spawnP(player.x - cameraX, gy - player.y - player.h / 2, rand(-80, 80), rand(-80, 80), '#ff0', rand(0.3, 0.5), rand(2, 4));
        }
    } else if (player.mode === 'ufo') {
        if (type === 'down') {
            player.vy = TEMPO.ufoImpulse * player.gravityDir;
            player.grounded = false;
            music.sfx('jump');
            scoreRhythm();
            music.pulseLayer('hihat', 2);
            for (let i = 0; i < 6; i++) spawnP(player.x - cameraX, gy - player.y - player.h / 2, rand(-60, 60), rand(-40, 40), '#f80', rand(0.25, 0.45), rand(2, 3));
        }
    } else if (player.mode === 'robot') {
        if (type === 'down' && player.grounded) {
            player.holdStart = music.ctx.currentTime;
            player.vy = TEMPO.robotJump * player.gravityDir;
            player.grounded = false;
            player.rotation = 0;
            music.sfx('jump');
            scoreRhythm();
            music.pulseLayer('hihat', 2);
        }
    } else if (player.mode === 'spider') {
        if (type === 'down' && !player.spiderLock) {
            const now = music.ctx ? music.ctx.currentTime : 0;
            if (now - player.spiderLock > 0.05) {
                player.gravityTarget = -player.gravityTarget;
                player.gravityDir = player.gravityTarget;
                const ceiling = getCeilingHeight();
                if (player.y <= ceiling / 2) {
                    player.y = ceiling - player.h; // к потолку
                    player.vy = 0;
                } else {
                    player.y = 0; // к полу
                    player.vy = 0;
                }
                player.spiderLock = now;
                updateGravityIndicator();
                music.sfx('mode');
                scoreRhythm();
                music.pulseLayer('hihat', 2);
                for (let i = 0; i < 10; i++) spawnP(player.x - cameraX, gy - player.y - player.h / 2, rand(-100, 100), rand(-100, 100), '#f55', rand(0.3, 0.5), rand(2, 3));
            }
        }
    } else if (player.mode === 'wave' || player.mode === 'swing') {
        player.holding = (type === 'down');
    }
}

canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); onEditorPointerDown(e); onAction('down'); });
canvas.addEventListener('pointermove', (e) => { onEditorPointerMove(e); });
canvas.addEventListener('pointerup',   (e) => { e.preventDefault(); onEditorPointerUp(e); onAction('up'); });
canvas.addEventListener('pointercancel', (e) => { e.preventDefault(); onEditorPointerUp(e); onAction('up'); });

window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
    if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
    e.preventDefault();
    if (e.repeat) return;
    onAction('down');
});
window.addEventListener('keyup', (e) => {
    if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
    e.preventDefault();
    onAction('up');
});

practiceToggle.addEventListener('change', () => {
    practiceMode = practiceToggle.checked;
    deathsInPractice = 0;
    updatePracticeUI();
});
const SKINS = ['cyber', 'dragon', 'racer'];
let playerSkin = 'cyber';
try {
    const savedSkin = localStorage.getItem('gd_skin');
    if (SKINS.includes(savedSkin)) playerSkin = savedSkin;
} catch (e) { /* localStorage может быть недоступен */ }
if (skinSel) {
    skinSel.value = playerSkin;
    skinSel.addEventListener('change', () => {
        if (SKINS.includes(skinSel.value)) {
            playerSkin = skinSel.value;
            try { localStorage.setItem('gd_skin', playerSkin); } catch (e) {}
        }
    });
}
window.addEventListener('keydown', (e) => {
    if (testingFromEditor && e.code === 'KeyR') { e.preventDefault(); returnToEditor2(); return; }
    if (testingFromEditor && e.code === 'Escape') { e.preventDefault(); returnToEditor2(); return; }
    if (editor && editor.classList.contains('active')) return;
    if (e.code !== 'KeyR' || !practiceMode || !isRunning || !player.alive) return;
    e.preventDefault();
    const fromBeat = respawnBeat;
    music.stop();
    resetPlayer(fromBeat, respawnSnapshot);
    startRun(fromBeat);
});

startBtn.addEventListener('click', async () => {
    if (isRunning) return;
    startBtn.disabled = true;
    hideFinishOverlay();
    finishPending = false;
    respawnAt = 0;
    reachedCheckpoint = -1;
    respawnBeat = 0;
    respawnSnapshot = null;
    updatePracticeUI();
    clearDeathMarks();
    attempts++;
    attemptsEl.textContent = attempts;
    resuming = false;
    resetPlayer();
    startBtn.style.display = 'none';
    if (pauseActions) pauseActions.classList.remove('show');
    // БАГ 1: старт по жесту — процедурная музыка играет сразу, без ожидания mp3.
    // Внешний mp3 (jsDelivr/GitHub) отдавал ERR_ABORTED и давал ~9 с пустого экрана.
    // Догружаем его в фоне; смена статуса обновит HUD, когда сеть ответит.
    (async () => {
        await music.resume();
        startRun(0);
        try {
            const chain = await music.loadExternalChain(CONFIG.musicUrls);
            updateMusicStatus(music.usingExternal, chain);
        } catch (e) { /* сеть недоступна — остаётся процедурная музыка */ }
    })();
});
if (pauseBtn) pauseBtn.addEventListener('click', () => { togglePause(); });
if (hudToggle) {
    try { hudToggle.checked = localStorage.getItem('gd_hud_visible') !== '0'; } catch(e){}
    const applyHud = () => { if (uiEl) uiEl.classList.toggle('hidden', !hudToggle.checked); };
    applyHud();
    hudToggle.addEventListener('change', () => {
        applyHud();
        try { localStorage.setItem('gd_hud_visible', hudToggle.checked ? '1' : '0'); } catch(e){}
    });
}
// Синхронизация состояния звука (кнопка + оба ползунка)
function syncVolumeUI() {
    const v = music.userVolume;
    if (volumeInput && Number(volumeInput.value) !== v) volumeInput.value = v;
    if (volumePopupRange && Number(volumePopupRange.value) !== v) volumePopupRange.value = v;
    if (volumeBtn) {
        setButtonContent(volumeBtn, music.muted ? 'i-mute' : 'i-sound', music.muted ? 'Включить звук' : 'Выключить звук');
        volumeBtn.classList.toggle('muted', music.muted);
        volumeBtn.title = music.muted ? 'Звук выключен — нажмите, чтобы включить' : 'Звук включён — нажмите, чтобы выключить';
    }
}
function setVolumeFromUI(v) {
    music.setVolume(v);
    if (music.muted && music.userVolume > 0) music.setMuted(false); // пользователь поднял громкость — включаем звук
    syncVolumeUI();
}
if (volumeInput) volumeInput.addEventListener('input', () => setVolumeFromUI(parseFloat(volumeInput.value)));
if (volumePopupRange) volumePopupRange.addEventListener('input', () => setVolumeFromUI(parseFloat(volumePopupRange.value)));

// Кнопка звука: короткий тап — mute/вкл, удержание — поповер с ползунком
let volHoldTimer = null, volLongPress = false;
function hideVolumePopover() { if (volumePopover) volumePopover.classList.remove('show'); }
if (volumeBtn) {
    volumeBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        volLongPress = false;
        volHoldTimer = setTimeout(() => {
            volLongPress = true;
            syncVolumeUI();
            if (volumePopover) volumePopover.classList.add('show');
        }, 420);
    });
    const onVolEnd = (e) => {
        if (volHoldTimer) { clearTimeout(volHoldTimer); volHoldTimer = null; }
        if (volLongPress) { volLongPress = false; return; } // удержание — поповер уже открыт
        hideVolumePopover();
        music.setMuted(!music.muted);
        syncVolumeUI();
    };
    volumeBtn.addEventListener('pointerup', onVolEnd);
    volumeBtn.addEventListener('pointercancel', () => { if (volHoldTimer) { clearTimeout(volHoldTimer); volHoldTimer = null; } volLongPress = false; });
    volumeBtn.addEventListener('pointerleave', () => { if (volHoldTimer) { clearTimeout(volHoldTimer); volHoldTimer = null; } });
}
// Клик вне поповера — закрыть
document.addEventListener('pointerdown', (e) => {
    if (!volumePopover || !volumePopover.classList.contains('show')) return;
    if (volumePopover.contains(e.target) || (volumeBtn && volumeBtn.contains(e.target))) return;
    hideVolumePopover();
}, true);
syncVolumeUI();

// Кнопка редактора в верхней рамке
if (hudEditorBtn) hudEditorBtn.addEventListener('click', (e) => {
    e.preventDefault();
    closeSettings();
    if (typeof openEditor2 === 'function') openEditor2();
});

if (settingsBtn) settingsBtn.addEventListener('click', () => {
    const open = !settingsEl.classList.contains('open');
    document.body.classList.toggle('settings-open', open);
    settingsEl.classList.toggle('open', open);
    setButtonContent(settingsBtn, open ? 'i-x' : 'i-settings', open ? 'Закрыть' : 'Настройки');
    settingsBtn.style.borderColor = open ? '#60a5fa' : '';
    if (open) hideVolumePopover();
    if (open && !paused && isRunning) pauseGame();
});
if (pauseResumeBtn) pauseResumeBtn.addEventListener('click', () => { closeSettings(); resumeFromPause(); });
if (pauseRestartBtn) pauseRestartBtn.addEventListener('click', () => {
    closeSettings();
    if (pauseActions) pauseActions.classList.remove('show');
    setPauseIcon(false);
    paused = false;
    resuming = false;
    respawnAt = 0;
    reachedCheckpoint = -1;
    respawnBeat = 0;
    respawnSnapshot = null;
    resetPlayer();
    startRun(0);
});

function finishRestart() {
    hideFinishOverlay();
    finishPending = false;
    respawnAt = 0;
    reachedCheckpoint = -1;
    respawnBeat = 0;
    respawnSnapshot = null;
    clearDeathMarks();
    attempts++;
    if (attemptsEl) attemptsEl.textContent = attempts;
    resuming = false;
    resetPlayer();
    startRun(0);
}
function finishNextLevel() {
    hideFinishOverlay();
    finishPending = false;
    // ПЛАН 2 / БЛОК E: кнопка «Повысить уровень» ведёт к следующему уровню,
    // а не просто увеличивает сложность текущего.
    if (typeof window.nextLevel === 'function' && window.nextLevel()) return;
    const order = DIFFICULTY_SCALE.map(d => d.key);
    const source = (difficultySel && difficultySel.value) || currentLevelData.difficulty || 'easy';
    const cur = order.indexOf(source);
    const next = order[Math.min(order.length - 1, Math.max(0, cur) + 1)];
    currentLevelData.difficulty = next;
    if (typeof difficultyEl !== 'undefined' && difficultyEl) {
        const d = difficultyInfo(next);
        difficultyEl.textContent = d.name + ' ' + '★'.repeat(d.stars);
    }
    if (typeof difficultySel !== 'undefined' && difficultySel) difficultySel.value = next;
    if (typeof saveLevel === 'function') saveLevel();
    finishRestart();
}
if (finishReplayBtn) finishReplayBtn.addEventListener('click', finishRestart);
if (finishNextBtn) finishNextBtn.addEventListener('click', finishNextLevel);
if (finishContinueBtn) finishContinueBtn.addEventListener('click', () => {
    hideFinishOverlay();
    // ПЛАН 9: «Продолжить» запускает текущую карту заново, а не просто
    // закрывает оверлей — иначе экран остаётся статичным без управления.
    if (typeof finishRestart === 'function') finishRestart();
    if (typeof showStatus === 'function') showStatus('Финиш · осмотрите уровень');
});

window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    if (editor && editor.classList.contains('active')) return;
    e.preventDefault();
    if (settingsEl && settingsEl.classList.contains('open')) { closeSettings(); return; }
    hideVolumePopover();
    togglePause();
});
