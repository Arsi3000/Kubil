'use strict';

//  DOM / state
const canvas = document.getElementById('game');
// ПЛАН 7 / этап 3: ctx делаем переменной, чтобы render мог временно
// переключить рисование в офскрин-слой world и затем сделать композит.
let ctx = canvas.getContext('2d');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
function setPauseIcon(playing) {
    if (!pauseBtn) return;
    const use = pauseBtn.querySelector('use');
    if (use) use.setAttribute('href', playing ? '#i-play' : '#i-pause');
    pauseBtn.title = playing ? 'Продолжить (Esc)' : 'Пауза / Продолжить (Esc)';
}
const settingsBtn = document.getElementById('settings-btn');
const volumeBtn = document.getElementById('volume-btn');
const volumePopover = document.getElementById('volume-popover');
const volumePopupRange = document.getElementById('volume-popup-range');
const hudEditorBtn = document.getElementById('hud-editor-btn');
// Единое закрытие меню настроек (используется и вводом, и редактором)
function closeSettings() {
    if (settingsEl) settingsEl.classList.remove('open');
    document.body.classList.remove('settings-open');
    if (settingsBtn) setButtonContent(settingsBtn, 'i-settings', 'Настройки');
    if (settingsBtn) settingsBtn.style.borderColor = '';
}
function iconMarkup(ico) {
    if (!ico) return '';
    if (ico.startsWith('t-')) return `<span class="letter-ico">${ico.slice(2)}</span>`;
    return `<svg class="ic lg"><use href="#${ico}"/></svg>`;
}
function setButtonContent(btn, ico, label) {
    if (!btn) return;
    let use = btn.querySelector('use');
    if (!use) { btn.innerHTML = `<svg class="ic"><use href="#${ico}"/></svg><span class="btn-label"></span>`; use = btn.querySelector('use'); }
    use.setAttribute('href', '#' + ico);
    const lab = btn.querySelector('.btn-label');
    if (lab) lab.textContent = label;
}
const pauseActions = document.getElementById('pause-actions');
const pauseResumeBtn = document.getElementById('pause-resume');
const pauseRestartBtn = document.getElementById('pause-restart');
const attemptsEl = document.getElementById('attempts');
// Финиш уровня
const finishOverlay = document.getElementById('finish-overlay');
const finishAttemptsEl = document.getElementById('finish-attempts');
const finishStarsEl = document.getElementById('finish-stars');
const finishReplayBtn = document.getElementById('finish-replay');
const finishNextBtn = document.getElementById('finish-next');
const finishContinueBtn = document.getElementById('finish-continue');
const tutorialHintEl = document.getElementById('tutorial-hint');
let tutorialDeaths = 0, tutorialShown = false; // K2
function showTutorial(msg) {
    if (!tutorialHintEl) return;
    tutorialHintEl.textContent = msg;
    tutorialHintEl.style.opacity = '1';
    tutorialShown = true;
}
function hideTutorial() {
    if (!tutorialHintEl) return;
    tutorialHintEl.style.opacity = '0';
    tutorialShown = false;
}
const progressEl = document.getElementById('progress');
const beatEl = document.getElementById('beat');
const bpmEl = document.getElementById('bpm');
const coinsEl = document.getElementById('coins');
const relicComboEl = document.getElementById('relic-combo');
const secretsEl = document.getElementById('secrets');
const modeEl = document.getElementById('mode');
const difficultyEl = document.getElementById('difficulty'); // J1
const beatIndicator = document.getElementById('beat-indicator');
const practiceToggle = document.getElementById('practice-toggle');
const hudToggle = document.getElementById('hud-toggle');
const uiEl = document.getElementById('ui');
// K5: настройки камеры
let cameraZoomEnabled = true, cameraShakeEnabled = true;
const camZoomEl = document.getElementById('cam-zoom');
const camShakeEl = document.getElementById('cam-shake');
if (camZoomEl) camZoomEl.addEventListener('change', () => { cameraZoomEnabled = camZoomEl.checked; });
if (camShakeEl) camShakeEl.addEventListener('change', () => { cameraShakeEnabled = camShakeEl.checked; });
const practiceRow = document.getElementById('practice-row');
const practiceStateEl = document.getElementById('practice-state');
const skinSel = document.getElementById('skin-sel');
const cpCountEl = document.getElementById('cp-count');
const practiceDeathsEl = document.getElementById('practice-deaths');
const cpFlash = document.getElementById('cp-flash');
const volumeInput = document.getElementById('volume');
const offsetInput = document.getElementById('offset');
const bpmInput = document.getElementById('bpm-input');
const modeIndicatorEl = document.getElementById('mode-indicator');
const gravityIndicatorEl = document.getElementById('gravity-indicator');
const editor = document.getElementById('editor');
const settingsEl = document.getElementById('settings');
const portalModeSel = document.getElementById('portal-mode');
const orbColorSel = document.getElementById('orb-color');
const padColorSel = document.getElementById('pad-color'); // ПЛАН 8 / B
const colorSel = document.getElementById('color-sel');
const zInput = document.getElementById('z-input');
const undoBtn = document.getElementById('undo-btn');
const redoBtn = document.getElementById('redo-btn');
const duplicateBtn = document.getElementById('duplicate-btn');
const locationBanner = document.getElementById('location-banner');
const locNameEl = locationBanner ? locationBanner.querySelector('.loc-name') : null;
const locSubEl = locationBanner ? locationBanner.querySelector('.loc-sub') : null;
const musicStatusEl = document.getElementById('music-status');
function setMusicStatus(text, ico) {
    if (!musicStatusEl) return;
    musicStatusEl.textContent = '';
    if (ico) { const s = document.createElementNS('http://www.w3.org/2000/svg','svg');
        s.setAttribute('class','ic sm'); const u = document.createElementNS('http://www.w3.org/2000/svg','use');
        u.setAttribute('href','#' + ico); s.appendChild(u); musicStatusEl.appendChild(s);
        musicStatusEl.appendChild(document.createTextNode(' ')); }
    musicStatusEl.appendChild(document.createTextNode(text));
}

function updateMusicStatus(isMp3, chainResult) {
    if (!musicStatusEl) return;
    if (isMp3) {
        let host = 'GitHub';
        if (chainResult && chainResult.url) {
            try {
                const u = new URL(chainResult.url);
                host = u.hostname.replace(/^cdn\./, '').replace(/^www\./, '');
            } catch (e) { host = 'mp3'; }
        }
        const skipped = chainResult && chainResult.tried ? chainResult.tried.length : 0;
        setMusicStatus('mp3 · ' + host + (skipped ? ' (после ' + skipped + ' неудач)' : ''), 'i-music');
        musicStatusEl.className = 'mp3';
    } else {
        const tried = chainResult && chainResult.tried ? chainResult.tried.length : 0;
        setMusicStatus('процедурная (fallback' + (tried ? ', ' + tried + ' URL не сработали' : '') + ')', 'i-music');
        musicStatusEl.className = 'proc';
    }
}

const music = new MusicEngine();
const LEAD_IN = 0.15;

const CONFIG = {
    BPM: 128, pixelsPerBeat: 200,
    gravity: 2400, jumpImpulse: 780,
    groundHeight: 100, playerSize: 44,
    worldBlocksHigh: 14,        // 14 блоков ≈ 616 px (вмещает все текущие уровни, y ≤ 300)
    blockUnit: 44,              // размер блока (.unit в редакторе)
    // ПЛАН 7 / 4в: сборка объектов от правого фронта. Хитбоксы НЕ зависят от k.
    buildMargin: 40,            // фронт на w - margin
    buildSpan: 130,             // px от фронта до готового объекта (~113 px запаса до игрока)
    buildAnimation: true,       // отключается в тренировке
    // ПЛАН 7 / этап 4: профиль пост-обработки. 'low' — только кэшированная виньетка.
    quality: 'high',
    camYDeadZone: 0.2,          // мёртвая зона вертикальной камеры (±20% видимой высоты)
    camYLerp: 8,                // скорость следования камеры (аналог cameraX)
    miniScale: 0.6, // G7: mini-size портал — множитель хитбокса
    shipThrustUp: 2600, shipThrustDown: 1800, shipMaxV: 650,
    ballImpulse: 400,
    ufoImpulse: 620,          // UFO: фиксированный импульс вверх по тапу
    robotJump: 700,           // robot: базовый прыжок (увеличивается при удержании)
    robotHoldBonus: 420,      // robot: доп. высота за полное удержание
    robotHoldTime: 0.22,      // robot: время до максимальной высоты (с)
    spiderHoldTime: 0.0,      // spider: мгновенный телепорт (без дуги)

    musicUrls: [
        'https://cdn.jsdelivr.net/gh/Arsi3000/Kubil@41f9cc8950e210cc34a5b5ca2dccbdc9e79c4565/%20music.mp3',
        'https://cdn.jsdelivr.net/gh/Arsi3000/Kubil@main/music.mp3',
        'https://cdn.jsdelivr.net/gh/Arsi3000/Kubil@main/%20music.mp3',
        'https://raw.githubusercontent.com/Arsi3000/Kubil/main/music.mp3',
    ],
};
CONFIG.speed = CONFIG.pixelsPerBeat * CONFIG.BPM / 60;

// ПЛАН 8 / A2: темп-зависимые константы физики. Масштабируются так, чтобы
// траектория в битах и высота в блоках не менялись при смене BPM уровня.
// k = bpm / BASE_BPM; jumpImpulse ∝ k, gravity ∝ k² (T∝1/k, h=const).
const BASE_BPM = 128;
// Базовые значения берём до primera setLevelTempo, чтобы множитель не накапливался.
const TEMPO_BASE = {
    jumpImpulse: CONFIG.jumpImpulse, gravity: CONFIG.gravity,
    ballImpulse: CONFIG.ballImpulse, ufoImpulse: CONFIG.ufoImpulse,
    robotJump: CONFIG.robotJump, shipThrustUp: CONFIG.shipThrustUp,
    shipThrustDown: CONFIG.shipThrustDown, shipMaxV: CONFIG.shipMaxV,
};
const TEMPO = {
    bpm: BASE_BPM, k: 1,
    jumpImpulse: CONFIG.jumpImpulse,
    gravity: CONFIG.gravity,
    ballImpulse: CONFIG.ballImpulse,
    ufoImpulse: CONFIG.ufoImpulse,
    robotJump: CONFIG.robotJump,
    shipThrustUp: CONFIG.shipThrustUp,
    shipThrustDown: CONFIG.shipThrustDown,
    shipMaxV: CONFIG.shipMaxV,
};
function applyTempo(bpm) {
    const v = Math.max(60, Math.min(300, Number(bpm) || BASE_BPM));
    const k = v / BASE_BPM;
    TEMPO.bpm = v; TEMPO.k = k;
    TEMPO.jumpImpulse    = TEMPO_BASE.jumpImpulse    * k;
    TEMPO.gravity        = TEMPO_BASE.gravity        * k * k;
    TEMPO.ballImpulse    = TEMPO_BASE.ballImpulse    * k;
    TEMPO.ufoImpulse     = TEMPO_BASE.ufoImpulse     * k;
    TEMPO.robotJump      = TEMPO_BASE.robotJump      * k;
    TEMPO.shipThrustUp   = TEMPO_BASE.shipThrustUp   * k * k;
    TEMPO.shipThrustDown = TEMPO_BASE.shipThrustDown * k * k;
    TEMPO.shipMaxV       = TEMPO_BASE.shipMaxV       * k;
    return TEMPO;
}

const RELICS = [
    { key: 'chip',  name: 'ЧИП',       ico: 'i-chip', color: '#22d3ee' },
    { key: 'key',   name: 'КЛЮЧ',      ico: 'i-key',  color: '#a78bfa' },
    { key: 'core',  name: 'ЯДРО',      ico: 'i-star',  color: '#f472b6' },
    { key: 'cell',  name: 'ЯЧЕЙКА',    ico: 'i-bolt',  color: '#4ade80' },
    { key: 'sign',  name: 'СИГНАТУРА', ico: 'i-flag',  color: '#fbbf24' },
    { key: 'clover', name: 'КЛЕВЕР',    ico: 'i-star',  color: '#34d399' }, // ПЛАН 8 / 8.3: 6 реликвий
];
const BLOCK_LETTERS = { D: 1, J: 2, S: 3, H: 4, F: 5 };
const BLOCK_LETTER_COLORS = { D:'#60a5fa', J:'#a78bfa', S:'#34d399', H:'#fbbf24', F:'#f472b6' };
const DIFFICULTY_SCALE = [
    { key:'easy',      name:'Easy',          stars:1 },
    { key:'normal',    name:'Normal',        stars:2 },
    { key:'hard',      name:'Hard',          stars:3 },
    { key:'harder',    name:'Harder',        stars:4 },
    { key:'insane',    name:'Insane',        stars:5 },
    { key:'easy_demon',name:'Easy Demon',    stars:10 },
    { key:'medium_demon',name:'Medium Demon',stars:10 },
    { key:'hard_demon',name:'Hard Demon',    stars:10 },
    { key:'insane_demon',name:'Insane Demon',stars:10 },
    { key:'extreme_demon',name:'Extreme Demon',stars:10 },
];
function difficultyInfo(key) {
    return DIFFICULTY_SCALE.find(d => d.key === key) || DIFFICULTY_SCALE[0];
}
const RELIC_SCALE = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5 E5 G5 B5 D6
const ARTIFACTS = [
    { id: 1, name: 'AWP',        icon: 'A', color: '#00ff00' },
    { id: 2, name: 'AK-47',      icon: 'K', color: '#ff6600' },
    { id: 3, name: 'Шлем 3 ур.', icon: 'H', color: '#00ffff' },
    { id: 4, name: 'Аптечка',    icon: '+', color: '#ff0000' },
    { id: 5, name: 'Бронежилет', icon: 'B', color: '#0066ff' },
    { id: 6, name: 'Дымовая',    icon: 'D', color: '#aaaaaa' },
    { id: 7, name: 'Сковорода',  icon: 'P', color: '#ffcc00' },
    { id: 8, name: 'Парашют',    icon: '↑', color: '#ff00ff' },
];
function artifactInfo(id) {
    const n = ((Number(id) || 1) - 1) % ARTIFACTS.length;
    return ARTIFACTS[(n + ARTIFACTS.length) % ARTIFACTS.length];
}
function objectArtifact(obj) {
    return artifactInfo(obj && obj.artId ? obj.artId : (((obj && obj.id) || 1) - 1) % ARTIFACTS.length + 1);
}
function relicInfo(r) {
    return RELICS[((Number(r) || 0) % RELICS.length + RELICS.length) % RELICS.length];
}
const buffBar = document.getElementById('buff-bar');
const BUFF_KEYS = RELICS.map(r => r.key);
let buffFlashUntil = {};
function newBuffs() { return { chip: 0, key: 0, core: 0, cell: 0, sign: 0, clover: 0 }; }
function hasBuff(k) { return (player.activeBuffs && player.activeBuffs[k]) > 0; }
function useBuff(k) {
    if (!hasBuff(k)) return false;
    player.activeBuffs[k]--;
    if (buffFlashUntil) buffFlashUntil[k] = (music.ctx ? music.ctx.currentTime : 0) + 0.35;
    updateBuffBar();
    return true;
}
function updateBuffBar() {
    if (!buffBar) return;
    buffBar.innerHTML = '';
    for (const r of RELICS) {
        const n = player.activeBuffs ? (player.activeBuffs[r.key] || 0) : 0;
        if (!n) continue;
        const el = document.createElement('div');
        el.className = 'buff';
        el.title = r.name + ' ×' + n;
        el.style.borderColor = r.color;
        const sv = document.createElementNS('http://www.w3.org/2000/svg','svg');
        sv.setAttribute('class','ic');
        const u = document.createElementNS('http://www.w3.org/2000/svg','use');
        u.setAttribute('href','#' + r.ico); sv.appendChild(u); el.appendChild(sv);
        const b = document.createElement('b');
        b.textContent = String(n);
        el.appendChild(b);
        if (buffFlashUntil && buffFlashUntil[r.key] > (music.ctx ? music.ctx.currentTime : 0)) el.classList.add('flash');
        buffBar.appendChild(el);
    }
}
let relicCombo = 0;
const collectedSecrets = new Set(); // #11: собранные секреты за забег
music.setBPM(CONFIG.BPM);
bpmEl.textContent = CONFIG.BPM;

let rhythmCombo = 0, rhythmScore = 0, lastScoredBeat = -1;
const rhythmComboEl = document.getElementById('rhythm-combo');
const rhythmMultEl = document.getElementById('rhythm-mult');
function rhythmMultiplier() {
    return rhythmCombo >= 12 ? 5 : rhythmCombo >= 8 ? 3 : rhythmCombo >= 4 ? 2 : 1;
}
function updateRhythmHUD() {
    if (rhythmComboEl) rhythmComboEl.textContent = String(rhythmCombo);
    if (rhythmMultEl) {
        rhythmMultEl.textContent = 'x' + rhythmMultiplier();
        rhythmMultEl.style.color = rhythmCombo >= 12 ? '#fbbf24' : rhythmCombo >= 8 ? '#f472b6' : rhythmCombo >= 4 ? '#60a5fa' : '#94a3b8';
    }
}
function resetRhythm() { rhythmCombo = 0; rhythmScore = 0; lastScoredBeat = -1; updateRhythmHUD(); }
function scoreRhythm() {
    if (!isRunning || !music.isPlaying) return;
    const b = music.getBeatFloat();
    const whole = Math.round(b);
    if (whole === lastScoredBeat) return; // debounce: двойной тап в один бит
    lastScoredBeat = whole;
    const err = Math.abs(b - whole);      // доля бита
    if (err <= 0.06) { rhythmCombo++; rhythmScore += 2; flashRhythm('PERFECT', '#fbbf24'); }
    else if (err <= 0.12) { rhythmCombo++; rhythmScore += 1; flashRhythm('GOOD', '#60a5fa'); }
    else { rhythmCombo = 0; flashRhythm('MISS', '#ef4444'); }
    updateRhythmHUD();
}
let rhythmFlashUntil = 0, rhythmFlashText = '', rhythmFlashColor = '';
function flashRhythm(text, color) {
    rhythmFlashText = text; rhythmFlashColor = color;
    rhythmFlashUntil = (music.ctx ? music.ctx.currentTime : 0) + 0.4;
}

const GHOST_STEP = 0.25; // бита
let ghostRecording = [];   // [b, y, mode, dead]
let ghostNextBeat = 0;
let ghostData = null;      // { frames, bpm }
let ghostIndex = 0;
function levelHash() {
    const raw = JSON.stringify({ objects: level.map(o => [o.type, o.beat !== undefined ? o.beat : Math.round((o.x||0)/CONFIG.pixelsPerBeat)]) });
    let h = 0; for (let i = 0; i < raw.length; i++) h = (h * 31 + raw.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
}
function loadGhost() {
    try {
        const raw = localStorage.getItem('gd_ghost_' + levelHash());
        if (raw) {
            const g = JSON.parse(raw);
            if (g && g.v === 1 && Array.isArray(g.frames) && g.frames.length) ghostData = g;
        }
    } catch(e) {}
}
function saveGhost() {
    if (!ghostRecording.length) return;
    const lastBeat = ghostRecording[ghostRecording.length - 4];
    if (ghostData && ghostData.frames && ghostData.frames.length) {
        const savedLast = ghostData.frames[ghostData.frames.length - 1][0];
        if (lastBeat < savedLast) return;
    }
    try {
        const frames = [];
        for (let i = 0; i < ghostRecording.length; i += 4) {
            frames.push([+ghostRecording[i].toFixed(3), +ghostRecording[i+1].toFixed(1), ghostRecording[i+2], ghostRecording[i+3]]);
        }
        const g = { v: 1, bpm: CONFIG.BPM, frames };
        const encoded = JSON.stringify(g);
        if (encoded.length > 200000) return; // >200 КБ — не пишем
        localStorage.setItem('gd_ghost_' + levelHash(), encoded);
        ghostData = g;
    } catch(e) {}
}
function recordGhost(dt) {
    if (!isRunning || !player.alive) return;
    const b = music.getBeatFloat();
    if (b < ghostNextBeat) return;
    ghostNextBeat = Math.floor(b / GHOST_STEP) * GHOST_STEP + GHOST_STEP;
    ghostRecording.push(b, player.y, player.mode === 'cube' ? 0 : player.mode === 'ship' ? 1 : 2, 0);
}
function ghostPoseAt(b) {
    if (!ghostData || !ghostData.frames.length) return null;
    const f = ghostData.frames;
    if (b < f[0][0] || b > f[f.length - 1][0]) return null;
    let lo = 0, hi = f.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f[mid][0] <= b) lo = mid; else hi = mid; }
    const a = f[lo], c = f[hi];
    const t = c[0] > a[0] ? (b - a[0]) / (c[0] - a[0]) : 0;
    return { y: a[1] + (c[1] - a[1]) * t, mode: a[2], dead: a[3] };
}

const DEATH_MARK_MAX = 40;
let deathMarks = [];
function addDeathMark(reason) {
    const beat = music.getBeatFloat();
    if (music.ctx && !isNaN(music.ctx.currentTime)) {
        const last = deathMarks[deathMarks.length - 1];
        if (last && Math.abs(last.beat - beat) < 0.05 && last.reason === reason) {
            last.n = (last.n || 1) + 1;
            return;
        }
        deathMarks.push({ beat, y: player.y, reason, bornAt: music.ctx.currentTime, n: 1 });
    }
    if (deathMarks.length > DEATH_MARK_MAX) deathMarks.shift();
}
function clearDeathMarks() { deathMarks.length = 0; }
function drawDeathMarks(groundY, camX) {
    if (!deathMarks.length) return;
    const now = music.ctx ? music.ctx.currentTime : 0;
    const colors = { spike: '#ef4444', fall: '#60a5fa', block: '#fb923c' };
    ctx.save();
    for (const m of deathMarks) {
        const age = Math.max(0, now - m.bornAt);
        const alpha = 0.35 * Math.max(0, 1 - age / 60) * Math.min(1, 0.8 + (m.n || 1) * 0.1);
        if (alpha <= 0) continue;
        const x = m.beat * CONFIG.pixelsPerBeat - camX;
        if (x < -50 || x > window.innerWidth + 50) continue;
        const y = groundY - m.y - CONFIG.playerSize;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colors[m.reason] || '#ef4444';
        ctx.fillRect(x, y, CONFIG.playerSize, CONFIG.playerSize);
    }
    ctx.restore();
}

function showFinishOverlay() {
    if (!finishOverlay) return;
    if (finishAttemptsEl) finishAttemptsEl.textContent = attempts;
    const stars = Math.max(1, 5 - Math.max(0, attempts - 1));
    if (finishStarsEl) finishStarsEl.textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars);
    finishOverlay.classList.add('show');
    if (finishNextBtn) finishNextBtn.focus();
}
function hideFinishOverlay() {
    if (finishOverlay) finishOverlay.classList.remove('show');
}

// ПЛАН 9: единая точка управления стартовой кнопкой и прогресс-полосой.
// После загрузки новой карты кнопка «Начать» должна быть снова видна —
// иначе игрок видит карту, но не может запустить уровень.
function showStartButton(label) {
    if (!startBtn) return;
    startBtn.disabled = false;
    if (label) startBtn.textContent = label;
    startBtn.style.display = 'inline-flex';
}

// ПЛАН 9: анимированная полоса прохождения уровня под верхними кнопками.
// Пользователь просил «бегущий по дорожке цвет Лазарь» — делаем бегунок
// с лаймово-салатовым градиентом и светящимся кончиком, в тонкой рамке.
const levelProgressTrack = document.getElementById('level-progress-track');
const levelProgressFill = document.getElementById('level-progress-fill');
const levelProgressRunner = document.getElementById('level-progress-runner');
const levelProgressText = document.getElementById('level-progress-text');
let lastLevelProgress = -1;
function setLevelProgress(percent) {
    const p = Math.max(0, Math.min(100, Math.round(percent)));
    if (p === lastLevelProgress) return;
    lastLevelProgress = p;
    if (levelProgressFill) levelProgressFill.style.width = p + '%';
    if (levelProgressRunner) levelProgressRunner.style.left = p + '%';
    if (levelProgressText) levelProgressText.textContent = p + '%';
    if (levelProgressTrack) levelProgressTrack.setAttribute('aria-valuenow', String(p));
}
