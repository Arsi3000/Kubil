'use strict';

// ============================================================
//  Level editor
// ============================================================

// ==== Editor v2: каталог + состояние (шаги 1–5) ====
const GRID_SNAP_BEAT = 0.25;   // снап по битам: четверть бита
const E2_UNIT = 44;            // снап по Y: пиксели на блок
const OBJECT_CATALOG = {
    blocks: { ico: 'i-grid', label: 'Блоки', items: [
        { type: 'block',      ico: 'i-grid', label: 'Блок',    defaults: { height: 1 } },
        { type: 'block',      ico: 't-D', label: 'D',       defaults: { letter: 'D' } },
        { type: 'block',      ico: 't-J', label: 'J',       defaults: { letter: 'J' } },
        { type: 'block',      ico: 't-S', label: 'S',       defaults: { letter: 'S' } },
        { type: 'block',      ico: 't-H', label: 'H',       defaults: { letter: 'H' } },
        { type: 'block',      ico: 't-F', label: 'F',       defaults: { letter: 'F' } },
        { type: 'deco_block', ico: 'i-grid', label: 'Декор',   defaults: { w: 1, h: 1 } },
        { type: 'slope',      ico: 'i-chevron', label: 'Склон↑',  defaults: { dir: 'up', height: 1 } },
        { type: 'slope',      ico: 'i-chevron', label: 'Склон↓',  defaults: { dir: 'down', height: 1 } },
        { type: 'floor',      ico: 'i-grid', label: 'Пол',     defaults: { fromBeat: 0, toBeat: 4, height: 1 } },
        { type: 'ceiling',    ico: 'i-grid', label: 'Потолок', defaults: { fromBeat: 0, toBeat: 4, height: 1 } },
    ]},
    platforms: { ico: 'i-grid', label: 'Полки', items: [
        { type: 'platform',       ico: 'i-grid', label: 'Платформа',  defaults: { w: 1 } },
        { type: 'platform_half',  ico: 'i-grid', label: 'Ступенька',  defaults: { w: 0.5 } },
        { type: 'platform_oneway',ico: 'i-grid', label: 'Односторон.',defaults: { w: 1 } },
        { type: 'prefab_stairs',  ico: 'i-chevron', label: 'Лестница↑', defaults: {} },
        { type: 'prefab_terrace', ico: 'i-grid', label: 'Терраса',  defaults: {} },
        { type: 'prefab_well',    ico: 'i-x', label: 'Колодец',  defaults: {} },
    ]},
    danger: { ico: 'i-warning', label: 'Опасности', items: [
        { type: 'spike',      ico: 'i-warning', label: 'Шип',     defaults: {} },
        { type: 'spike_small',ico: 'i-warning', label: 'Малый',   defaults: {} },
        { type: 'spike_chain',ico: 'i-warning', label: 'На цепи', defaults: {} },
        { type: 'saw',        ico: 'i-warning', label: 'Пила',    defaults: { r: 1, rotSpeed: 2 } },
        // БАГ 3: типы, которые раньше были в палитре пустышками
        { type: 'gear',         ico: 'i-chip',    label: 'Шестерня', defaults: { r: 2, rotSpeed: 1.4 } },
        { type: 'chain_saw',    ico: 'i-warning', label: 'Пила на цепи', defaults: { r: 0.9, swingAmp: 40, swingSpeed: 2 } },
        { type: 'chain_block',  ico: 'i-grid',    label: 'Блок на цепи', defaults: { swingAmp: 40, swingSpeed: 2 } },
        { type: 'enemy',        ico: 'i-target',  label: 'Враг',   defaults: { hp: 1 } },
        { type: 'spike_carpet', ico: 'i-warning', label: 'Шип.ковёр', defaults: { toBeat: 4 } },
        { type: 'arrow_block',  ico: 'i-bolt',    label: 'Остриё', defaults: { dir: 'up' } },
    ]},
    secret: { ico: 'i-star', label: 'Секреты', items: [
        { type: 'secret',     ico: 'i-star', label: 'Секрет', defaults: {} },
        { type: 'blindZone',  ico: 'i-x', label: 'Слеп.зона', defaults: { toBeat: 8, opacity: 0.85 } },
        { type: 'trigger',    ico: 'i-bolt', label: 'Триггер', defaults: { action: 'toggle', target: 0 } },
        { type: 'boss',       ico: 'i-chip', label: 'Босс',   defaults: { bars: 8, hp: 12 } },
        { type: 'weather',    ico: 'i-wave', label: 'Погода', defaults: { kind: 'rain' } },
    ]},
    modes: { ico: 'i-bolt', label: 'Режимы', items: [
        { type: 'portal', ico: 'i-bolt', label: 'Корабль', defaults: { mode: 'ship' } },
        { type: 'portal', ico: 'i-grid', label: 'Куб',     defaults: { mode: 'cube' } },
        { type: 'portal', ico: 'i-target', label: 'Шар',     defaults: { mode: 'ball' } },
        { type: 'portal', ico: 'i-sound', label: 'НЛО',     defaults: { mode: 'ufo' } },
        { type: 'portal', ico: 'i-wave', label: 'Волна',   defaults: { mode: 'wave' } },
        { type: 'portal', ico: 'i-chip', label: 'Робот',   defaults: { mode: 'robot' } },
        { type: 'portal', ico: 'i-grid', label: 'Паук',    defaults: { mode: 'spider' } },
        { type: 'portal', ico: 'i-pulse', label: 'Свинг',   defaults: { mode: 'swing' } },
        { type: 'portal', ico: 'i-chip', label: 'Mini',  defaults: { mode: 'mini' } },
        { type: 'portal', ico: 'i-grid', label: 'Full',  defaults: { mode: 'full' } },
        { type: 'portal', ico: 'i-copy', label: 'Dual',  defaults: { mode: 'dual' } },
    ]},
    speed: { ico: 'i-bolt', label: 'Скорость', items: [
        { type: 'portal', ico: 'i-pulse', label: 'Медл.',  defaults: { speed: 'slow' } },
        { type: 'portal', ico: 'i-target', label: 'Норма',  defaults: { speed: 'normal' } },
        { type: 'portal', ico: 'i-bolt', label: 'Быстр.', defaults: { speed: 'fast' } },
        { type: 'portal', ico: 'i-bolt', label: 'Оч.быстр.', defaults: { speed: 'veryfast' } },
        { type: 'portal', ico: 'i-bolt', label: 'Экстрим', defaults: { speed: 'extreme' } },
    ]},
    boosters: { ico: 'i-target', label: 'Бустеры', items: [
        { type: 'ring', ico: 'i-target', label: 'Телепорт', defaults: { toId: 0 } },
        { type: 'orb', ico: 'i-coin', label: 'Орб ж',   defaults: { color: 'yellow' } },
        { type: 'orb', ico: 'i-coin', label: 'Орб с',   defaults: { color: 'blue' } },
        { type: 'orb', ico: 'i-coin', label: 'Орб к',   defaults: { color: 'red' } },
        { type: 'orb', ico: 'i-star', label: 'Дэш',    defaults: { color: 'dash' } },
        { type: 'orb', ico: 'i-x', label: 'Чёрный', defaults: { color: 'black' } },
        { type: 'orb', ico: 'i-grid', label: 'Паук',   defaults: { color: 'spider' } },
        { type: 'orb', ico: 'i-star', label: 'Орб з',   defaults: { color: 'green' } },
        { type: 'pad', ico: 'i-coin', label: 'Пэд ж',   defaults: { color: 'yellow' } },
        { type: 'pad', ico: 'i-grid', label: 'Пэд с',   defaults: { color: 'blue' } },
        { type: 'pad', ico: 'i-star', label: 'Пэд к',   defaults: { color: 'red' } },
        { type: 'pad', ico: 'i-chip', label: 'Пэд ф',   defaults: { color: 'purple' } },
        { type: 'pad', ico: 'i-star', label: 'Пэд дэш', defaults: { color: 'dash' } },
        { type: 'pad', ico: 'i-grid', label: 'Пэд паук',defaults: { color: 'spider' } },
    ]},
    deco: { ico: 'i-star', label: 'Декор', items: [
        { type: 'coin',      ico: 'i-target', label: 'Артефакт', defaults: { id: 1 } },
        { type: 'relic',     ico: 'i-star', label: 'Реликвия', defaults: { id: null } },
        { type: 'gravity',   ico: 'i-x', label: 'Гравитация', defaults: { dir: -1, toBeat: 4 } },
    ]},
    erase: { ico: 'i-trash', label: 'Стереть', items: [
        { type: 'erase', ico: 'i-trash', label: 'Стереть', defaults: {} },
    ]},
};
const editor2State = {
    open: false,
    tab: 'danger',
    selected: null,     // выбранный OBJECT_CATALOG item (null = pan)
    selectedIdx: -1,    // шаг 8: индекс выделенного объекта (для long-press меню)
    camX: 0,            // мировая X в пикселях у левого края
    zoom: 1,            // 1 / 1.5 / 2
    gridSnap: GRID_SNAP_BEAT, // I3: размер сетки (0.25 / 0.5 / 1)
    snapEnabled: true,  // I3: привязка к сетке
    clipboard: null,    // I3: внутренний буфер copy/paste
    pointers: new Map(), // id -> {x,y} для pinch
    pinch: null,        // {d0, zoom0, camX0, cx0}
    down: null,         // {x,y,t,id,moved} для эвристики тап/драг
    longPress: null,    // шаг 8: {id,x,y,idx} для long-press
    ghost: null,        // {wx,wy} для превью
    lastAutosave: 0,
    showWave: false,    // #14: волна выключена по умолчанию — включается кнопкой в «дополнительно»
};
let testingFromEditor = false; // шаг 6: тест запущен из редактора
let lastBlindZone = null;   // #13: звуковой telegraph слепых зон
// #12: состояние босса — атаки строго по startTime + beat * beatTime
let bossState = null;
function e2Canvas() { return document.getElementById('editor2-canvas'); }
function e2CatItem(type) {
    for (const cat of Object.values(OBJECT_CATALOG)) {
        const it = cat.items.find(x => x.type === type);
        if (it) return it;
    }
    return null;
}

// --- Шаг 1: табы + палитра ---
function renderEditor2Palette() {
    const tabsEl = document.getElementById('editor2-tabs');
    const palEl = document.getElementById('editor2-palette');
    if (!tabsEl || !palEl) return;
    tabsEl.innerHTML = '';
    for (const [key, cat] of Object.entries(OBJECT_CATALOG)) {
        const b = document.createElement('button');
        b.title = cat.label;
        b.innerHTML = `${iconMarkup(cat.ico)}<span class="tab-label">${cat.label}</span>`;
        b.className = (editor2State.tab === key) ? 'active' : '';
        b.addEventListener('click', () => {
            editor2State.tab = key;
            editor2State.selected = null;
            renderEditor2Palette();
            updateEditor2Status();
        });
        tabsEl.appendChild(b);
    }
    palEl.innerHTML = '';
    const cat = OBJECT_CATALOG[editor2State.tab];
    for (const item of cat.items) {
        const el = document.createElement('div');
        el.className = 'palette-item' + (editor2State.selected === item ? ' active' : '');
        el.innerHTML = `<span class="pi-icon">${iconMarkup(item.ico)}</span><span class="pi-label">${item.label}</span>`;
        el.addEventListener('click', () => {
            editor2State.selected = (editor2State.selected === item) ? null : item;
            renderEditor2Palette();
            updateEditor2Status();
        });
        palEl.appendChild(el);
    }
}

function updateEditor2Status() {
    const st = document.getElementById('editor2-status');
    if (!st) return;
    const mode = editor2State.selected ? editor2State.selected.label : 'Панорама';
    const sel = editor2State.selectedIdx >= 0 ? ` · выбран#${editor2State.selectedIdx}` : '';
    const ur = ` · ↶${e2UndoStack.length}/↷${e2RedoStack.length}`;
    const beat = Math.round(editor2State.camX / CONFIG.pixelsPerBeat * 4) / 4;
    const grid = ` · сетка ${editor2State.gridSnap}${editor2State.snapEnabled ? ' · вкл' : ' · выкл'}`; // I3
    st.textContent = `${mode} · b=${beat.toFixed(2)} · ${Math.round(editor2State.zoom * 100)}% · об:${currentLevelData.objects.length}${sel}${ur}${grid} · longpress=меню · autosave 5s`;
}

// --- Шаг 2: вход/выход,.canvas, сетка, zoom/pan/pinch ---
function openEditor2() {
    // ПЛАН 9: детский редактор по умолчанию; старый доступен через тумблер / localStorage.
    if (typeof kidFlag === 'function' && kidFlag('gd_editor_kid')) {
        if (typeof e3Saved === 'undefined' || e3Saved === null) e3Saved = { camX: editor2State.camX, zoom: editor2State.zoom };
        if (typeof openEditor3 === 'function' && openEditor3(editor2State.camX)) return;
    }
    const root = document.getElementById('editor2');
    if (!root) return;
    editor2State.open = true;
    root.classList.add('active');
    if (typeof closeSettings === 'function') closeSettings();
    if (isRunning) { music.stop(); isRunning = false; }
    const startBtnEl = document.getElementById('start-btn');
    if (startBtnEl) startBtnEl.style.display = 'none';
    editor2State.camX = Math.max(0, (currentLevelData.objects.length ? 0 : 0));
    editor2State.zoom = 1;
    editor2State.lastAutosave = music.ctx ? music.ctx.currentTime : 0;
    renderEditor2Palette();
    updateEditor2Status();
}
function closeEditor2(silent) {
    // ПЛАН 9: если активен детский редактор — закрываем его и возвращаем камеру.
    if (typeof e3Open === 'function' && e3Open()) {
        if (typeof closeEditor3 === 'function') closeEditor3(silent);
        if (typeof e3Saved !== 'undefined' && e3Saved) {
            editor2State.camX = e3Saved.camX; editor2State.zoom = e3Saved.zoom;
            e3Saved = null;
        }
        if (silent) return;
    }
    const root = document.getElementById('editor2');
    if (!root) return;
    editor2State.open = false;
    root.classList.remove('active');
    saveEditor2Draft();
    // BUG-020 fix: при запуске теста кнопку не показываем (иначе мигание block→none)
    if (silent) return;
    // Возвращаем управление после выхода из редактора. Раньше показывали только
    // «Начать», и экран застывал без «Продолжить/Заново» (баг из скриншота).
    // Ставим игру на паузу и показываем панель с обеими кнопками.
    const startBtnEl = document.getElementById('start-btn');
    if (startBtnEl) { startBtnEl.disabled = false; startBtnEl.style.display = 'none'; startBtnEl.textContent = 'Начать'; }
    if (typeof pauseActions !== 'undefined' && pauseActions) pauseActions.classList.add('show');
    if (typeof setPauseIcon === 'function') setPauseIcon(true);
    // Если забег был запущен — корректно встаём на паузу, иначе «Продолжить»
    // стартует свежий забег с начала.
    if (typeof isRunning !== 'undefined' && isRunning) {
        if (typeof pauseGame === 'function') pauseGame();
    } else {
        paused = true;
        pausedElapsed = 0;
    }
}
// ==== Шаг 6: Test-режим с возвратом в редактор ====
function startEditor2Test() {
    closeEditor2(true); // BUG-020: без мигания кнопки «Начать»
    saveEditor2Draft();
    testingFromEditor = true;
    const banner = document.getElementById('e2-test-banner');
    if (banner) banner.classList.add('show');
    // Старт с позиции камеры редактора (не с 0)
    const fromBeat = Math.max(0, editor2State.camX / CONFIG.pixelsPerBeat);
    // Сброс сессии как у обычного старта
    respawnAt = 0;
    reachedCheckpoint = -1;
    respawnBeat = 0;
    respawnSnapshot = null;
    clearDeathMarks();
    resuming = false;
    resetPlayer(fromBeat);
    startBtn.style.display = 'none';
    if (pauseActions) pauseActions.classList.remove('show');
    // BUG-005 fix: стартую сразу по жесту (procedure music), mp3 догружаю в фоне.
    (async () => {
        await music.resume();
        startRun(fromBeat);
        music.loadExternalChain(CONFIG.musicUrls).catch(() => {});
    })();
}
function returnToEditor2() {
    // ПЛАН9 этап 4: тест из ДЕТСКОГО редактора — возвращаемся в #editor3 и
    // показываем экран смерти с «Ещё раз» / «Покажи как», а не старый #editor2.
    if (typeof e3FromKidTest !== 'undefined' && e3FromKidTest) {
        e3FromKidTest = false;
        testingFromEditor = false;
        const banner = document.getElementById('e2-test-banner');
        if (banner) banner.classList.remove('show');
        if (isRunning) { music.stop(); isRunning = false; }
        paused = false; respawnAt = 0;
        if (typeof e3ShowDeath === 'function') e3ShowDeath((GD && GD.player) ? GD.player.x / CONFIG.pixelsPerBeat : 0);
        return;
    }
    // ПЛАН9 этап 3: звук смерти в детском редакторе (только если он был открыт).
    if (typeof e3Sfx === 'function' && typeof e3Open === 'function' && e3Open()) e3Sfx('death');
    testingFromEditor = false;
    const banner = document.getElementById('e2-test-banner');
    if (banner) banner.classList.remove('show');
    if (isRunning) { music.stop(); isRunning = false; }
    paused = false;
    respawnAt = 0;
    openEditor2();
}
function e2WorldFromClient(cx, cy) {
    const groundY = window.innerHeight - CONFIG.groundHeight;
    const scale = editor2State.zoom;
    return {
        wx: editor2State.camX + cx / scale,
        wy: (groundY - cy) / scale,
    };
}
function e2ScreenFromWorld(wx, wy) {
    const groundY = window.innerHeight - CONFIG.groundHeight;
    return {
        sx: (wx - editor2State.camX) * editor2State.zoom,
        sy: groundY - wy * editor2State.zoom,
    };
}
function e2Snap(wx, wy) {
    return {
        beat: editor2State.snapEnabled ? Math.max(0, Math.round(wx / CONFIG.pixelsPerBeat / editor2State.gridSnap) * editor2State.gridSnap) : Math.max(0, wx / CONFIG.pixelsPerBeat),
        y: Math.max(0, Math.round(wy / E2_UNIT) * E2_UNIT),
    };
}

// #14: волна, привязанная к тем же битам, что и объекты
function e2DrawWave(g, w, groundY) {
    if (!editor2State.showWave) return;
    const ppb = CONFIG.pixelsPerBeat * editor2State.zoom;
    const beatSec = 60 / CONFIG.BPM;
    const waveH = 46, mid = groundY - 16 - waveH / 2;
    if (!CONFIG.musicPeaks) CONFIG.musicPeaks = music.synthPeaks();
    const peaks = CONFIG.musicPeaks;
    g.save();
    g.fillStyle = 'rgba(4,10,20,.55)';
    g.fillRect(0, mid - waveH / 2, w, waveH);
    // #15: красная рамка невозможных секций по результатам авто-тюнинга
    if (CONFIG.tuningReport && CONFIG.tuningReport.length) {
        for (const sec of CONFIG.tuningReport) {
            if (sec.verdict === 'ok') continue;
            const sx = (sec.section[0] * CONFIG.pixelsPerBeat - editor2State.camX) * editor2State.zoom;
            const ex = (sec.section[1] * CONFIG.pixelsPerBeat - editor2State.camX) * editor2State.zoom;
            g.strokeStyle = sec.verdict === 'impossible' ? 'rgba(239,68,68,.9)' : 'rgba(251,191,36,.9)';
            g.lineWidth = 2; g.strokeRect(sx, mid - waveH / 2, ex - sx, waveH);
        }
    }
    const b0 = Math.floor(editor2State.camX / ppb);
    const b1 = b0 + w / ppb + 1;
    for (let b = Math.ceil(b0 / 4) * 4; b <= b1; b += 4) {
        const sx = (b * CONFIG.pixelsPerBeat - editor2State.camX) * editor2State.zoom;
        g.fillStyle = `rgba(168,85,247,${b % 16 === 0 ? 0.55 : 0.3})`;
        g.fillRect(sx, mid - waveH / 2, 2, waveH);
    }
    g.strokeStyle = 'rgba(34,211,238,.8)'; g.lineWidth = 1;
    g.beginPath();
    for (let px = 0; px < w; px++) {
        const beat = (editor2State.camX + px / editor2State.zoom) / CONFIG.pixelsPerBeat;
        const col = Math.floor(beat * beatSec / 0.02);
        if (col < 0 || col >= peaks.length / 2) continue;
        g.moveTo(px, mid - peaks[col * 2 + 1] * (waveH / 2));
        g.lineTo(px, mid - peaks[col * 2] * (waveH / 2));
    }
    g.stroke();
    g.fillStyle = 'rgba(103,232,249,.75)'; g.font = '10px monospace';
    g.fillText('DAW · ' + CONFIG.BPM + ' BPM', 6, mid - waveH / 2 - 3);
    g.restore();
}

function e2Draw() {
    const cv = e2Canvas();
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const groundY = h - CONFIG.groundHeight;
    // Фон (та же палитра локации)
    const loc = (currentLevelData.locations && currentLevelData.locations[0]) || DEFAULT_LOCATION;
    const grad = g.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, loc.skyTop || DEFAULT_LOCATION.skyTop);
    grad.addColorStop(1, loc.skyBottom || DEFAULT_LOCATION.skyBottom);
    g.fillStyle = grad; g.fillRect(0, 0, w, groundY);
    g.fillStyle = loc.groundColor || DEFAULT_LOCATION.groundColor;
    g.fillRect(0, groundY, w, CONFIG.groundHeight);
    // Неоновая кромка пола
    g.strokeStyle = loc.accent || DEFAULT_LOCATION.accent;
    g.lineWidth = 2;
    g.shadowBlur = glowEnabled ? 12 : 0;
    g.shadowColor = loc.accent || DEFAULT_LOCATION.accent;
    g.beginPath(); g.moveTo(0, groundY); g.lineTo(w, groundY); g.stroke();
    g.shadowBlur = 0;

    // #14: таймлайн-DAW — волна трека под сеткой
    e2DrawWave(g, w, groundY);

    // Сетка по битам (яркие целые / тусклые полу / очень тусклые четверти)
    const ppb = CONFIG.pixelsPerBeat * editor2State.zoom;
    const gs = editor2State.gridSnap; // I3: не конфликтуем с ctx-переменной g
    const b0 = Math.max(0, Math.floor(editor2State.camX / CONFIG.pixelsPerBeat / gs) * gs);
    const b1 = b0 + (w / CONFIG.pixelsPerBeat / editor2State.zoom) + gs * 2;
    for (let b = b0; b <= b1; b += gs) {
        const sx = (b * CONFIG.pixelsPerBeat - editor2State.camX) * editor2State.zoom;
        const whole = Math.abs(b - Math.round(b)) < 1e-6;
        const half = Math.abs(b * 2 - Math.round(b * 2)) < 1e-6;
        g.strokeStyle = whole ? 'rgba(96,165,250,.55)' : half ? 'rgba(96,165,250,.25)' : 'rgba(96,165,250,.12)';
        if (whole) { g.shadowBlur = glowEnabled ? 8 : 0; g.shadowColor = '#60a5fa'; }
        else g.shadowBlur = 0;
        g.lineWidth = whole ? 2 : 1;
        g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, groundY); g.stroke();
        if (whole) {
            g.fillStyle = 'rgba(191,219,254,.8)'; g.font = '11px monospace';
            g.fillText(String(Math.round(b)), sx + 3, 14);
        }
    }
    // Сетка по Y (unit = 44), жирная земля и потолок
    const uy = E2_UNIT * editor2State.zoom;
    for (let row = 0; row * uy <= groundY; row++) {
        const sy = groundY - row * uy;
        g.strokeStyle = row === 0 ? 'rgba(52,211,153,.8)' : 'rgba(148,163,184,.18)';
        g.lineWidth = row === 0 ? 3 : 1;
        g.beginPath(); g.moveTo(0, sy); g.lineTo(w, sy); g.stroke();
    }
    const ceilWorld = getCeilingHeight();
    const ceilScreen = e2ScreenFromWorld(0, ceilWorld).sy;
    if (ceilScreen > 0 && ceilScreen < groundY) {
        g.strokeStyle = 'rgba(248,113,113,.6)'; g.lineWidth = 2;
        g.setLineDash([8, 8]); g.beginPath(); g.moveTo(0, ceilScreen); g.lineTo(w, ceilScreen); g.stroke(); g.setLineDash([]);
    }

    // Объекты уровня (упрощённо, через тот же рендер-код что игра — см. drawEditorObjects)
    drawEditorObjects2(g, w, groundY);

    // Ghost-превью
    if (editor2State.selected && editor2State.ghost) {
        const s = e2Snap(editor2State.ghost.wx, editor2State.ghost.wy);
        const p = e2ScreenFromWorld(s.beat * CONFIG.pixelsPerBeat, s.y);
        const size = E2_UNIT * editor2State.zoom;
        g.save();
        g.globalAlpha = 0.55;
        g.strokeStyle = '#34d399'; g.lineWidth = 2;
        g.setLineDash([5, 4]);
        g.strokeRect(p.sx, p.sy - size, size, size);
        g.fillStyle = 'rgba(52,211,153,.2)'; g.fillRect(p.sx, p.sy - size, size, size);
        g.restore();
    }
    // Метка игрока (жёлтая) — где начнётся тест
    const px = (0 - editor2State.camX) * editor2State.zoom;
    if (px >= 0 && px <= w) {
        g.strokeStyle = 'rgba(250,204,21,.7)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(px, 0); g.lineTo(px, groundY); g.stroke();
    }
}

function drawEditorObjects2(g, w, groundY) {
    const z = editor2State.zoom;
    for (const o of sortedByZ(level)) {
        const p = e2ScreenFromWorld(o.x, o.y + o.h); // верх-левый угол
        const sw = (o.w || 44) * z, sh = (o.h || 44) * z;
        if (p.sx > w + 50 || p.sx + sw < -50) continue;
        const custom = colorHex(o.color);
        g.save();
        if (o.type === 'spike' || o.type === 'spike_small') {
            g.fillStyle = custom || '#ef4444';
            g.shadowBlur = glowEnabled ? 8 : 0; g.shadowColor = custom || '#ef4444';
            g.beginPath();
            if (o.flip) { g.moveTo(p.sx + sw/2, p.sy + sh); g.lineTo(p.sx + sw, p.sy); g.lineTo(p.sx, p.sy); }
            else { g.moveTo(p.sx + sw/2, p.sy); g.lineTo(p.sx + sw, p.sy + sh); g.lineTo(p.sx, p.sy + sh); }
            g.closePath(); g.fill();
            g.shadowBlur = 0;
        } else if (o.type === 'portal') {
            g.fillStyle = custom || '#a855f7'; g.globalAlpha = 0.75;
            g.shadowBlur = glowEnabled ? 12 : 0; g.shadowColor = custom || '#a855f7';
            g.fillRect(p.sx, p.sy, sw, sh); g.shadowBlur = 0;
        } else if (o.type === 'orb') {
            g.fillStyle = custom || '#facc15';
            g.beginPath(); g.arc(p.sx + sw/2, p.sy + sh/2, sw/2, 0, Math.PI*2); g.fill();
        } else if (o.type === 'coin') {
            // D2: артефакт в редакторе — цветная иконка
            const art = objectArtifact(o);
            g.fillStyle = art.color + '44'; g.fillRect(p.sx, p.sy, sw, sh);
            g.font = `${Math.round(sw)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillStyle = '#fff'; g.fillText(art.icon, p.sx + sw/2, p.sy + sh/2);
        } else if (o.type === 'deco_block') {
            g.fillStyle = 'rgba(148,163,184,.45)'; g.fillRect(p.sx, p.sy, sw, sh);
        } else if (o.type === 'floor' || o.type === 'ceiling') {
            // Этап A3: материальная полоса пола/потолка в редакторе.
            g.fillStyle = o.type === 'floor' ? 'rgba(96,165,250,.55)' : 'rgba(244,114,182,.55)';
            g.fillRect(p.sx, p.sy, sw, sh);
            g.strokeStyle = o.type === 'floor' ? '#60a5fa' : '#f472b6';
            g.lineWidth = 1; g.setLineDash([6, 4]);
            g.strokeRect(p.sx, p.sy, sw, sh); g.setLineDash([]);
        } else if (o.type === 'gravity') {
            g.strokeStyle = o.dir === -1 ? '#a855f7' : '#22d3ee'; g.lineWidth = 2;
            g.strokeRect(p.sx, p.sy, sw, Math.min(sh, groundY - p.sy));
        } else if (o.type === 'secret') {
            // #11: невидимый маркер входа — пунктир только в редакторе
            g.strokeStyle = '#fbbf24'; g.lineWidth = 2; g.setLineDash([4, 4]);
            g.shadowBlur = glowEnabled ? 10 : 0; g.shadowColor = '#fbbf24';
            g.strokeRect(p.sx, p.sy - sh, sw, sh); g.setLineDash([]); g.shadowBlur = 0;
        } else if (o.type === 'blindZone') {
            // #13: затемнённый участок на таймлайне
            const bw = Math.max(8, ((o.toBeat || 8) - o.beat) * CONFIG.pixelsPerBeat * z);
            g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(p.sx, 0, bw, groundY);
            g.strokeStyle = '#64748b'; g.lineWidth = 1; g.setLineDash([6, 6]);
            g.strokeRect(p.sx, 0, bw, groundY); g.setLineDash([]);
        } else if (o.type === 'boss') {
            // #12: арена босса — рамка справа
            g.strokeStyle = '#ef4444'; g.lineWidth = 3;
            g.shadowBlur = glowEnabled ? 14 : 0; g.shadowColor = '#ef4444';
            g.strokeRect(p.sx, p.sy - sh, sw, sh); g.shadowBlur = 0;
        } else if (o.type === 'weather') {
            // #19: маркер погодной зоны
            g.strokeStyle = '#38bdf8'; g.lineWidth = 2; g.setLineDash([3, 5]);
            g.strokeRect(p.sx, 0, sw, groundY); g.setLineDash([]);
        } else {
            g.fillStyle = custom ? custom + 'aa' : '#3b82f6'; g.fillRect(p.sx, p.sy, sw, sh);
        }
        g.restore();
    }
}

// --- Жесты: tap/drag/pinch (шаги 2–4) ---
function e2OnDown(e) {
    const cv = e2Canvas();
    if (!cv || !editor2State.open) return;
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    editor2State.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // Эвристика тап/драг — только по расстоянию (без Date.now/performance.now в игровом цикле)
    editor2State.down = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    // Шаг 8: запуск long-press отсчёта по игровому времени AudioContext (без setTimeout)
    if (editor2State.pointers.size === 1 && !editor2State.selected) {
        const { wx, wy } = e2WorldFromClient(e.clientX, e.clientY);
        const idx = findHit(wx, wy, E2_UNIT);
        if (idx >= 0) {
            editor2State.longPress = {
                id: e.pointerId, x: e.clientX, y: e.clientY, idx,
                due: (music.ctx ? music.ctx.currentTime : 0) + 0.5,
            };
        }
    }
    if (editor2State.pointers.size === 2) {
        const pts = [...editor2State.pointers.values()];
        const d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        editor2State.pinch = {
            d0, zoom0: editor2State.zoom, camX0: editor2State.camX,
            cx0: (pts[0].x + pts[1].x) / 2,
        };
        editor2State.down = null;
        editor2State.longPress = null;
    }
}
function e2OnMove(e) {
    if (!editor2State.open) return;
    if (editor2State.pointers.has(e.pointerId)) {
        editor2State.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    // long-press отменяется при движении пальца
    if (editor2State.longPress && editor2State.longPress.id === e.pointerId) {
        if (Math.hypot(e.clientX - editor2State.longPress.x, e.clientY - editor2State.longPress.y) > 12) {
            editor2State.longPress = null;
        }
    }
    // Pinch zoom
    if (editor2State.pointers.size === 2 && editor2State.pinch) {
        const pts = [...editor2State.pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const z = Math.max(0.5, Math.min(3, editor2State.pinch.zoom0 * d / Math.max(1, editor2State.pinch.d0)));
        editor2State.zoom = z;
        // pan follow center
        const cx = (pts[0].x + pts[1].x) / 2;
        editor2State.camX = Math.max(0, editor2State.pinch.camX0 - (cx - editor2State.pinch.cx0) / z);
        editor2State.ghost = null;
        updateEditor2Status();
        return;
    }
    const d = editor2State.down;
    if (!d || d.id !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (dist > 20) d.moved = true;
    // ghost follow when placing
    if (editor2State.selected && editor2State.selected.type !== 'erase') {
        editor2State.ghost = e2WorldFromClient(e.clientX, e.clientY);
    }
    if (d.moved && !editor2State.selected) {
        // pan in pan mode
        editor2State.camX = Math.max(0, editor2State.camX - (e.clientX - d.x) / editor2State.zoom);
        d.x = e.clientX; d.y = e.clientY;
        updateEditor2Status();
    }
}
function e2OnUp(e) {
    if (!editor2State.open) return;
    editor2State.pointers.delete(e.pointerId);
    if (editor2State.pointers.size < 2) editor2State.pinch = null;
    const lp = editor2State.longPress;
    editor2State.longPress = null;
    if (lp && lp.id === e.pointerId && lp.fired) return; // меню уже открыто
    const d = editor2State.down;
    editor2State.down = null;
    if (!d || d.id !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    const isTap = dist < 20;
    if (!isTap) return;

    const { wx, wy } = e2WorldFromClient(e.clientX, e.clientY);
    const sel = editor2State.selected;
    if (!sel) { // pan mode: tap = выделить объект для long-press меню
        const idx = findHit(wx, wy, E2_UNIT);
        editor2State.selectedIdx = idx;
        updateEditor2Status();
        return;
    }
    const snap = e2Snap(wx, wy);
    if (sel.type === 'erase') { e2EraseAt(snap.beat, snap.y); }
    else { e2PlaceAt(sel, snap.beat, snap.y); }
    editor2State.ghost = null;
    updateEditor2Status();
}

// ==== Шаг 8: Long-press → inline контекстное меню (без модальных окон) ====
function checkEditor2LongPress() {
    const lp = editor2State.longPress;
    if (!lp || lp.fired) return;
    if (!editor2State.open) { editor2State.longPress = null; return; }
    const now = music.ctx ? music.ctx.currentTime : 0;
    if (now < lp.due) return;
    // палец не должен был уйти далеко (проверка и в e2OnMove, но здесь страховка)
    const cur = editor2State.pointers.get(lp.id);
    if (cur && Math.hypot(cur.x - lp.x, cur.y - lp.y) > 12) { editor2State.longPress = null; return; }
    lp.fired = true;
    editor2State.down = null;
    editor2State.selectedIdx = lp.idx;
    openE2Context(lp.x, lp.y, lp.idx);
}
function openE2Context(clientX, clientY, idx) {
    const menu = document.getElementById('e2-context');
    const wrap = document.getElementById('editor2-canvas-wrap');
    if (!menu || !wrap) return;
    const r = wrap.getBoundingClientRect();
    const o = currentLevelData.objects[idx];
    const title = document.getElementById('e2-ctx-title');
    if (title) title.textContent = o ? `${e2CatItem(o.type)?.label || o.type} · b=${o.beat}` : 'Объект';
    const x = Math.min(Math.max(4, clientX - r.left), r.width - 140);
    const y = Math.min(Math.max(4, clientY - r.top), r.height - 170);
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    menu.classList.add('show');
}
function closeE2Context() {
    const menu = document.getElementById('e2-context');
    if (menu) menu.classList.remove('show');
}
function e2DuplicateSelected() {
    const idx = editor2State.selectedIdx;
    if (idx < 0 || !currentLevelData.objects[idx]) return;
    const o = JSON.parse(JSON.stringify(currentLevelData.objects[idx]));
    if (o.id) o.id = ++uidCounter;
    o.beat += editor2State.gridSnap;
    e2PushUndo({ action: 'place', obj: JSON.parse(JSON.stringify(o)), index: idx + 1 });
    currentLevelData.objects.splice(idx + 1, 0, o);
    rebuildLevel(currentLevelData);
    closeE2Context();
}
// I3: внутренний буфер copy/paste (без системного clipboard — работает на мобильных)
function e2Copy() {
    const idx = editor2State.selectedIdx;
    if (idx < 0 || !currentLevelData.objects[idx]) return false;
    editor2State.clipboard = JSON.parse(JSON.stringify(currentLevelData.objects[idx]));
    if (typeof showStatus === 'function') showStatus('⧉ Скопировано');
    return true;
}
function e2Paste() {
    const c = editor2State.clipboard;
    if (!c) return false;
    const o = JSON.parse(JSON.stringify(c));
    if (o.id) o.id = ++uidCounter;
    o.beat += editor2State.gridSnap;
    const idx = Math.max(0, editor2State.selectedIdx + 1);
    e2PushUndo({ action: 'place', obj: JSON.parse(JSON.stringify(o)), index: idx });
    currentLevelData.objects.splice(idx, 0, o);
    editor2State.selectedIdx = idx;
    rebuildLevel(currentLevelData);
    e2Draw();
    if (typeof showStatus === 'function') showStatus('Вставлено');
    return true;
}
function e2DeleteSelected() {
    const idx = editor2State.selectedIdx;
    if (idx < 0 || !currentLevelData.objects[idx]) return;
    const o = JSON.parse(JSON.stringify(currentLevelData.objects[idx]));
    e2PushUndo({ action: 'erase', obj: o, index: idx });
    currentLevelData.objects.splice(idx, 1);
    rebuildLevel(currentLevelData);
    editor2State.selectedIdx = -1;
    closeE2Context();
}
function e2PropsSelected() {
    const idx = editor2State.selectedIdx;
    const o = currentLevelData.objects[idx];
    if (!o) { closeE2Context(); return; }
    // Inline-редактор свойств внутри меню — без prompt/alert
    const inline = document.getElementById('e2-ctx-inline');
    const inp = document.getElementById('e2-ctx-beat');
    if (!inline || !inp) return;
    inp.value = o.beat;
    inline.style.display = 'block';
    const artBtn = document.getElementById('e2-ctx-art');
    if (artBtn) {
        artBtn.style.display = o.type === 'coin' ? '' : 'none';
        setButtonContent(artBtn, 'i-target', `Артефакт: ${objectArtifact(o).name}`);
    }
    const gEl = document.getElementById('e2-ctx-group'), lEl = document.getElementById('e2-ctx-layer');
    if (gEl) gEl.value = o.groupId || 0; // I2
    if (lEl) lEl.value = o.layer || 0;
}
function e2ApplyProps() {
    const idx = editor2State.selectedIdx;
    const o = currentLevelData.objects[idx];
    const inp = document.getElementById('e2-ctx-beat');
    if (!o || !inp) return;
    const beat = parseFloat(inp.value);
    if (Number.isFinite(beat)) {
        const prev = JSON.parse(JSON.stringify(o));
        o.beat = editor2State.snapEnabled ? Math.max(0, Math.round(beat / editor2State.gridSnap) * editor2State.gridSnap) : Math.max(0, beat);
        const gEl = document.getElementById('e2-ctx-group'), lEl = document.getElementById('e2-ctx-layer'); // I2
        if (gEl) o.groupId = Math.max(0, parseInt(gEl.value, 10) || 0);
        if (lEl) { o.layer = parseInt(lEl.value, 10) || 0; o.z = o.layer; }
        e2PushUndo({ action: 'change', obj: JSON.parse(JSON.stringify(o)), prevObj: prev, index: idx });
        rebuildLevel(currentLevelData);
    }
    closeE2Context();
}
// D2: циклический выбор артефакта (1..8) прямо в inline-меню
function e2CycleArtifact() {
    const idx = editor2State.selectedIdx;
    const o = currentLevelData.objects[idx];
    if (!o || o.type !== 'coin') return;
    const prev = JSON.parse(JSON.stringify(o));
    const cur = objectArtifact(o);
    o.artId = (cur.id % ARTIFACTS.length) + 1;
    e2PushUndo({ action: 'change', obj: JSON.parse(JSON.stringify(o)), prevObj: prev, index: idx });
    rebuildLevel(currentLevelData);
    const artBtn = document.getElementById('e2-ctx-art');
    if (artBtn) setButtonContent(artBtn, 'i-target', `Артефакт: ${objectArtifact(o).name}`);
}

// --- Редактирование локаций: границы (fromBeat) и цвета ---
function e2LocationList() {
    return (currentLevelData.locations && currentLevelData.locations.length)
        ? currentLevelData.locations : (currentLevelData.locations = LOCATION_PRESETS.map(l => ({ ...l })));
}
function renderE2Locations() {
    const list = document.getElementById('e2-loc-list');
    const panel = document.getElementById('e2-loc-panel');
    if (!list || !panel) return;
    if (panel.style.display === 'none') return;
    list.innerHTML = '';
    e2LocationList().forEach((loc, i) => {
        const row = document.createElement('div');
        row.style.cssText = 'border-top:1px solid #334155;padding:5px 0';
        row.innerHTML =
            `<div><input data-i="${i}" data-k="name" value="${loc.name || ''}" style="width:100px;background:#0b1424;color:#e6eef7;border:1px solid #334155;border-radius:3px">` +
            ` <label>от бита <input data-i="${i}" data-k="fromBeat" type="number" min="0" step="1" value="${loc.fromBeat || 0}" style="width:56px;background:#0b1424;color:#e6eef7;border:1px solid #334155;border-radius:3px"></label></div>` +
            ['skyTop', 'skyBottom', 'groundColor', 'accent'].map(k =>
                `<label style="display:inline-block;margin:3px 6px 0 0">${k} <input data-i="${i}" data-k="${k}" type="color" value="${loc[k] || '#ffffff'}" style="width:34px;height:22px;vertical-align:middle;border:none;background:none"></label>`
            ).join('');
        list.appendChild(row);
    });
}
function toggleE2Locations() {
    const panel = document.getElementById('e2-loc-panel');
    if (!panel) return;
    const open = panel.style.display === 'none';
    panel.style.display = open ? 'block' : 'none';
    if (open) renderE2Locations();
}
function onE2LocationChange(e) {
    const el = e.target;
    const i = Number(el.dataset.i), k = el.dataset.k;
    if (!el.dataset || !Number.isFinite(i)) return;
    const loc = e2LocationList()[i];
    if (!loc) return;
    let v = el.value;
    if (k === 'fromBeat') v = Math.max(0, Number(v) || 0);
    loc[k] = v;
    saveLevel(currentLevelData);
}
function e2AddLocation() {
    const locs = e2LocationList();
    const last = locs[locs.length - 1] || { fromBeat: 0 };
    locs.push({
        name: 'НОВАЯ', fromBeat: (Number(last.fromBeat) || 0) + 12,
        skyTop: '#101828', skyBottom: '#1e293b', groundColor: '#334155', accent: '#38bdf8'
    });
    saveLevel(currentLevelData);
    renderE2Locations();
}

// --- #16: редактор звуков (musicConfig в уровне) ---
function e2MusicConfig() {
    if (!currentLevelData.musicConfig) currentLevelData.musicConfig = music.currentMusicConfig();
    return currentLevelData.musicConfig;
}
function renderE2Sound() {
    const body = document.getElementById('e2-sound-body');
    const panel = document.getElementById('e2-sound-panel');
    if (!body || !panel || panel.style.display === 'none') return;
    const cfg = e2MusicConfig();
    body.innerHTML = `<label>BPM <input data-bpm value="${cfg.bpm || 128}" type="number" min="60" max="300" style="width:62px;background:#0b1424;color:#e6eef7;border:1px solid #334155"></label>` +
        `<label style="margin-left:6px">Master <input data-master type="range" min="0" max="1" step="0.01" value="${cfg.master}" style="width:90px"></label>` +
        Object.keys(music.layerBase).map(k =>
            `<div style="margin-top:4px"><label style="width:52px;display:inline-block">${k}</label>` +
            `<input data-layer="${k}" type="range" min="0" max="1" step="0.01" value="${(cfg.layers && cfg.layers[k] !== undefined) ? cfg.layers[k] : 1}" style="width:110px">` +
            ` <span data-val="${k}">${Math.round(((cfg.layers && cfg.layers[k] !== undefined) ? cfg.layers[k] : 1) * 100)}</span></div>`
        ).join('');
}
function toggleE2Sound() {
    const panel = document.getElementById('e2-sound-panel');
    if (!panel) return;
    const open = panel.style.display === 'none';
    panel.style.display = open ? 'block' : 'none';
    // BUG-017 fix: открытие панели не должно менять громкость — конфиг применяется только по вводу
    if (open) { renderE2Sound(); renderVoiceNotes(); }
}
function onE2SoundInput(e) {
    const el = e.target, cfg = e2MusicConfig();
    if (el.dataset.bpm !== undefined) {
        const v = Math.max(60, Math.min(300, Number(el.value) || 128));
        cfg.bpm = v; CONFIG.BPM = v; CONFIG.speed = CONFIG.pixelsPerBeat * v / 60; music.setBPM(v);
    } else if (el.dataset.master !== undefined) {
        cfg.master = Number(el.value); music.setVolume(cfg.master);
    } else if (el.dataset.layer) {
        const k = el.dataset.layer, v = Number(el.value);
        if (!cfg.layers) cfg.layers = {};
        cfg.layers[k] = v; music.setLayerGain(k, v);
        const lab = document.querySelector(`[data-val="${k}"]`);
        if (lab) lab.textContent = Math.round(v * 100);
    }
    saveLevel(currentLevelData);
}
function e2PreviewSound() {
    if (!music.ctx) { music.init(); }
    music.resume().then(() => { music.resetLayers(); music.start(0, music.ctx.currentTime + 0.05); })
        .catch(() => {});
}
// --- #18: голосовые комменты к таймкоду ---
let voiceNotes = [];           // { beat, blob, url, duration, text, played }
let voiceRecorder = null, voiceChunks = [], voiceAudio = null;
function renderVoiceNotes() {
    const el = document.getElementById('e2-voice-list');
    if (!el) return;
    el.innerHTML = voiceNotes.length ? voiceNotes.map((n, i) =>
        `<div style="margin:3px 0">♩${n.beat} · ${n.duration.toFixed(1)}с · ${n.text || 'голос'}` +
        ` <button data-vplay="${i}" style="color:#34d399">▶</button>` +
        ` <button data-vdel="${i}" style="color:#f87171">✕</button></div>`).join('')
        : '<div style="color:#64748b">нет комментариев</div>';
}
function startVoiceRecord() {
    if (!navigator.mediaDevices || !window.MediaRecorder) {
        const st = document.getElementById('editor2-status');
        if (st) st.textContent = 'Запись недоступна в этом браузере — доступен текстовый коммент';
        return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
        voiceChunks = [];
        voiceRecorder = new MediaRecorder(stream);
        voiceRecorder.ondataavailable = e => { if (e.data.size) voiceChunks.push(e.data); };
        voiceRecorder.onstop = () => {
            const blob = new Blob(voiceChunks, { type: 'audio/webm' });
            voiceNotes.push({
                beat: Math.max(0, Math.round(music.getBeatFloat() * 4) / 4),
                blob, url: URL.createObjectURL(blob),
                duration: Math.min(15, voiceChunks.reduce((s, c) => s + c.size, 0) / 8000 || 3),
                text: 'голосовой коммент', played: false
            });
            stream.getTracks().forEach(t => t.stop());
            renderVoiceNotes();
        };
        voiceRecorder.start();
        const btn = document.getElementById('e2-voice-rec');
        if (btn) btn.textContent = '■ Стоп (макс 15с)';
        // ограничение 15 с — по AudioContext, без setTimeout в игровом цикле
        const stopAt = music.ctx ? music.ctx.currentTime + 15 : 0;
        const guard = () => {
            if (voiceRecorder && voiceRecorder.state === 'recording' && stopAt && music.ctx.currentTime >= stopAt) voiceRecorder.stop();
            else if (voiceRecorder && voiceRecorder.state === 'recording') requestAnimationFrame(guard);
        };
        requestAnimationFrame(guard);
    }).catch(() => {
        const st = document.getElementById('editor2-status');
        if (st) st.textContent = 'Доступ к микрофону не выдан';
    });
}
function stopVoiceRecord() {
    if (voiceRecorder && voiceRecorder.state === 'recording') voiceRecorder.stop();
    const btn = document.getElementById('e2-voice-rec');
    if (btn) btn.textContent = '● Записать на бите';
}
// BUG-021 fix: отмена записи — остановить и выбросить данные, Nothing не сохраняется
function cancelVoiceRecord() {
    if (voiceRecorder) {
        voiceRecorder.onstop = null; // не сохраняем коммент
        if (voiceRecorder.state === 'recording') voiceRecorder.stop();
        voiceRecorder = null;
    }
    voiceChunks = [];
    const btn = document.getElementById('e2-voice-rec');
    if (btn) btn.textContent = '● Записать на бите';
    const st = document.getElementById('editor2-status');
    if (st) st.textContent = 'Запись отменена';
}
function playVoiceNote(n) {
    if (!n.url) return;
    if (voiceAudio) { voiceAudio.pause(); voiceAudio = null; }
    voiceAudio = new Audio(n.url);
    voiceAudio.volume = 0.6;
    // ducking музыки на время комментария
    if (music.master) music.master.gain.setTargetAtTime(0.8 * 0.7, music.ctx.currentTime, 0.05);
    voiceAudio.onended = () => {
        if (music.master) music.master.gain.setTargetAtTime(0.8, music.ctx.currentTime, 0.1);
        voiceAudio = null;
    };
    voiceAudio.play().catch(() => {});
}
function updateVoiceNotes(beat) {
    if (!voiceNotes.length) return;
    const sub = document.getElementById('voice-subtitle');
    for (const n of voiceNotes) {
        if (!n.played && beat >= n.beat) {
            n.played = true;
            playVoiceNote(n);
            if (sub) { sub.textContent = n.text || ''; sub.classList.add('show'); }
            const hideAt = music.ctx ? music.ctx.currentTime + Math.min(6, n.duration) : 0;
            const clear = () => {
                if (hideAt && music.ctx.currentTime >= hideAt) { sub.classList.remove('show'); }
                else if (sub.classList.contains('show')) requestAnimationFrame(clear);
            };
            requestAnimationFrame(clear);
        }
    }
}

// ==== Шаг 7: новая Undo/Redo-структура (snapshots {action,obj,prevObj,index}, лимит 50) ====
// Работает только с editor2; старый редактор сохраняет свои undo()/redo().
const e2UndoStack = [];
const e2RedoStack = [];
const E2_UNDO_LIMIT = 50;
function e2PushUndo(snap) {
    e2UndoStack.push(snap);
    if (e2UndoStack.length > E2_UNDO_LIMIT) e2UndoStack.shift();
    e2RedoStack.length = 0;
    updateEditor2Status();
}
function e2ApplySnap(snap, forward) {
    const objs = currentLevelData.objects;
    // forward=true — повторить действие, false — откатить
    const act = snap.action;
    if (act === 'place') {
        if (forward) {
            // BUG-009 fix: вставляем по индексу, без поиска по JSON (дубликаты ломали undo)
            objs.splice(Math.min(snap.index, objs.length), 0, JSON.parse(JSON.stringify(snap.obj)));
        } else {
            if (snap.index >= 0 && snap.index < objs.length) objs.splice(snap.index, 1);
        }
    } else if (act === 'place-many') {
        if (forward) objs.splice(Math.min(snap.index, objs.length), 0, ...JSON.parse(JSON.stringify(snap.objs)));
        else objs.splice(Math.min(snap.index, objs.length), snap.objs.length);
    } else if (act === 'erase') {
        if (forward) {
            if (snap.index >= 0 && snap.index < objs.length) objs.splice(snap.index, 1);
        } else {
            objs.splice(Math.min(snap.index, objs.length), 0, JSON.parse(JSON.stringify(snap.obj)));
        }
    } else if (act === 'change') {
        objs[snap.index] = JSON.parse(JSON.stringify(forward ? snap.obj : snap.prevObj));
    } else if (act === 'generate') {
        // Полная замена уровня: obj = до, generated = после
        const saved = JSON.parse(JSON.stringify(forward ? snap.generated : snap.obj));
        currentLevelData = saved;
        ({ objects: level, length: levelLength } = buildLevel(saved));
        buildCheckpoints();
        updateEditor2Status();
        return;
    }
    rebuildLevel(currentLevelData);
    updateEditor2Status();
}
function e2Undo() {
    if (!e2UndoStack.length) return;
    const snap = e2UndoStack.pop();
    e2RedoStack.push(snap);
    e2ApplySnap(snap, false);
}
function e2Redo() {
    if (!e2RedoStack.length) return;
    const snap = e2RedoStack.pop();
    e2UndoStack.push(snap);
    e2ApplySnap(snap, true);
}

// --- Шаг 3: place-режим ---
function e2PlaceAt(item, beat, y) {
    if (item.type.startsWith('prefab_')) {
        const baseV = Math.max(1, Math.round(y / E2_UNIT));
        const count = item.type === 'prefab_well' ? 4 : 5;
        const made = [];
        for (let i = 0; i < count; i++) {
            const v = item.type === 'prefab_stairs' ? baseV + i * 2
                    : item.type === 'prefab_terrace' ? baseV + Math.floor(i / 2) * 2
                    : baseV + (count - i) * 2;
            made.push({ type:'platform', beat:beat+i, v, w:item.type==='prefab_terrace'?2:1 });
        }
        e2PushUndo({ action: 'place-many', objs: JSON.parse(JSON.stringify(made)), index: currentLevelData.objects.length });
        currentLevelData.objects.push(...made);
        rebuildLevel(currentLevelData);
        return;
    }
    const o = Object.assign({ type: item.type, beat, y }, JSON.parse(JSON.stringify(item.defaults)));
    if (item.type === 'gravity') o.toBeat = beat + (item.defaults.toBeat || 4);
    // БАГ 3: toBeat у зон отсчитывается от бита установки, иначе ковёр уедет в начало уровня.
    if (item.type === 'spike_carpet') o.toBeat = beat + (item.defaults.toBeat || 4);
    if (item.type === 'coin' || item.type === 'relic' || item.type === 'ring') o.id = ++uidCounter;
    if (item.type === 'coin') o.artId = item.defaults.artId || 1;
    e2PushUndo({ action: 'place', obj: JSON.parse(JSON.stringify(o)), index: currentLevelData.objects.length });
    currentLevelData.objects.push(o);
    rebuildLevel(currentLevelData);
}

// --- Шаг 4: erase-режим ---
function e2EraseAt(beat, y) {
    const wx = beat * CONFIG.pixelsPerBeat;
    const idx = findHit(wx, y, E2_UNIT);
    if (idx < 0) return;
    const removed = currentLevelData.objects.splice(idx, 1)[0];
    e2PushUndo({ action: 'erase', obj: JSON.parse(JSON.stringify(removed)), index: idx });
    rebuildLevel(currentLevelData);
}

// --- Шаг 5: Save/Load + автосохранение (без таймеров — по AudioContext) ---
function saveEditor2Draft() {
    try { localStorage.setItem('gd_editor_draft', JSON.stringify(currentLevelData)); }
    catch (e) { console.warn('[Editor2] автосохранение не удалось:', e); }
}
function maybeAutosave() {
    if (!editor2State.open) return;
    const now = music.ctx ? music.ctx.currentTime : 0;
    if (now - editor2State.lastAutosave >= 5) {
        saveEditor2Draft();
        editor2State.lastAutosave = now;
    }
}

// --- Подключение слушателей и кнопок тулбара ---
(function bindEditor2() {
    const cv = e2Canvas();
    if (!cv) return;
    cv.addEventListener('pointerdown', e => { e.preventDefault(); e2OnDown(e); });
    cv.addEventListener('pointermove', e => { e.preventDefault(); e2OnMove(e); });
    cv.addEventListener('pointerup',   e => { e.preventDefault(); e2OnUp(e); });
    cv.addEventListener('pointercancel', e => { e.preventDefault(); e2OnUp(e); });
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    bind('e2-pan', () => { editor2State.selected = null; renderEditor2Palette(); updateEditor2Status(); });
    bind('e2-undo', e2Undo);
    bind('e2-redo', e2Redo);
    bind('e2-gen', generateIntoEditor);
    bind('e2-snap', () => { editor2State.snapEnabled = !editor2State.snapEnabled; updateEditor2Status(); });
    bind('e2-grid', () => {
        const steps = [0.25, 0.5, 1];
        editor2State.gridSnap = steps[(steps.indexOf(editor2State.gridSnap) + 1) % steps.length];
        updateEditor2Status(); e2Draw();
    });
    bind('e2-copy', e2Copy);
    bind('e2-paste', e2Paste);
    bind('e2-loc', toggleE2Locations);
    bind('e2-sound', toggleE2Sound);
    bind('e2-wave', () => {
        editor2State.showWave = !editor2State.showWave;
        const wb = document.getElementById('e2-wave');
        if (wb) wb.classList.toggle('active', editor2State.showWave);
        e2Draw();
    });
    // «Дополнительно» — показать/скрыть второстепенные инструменты
    bind('e2-more', () => {
        const extra = document.getElementById('e2-extra');
        const mb = document.getElementById('e2-more');
        if (!extra) return;
        const showing = extra.classList.toggle('hidden') === false;
        if (mb) mb.classList.toggle('active', showing);
    });
    bind('e2-tune', () => {
        const r = analyzeDifficulty();
        const bad = r.filter(s => s.verdict !== 'ok').length;
        const st = document.getElementById('editor2-status');
        if (st) st.textContent = `Авто-тюнинг: ${bad} проблемных секций из ${r.length} · ${r.filter(s => s.verdict === 'impossible').length} невозможных`;
        if (r.length && bad) {
            const first = r.find(s => s.suggestedBeat != null);
            if (first) editor2State.camX = Math.max(0, first.suggestedBeat * CONFIG.pixelsPerBeat - 100);
        }
        e2Draw();
    });
    bind('e2-sound-preview', e2PreviewSound);
    bind('e2-sound-close', toggleE2Sound);
    bind('e2-loc-add', e2AddLocation);
    bind('e2-loc-close', toggleE2Locations);
    const locList = document.getElementById('e2-loc-list');
    if (locList) locList.addEventListener('change', onE2LocationChange);
    const soundBody = document.getElementById('e2-sound-body');
    if (soundBody) { soundBody.addEventListener('input', onE2SoundInput); soundBody.addEventListener('change', onE2SoundInput); }
    const voiceRec = document.getElementById('e2-voice-rec');
    if (voiceRec) voiceRec.addEventListener('click', () => {
        if (voiceRecorder && voiceRecorder.state === 'recording') stopVoiceRecord();
        else startVoiceRecord();
    });
    const voiceCancel = document.getElementById('e2-voice-cancel'); // BUG-021
    if (voiceCancel) voiceCancel.addEventListener('click', cancelVoiceRecord);
    const voiceList = document.getElementById('e2-voice-list');
    if (voiceList) voiceList.addEventListener('click', e => {
        const play = e.target.closest('[data-vplay]');
        const del = e.target.closest('[data-vdel]');
        if (play) playVoiceNote(voiceNotes[+play.dataset.vplay]);
        if (del) { const n = voiceNotes[+del.dataset.vdel]; if (n.url) URL.revokeObjectURL(n.url); voiceNotes.splice(+del.dataset.vdel, 1); renderVoiceNotes(); }
    });
    bind('e2-save', () => { saveLevel(); const st = document.getElementById('editor2-status'); if (st) st.textContent = 'Уровень сохранён'; });
    bind('e2-test', startEditor2Test);
    bind('e2-exit', closeEditor2);
    // Шаг 8: меню по long-press
    bind('e2-ctx-dup', e2DuplicateSelected);
    bind('e2-ctx-del', e2DeleteSelected);
    bind('e2-ctx-props', e2PropsSelected);
    bind('e2-ctx-apply', e2ApplyProps);
    bind('e2-ctx-art', e2CycleArtifact);
    bind('e2-ctx-close', closeE2Context);
    // Закрытие меню по клину вне его (canvas handle'ит тап)
    cv.addEventListener('pointerdown', () => { closeE2Context(); document.getElementById('e2-ctx-inline')?.style.setProperty('display','none'); });
})();

// Кнопка входа в редактор v2 (в меню настроек)
(function bindEditor2Entry() {
    // Кнопка «Редактор» в #settings открывает v2 вместо старой модалки
    const b = document.getElementById('editor-btn');
    if (!b) return;
    b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); openEditor2(); }, true);
})();
let selectedTool = 'select';
let selectedObject = null;      // совместимость: первый выделенный
let selectedObjects = [];       // G3: мультивыбор
let isDragging = false;
let dragStart = null;
let editorCamX = 0;

// ---- G3: Undo/Redo ----
const undoStack = [];
const redoStack = [];
const UNDO_LIMIT = 60;
function snapshotObjects() { return JSON.stringify(currentLevelData.objects); }
function pushUndo() {
    undoStack.push(snapshotObjects());
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();
    redoStack.length = 0;
    updateUndoButtons();
}
function updateUndoButtons() {
    if (undoBtn) undoBtn.disabled = undoStack.length === 0;
    if (redoBtn) redoBtn.disabled = redoStack.length === 0;
}
function applySnapshot(str) {
    currentLevelData.objects = JSON.parse(str);
    // uid-счётчик не должен откатываться — новые объекты получают свежие uid
    rebuildLevel(currentLevelData);
    selectedObjects = [];
    selectedObject = null;
    updateObjectList();
    updateUndoButtons();
}
function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshotObjects());
    applySnapshot(undoStack.pop());
}
function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshotObjects());
    applySnapshot(redoStack.pop());
}

// ---- G3: Z-слои и Цвета ----
const Z_DEFAULT = 5;
function objZ(o) { return Number.isFinite(o.z) ? o.z : Z_DEFAULT; }
function colorHex(c) {
    return ({ p1: '#0ff', p2: '#f0f', red: '#ef4444', blue: '#60a5fa', green: '#34d399' })[c] || null;
}
function sortedByZ(arr) { return arr.slice().sort((a, b) => objZ(a) - objZ(b)); }
let _zCacheSrc = null, _zCache = null, _zCacheLen = -1;
function sortedByZCached(arr) {
    if (_zCacheSrc !== arr || _zCacheLen !== arr.length) {
        _zCacheSrc = arr; _zCacheLen = arr.length; _zCache = sortedByZ(arr);
    }
    return _zCache;
}

// ---- G3: rotation-aware hit-test (учитывает поворот объекта) ----
function hitTest(o, wx, wy, gridSize) {
    const cx = o.beat * CONFIG.pixelsPerBeat + 22;             // центр по X (unit = 44)
    const cy = (o.y || 0) + 22;                                // центр по Y в мировых координатах (от земли вверх)
    let dx = wx - cx, dy = wy - cy;
    const rot = o.rotation || 0;
    if (rot) {
        const cos = Math.cos(-rot), sin = Math.sin(-rot);
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        dx = rx; dy = ry;
    }
    const hw = (o.w || 44) / 2 + gridSize * 0.35;
    const hh = (o.h || 44) / 2 + gridSize * 0.35;
    return Math.abs(dx) <= hw && Math.abs(dy) <= hh;
}
function findHit(wx, wy, gridSize) {
    // Проверяем сверху вниз по Z — верхний слой получает клик (gdext/editor PR #60)
    const arr = sortedByZ(currentLevelData.objects);
    for (let i = arr.length - 1; i >= 0; i--) {
        if (hitTest(arr[i], wx, wy, gridSize)) return currentLevelData.objects.indexOf(arr[i]);
    }
    return -1;
}

function updateObjectList() {
    const list = document.getElementById('object-list');
    list.innerHTML = '';
    sortedByZ(currentLevelData.objects).forEach((obj) => {
        const index = currentLevelData.objects.indexOf(obj);
        const item = document.createElement('div');
        item.className = 'object-item' + (selectedObjects.includes(obj) ? ' selected' : '');
        const extra = obj.mode ? ' → ' + obj.mode : obj.color ? ' (' + obj.color + ')' : obj.height ? ' h' + obj.height : obj.y ? ' y' + obj.y : '';
        const ztag = ' z' + objZ(obj);
        item.innerHTML = `<span>#${index} ${obj.type} (бит ${obj.beat})${extra}${ztag}</span><button data-index="${index}">Удалить</button>`;
        list.appendChild(item);
    });
    list.querySelectorAll('button').forEach(b => b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        removeObject(parseInt(b.dataset.index, 10));
    }));
    list.querySelectorAll('.object-item').forEach((el) => {
        el.addEventListener('click', (ev) => {
            if (ev.target.tagName === 'BUTTON') return;
            const idx = parseInt(el.querySelector('span').textContent.match(/^#(\d+)/)[1], 10);
            const obj = currentLevelData.objects[idx];
            if (ev.ctrlKey || ev.metaKey) {
                if (selectedObjects.includes(obj)) selectedObjects = selectedObjects.filter(o => o !== obj);
                else selectedObjects.push(obj);
            } else selectedObjects = [obj];
            selectedObject = selectedObjects[0] || null;
            syncInspector();
            updateObjectList();
        });
    });
}
function syncInspector() {
    if (!selectedObject) return;
    if (colorSel) colorSel.value = selectedObject.color || '';
    if (zInput) zInput.value = String(objZ(selectedObject));
}
function removeObject(index) {
    pushUndo();
    const removed = currentLevelData.objects[index];
    currentLevelData.objects.splice(index, 1);
    selectedObjects = selectedObjects.filter(o => o !== removed);
    selectedObject = selectedObjects[0] || null;
    rebuildLevel(currentLevelData);
    updateObjectList();
}
function removeSelected() {
    if (!selectedObjects.length) return;
    pushUndo();
    currentLevelData.objects = currentLevelData.objects.filter(o => !selectedObjects.includes(o));
    selectedObjects = []; selectedObject = null;
    rebuildLevel(currentLevelData);
    updateObjectList();
}
function duplicateSelected() {
    if (!selectedObjects.length) return;
    pushUndo();
    const copies = selectedObjects.map(o => {
        const c = JSON.parse(JSON.stringify(o));
        c.beat = c.beat + 1;
        if (c.type === 'coin') c.id = ++uidCounter;
        return c;
    });
    currentLevelData.objects.push(...copies);
    selectedObjects = copies.slice();
    selectedObject = copies[0] || null;
    rebuildLevel(currentLevelData);
    updateObjectList();
}
function makeObject(type, beat, y) {
    const o = { type, beat };
    if (y > 0) o.y = y;
    if (type === 'block') o.height = 1;
    if (type === 'portal') o.mode = portalModeSel.value;
    if (type === 'orb') o.color = orbColorSel.value;
    if (type === 'pad' && padColorSel) o.color = padColorSel.value; // ПЛАН 8 / B
    if (type === 'coin' || type === 'relic') o.id = ++uidCounter;
    if (colorSel && colorSel.value) o.color = colorSel.value;
    if (zInput) o.z = Number(zInput.value) || Z_DEFAULT;
    return o;
}
function worldFromEvent(e) {
    const groundY = window.innerHeight - CONFIG.groundHeight;
    return {
        wx: e.clientX + editorCamX,
        wy: groundY - e.clientY,
    };
}
function onEditorPointerDown(e) {
    if (!editor.classList.contains('active')) return;
    const { wx, wy } = worldFromEvent(e);
    const gridSize = 44;
    const y = Math.max(0, Math.round(wy / gridSize) * gridSize);
    const beat = Math.max(0, Math.round(wx / CONFIG.pixelsPerBeat));
    const hit = findHit(wx, wy, gridSize);
    if (selectedTool === 'remove') {
        if (hit >= 0) removeObject(hit);
        return;
    } else if (selectedTool === 'move') {
        if (hit >= 0) {
            if (e.ctrlKey || e.metaKey) {
                if (!selectedObjects.includes(currentLevelData.objects[hit])) selectedObjects.push(currentLevelData.objects[hit]);
            } else if (!selectedObjects.includes(currentLevelData.objects[hit])) {
                selectedObjects = [currentLevelData.objects[hit]];
            }
            selectedObject = selectedObjects[0] || null;
            pushUndo();
            isDragging = true;
            dragStart = { wx, wy, snapshot: selectedObjects.map(o => ({ o, beat: o.beat, y: o.y || 0 })) };
            syncInspector();
            updateObjectList();
        }
        return;
    } else if (selectedTool === 'select') {
        if (hit >= 0) {
            const obj = currentLevelData.objects[hit];
            if (e.ctrlKey || e.metaKey) {
                if (selectedObjects.includes(obj)) selectedObjects = selectedObjects.filter(o => o !== obj);
                else selectedObjects.push(obj);
            } else selectedObjects = [obj];
        } else if (!(e.ctrlKey || e.metaKey)) selectedObjects = [];
        selectedObject = selectedObjects[0] || null;
        syncInspector();
        updateObjectList();
        return;
    } else {
        pushUndo();
        currentLevelData.objects.push(makeObject(selectedTool, beat, y));
        rebuildLevel(currentLevelData);
        updateObjectList();
        return;
    }
}
function onEditorPointerMove(e) {
    if (!editor.classList.contains('active') || !isDragging || !dragStart) return;
    const { wx, wy } = worldFromEvent(e);
    const dBeat = Math.round((wx - dragStart.wx) / CONFIG.pixelsPerBeat);
    const dY = Math.round((wy - dragStart.wy) / 44) * 44;
    for (const s of dragStart.snapshot) {
        s.o.beat = Math.max(0, s.beat + dBeat);
        s.o.y = Math.max(0, s.y + dY);
    }
    rebuildLevel(currentLevelData);
    updateObjectList();
}
function onEditorPointerUp() { isDragging = false; dragStart = null; }
function drawEditorOverlay(groundY) {
    if (!editor.classList.contains('active')) return;
    const ppb = CONFIG.pixelsPerBeat;
    const firstBeat = Math.max(0, Math.floor(editorCamX / ppb));
    const lastBeat = Math.ceil((editorCamX + window.innerWidth) / ppb);
    ctx.strokeStyle = 'rgba(52,211,153,.45)';
    ctx.lineWidth = 2;
    for (let b = firstBeat; b <= lastBeat; b++) {
        const sx = b * ppb - editorCamX;
        ctx.beginPath(); ctx.moveTo(sx, groundY); ctx.lineTo(sx, groundY - Math.min(300, window.innerHeight * 0.5)); ctx.stroke();
    }
    for (const o of selectedObjects) {
        const sx = o.beat * ppb - editorCamX;
        const sy = groundY - (o.y || 0) - 44;
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 3;
        ctx.strokeRect(sx - 4, sy - 4, 52, 52);
    }
}

// Старый обработчик '#editor-btn' удалён: кнопка перенесена в HUD (#hud-editor-btn → openEditor2).
document.getElementById('close-editor').addEventListener('click', () => editor.classList.remove('active'));
document.getElementById('clear-level').addEventListener('click', () => {
    if (confirm('Очистить весь уровень?')) {
        pushUndo();
        currentLevelData = {
            bpm: currentLevelData.bpm || CONFIG.BPM,
            locations: (currentLevelData.locations || []).map(l => ({ ...l })),
            objects: [],
        };
        rebuildLevel(currentLevelData);
        updateObjectList();
    }
});
document.getElementById('test-level').addEventListener('click', () => {
    editor.classList.remove('active');
    if (isRunning) { isRunning = false; music.stop(); }
    resetPlayer();
    attempts = 0; attemptsEl.textContent = '0';
    tutorialDeaths = 0; hideTutorial(); // K2: сброс обучения при новом забеге
    progressEl.textContent = '0';
    startBtn.disabled = false;
    startBtn.textContent = 'Тест уровня';
    startBtn.style.display = 'block';
});
document.getElementById('save-level').addEventListener('click', () => {
    saveLevel();
    alert('Уровень сохранён!');
});
document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedTool = btn.dataset.tool;
        selectedObject = null;
        selectedObjects = [];
        updateObjectList();
    });
});

// ---- G3: кнопки редактора ----
undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);
duplicateBtn.addEventListener('click', duplicateSelected);
colorSel.addEventListener('change', () => {
    if (!selectedObjects.length) return;
    pushUndo();
    for (const o of selectedObjects) {
        if (colorSel.value) o.color = colorSel.value; else delete o.color;
    }
    rebuildLevel(currentLevelData);
    updateObjectList();
});
zInput.addEventListener('change', () => {
    if (!selectedObjects.length) return;
    pushUndo();
    const z = Number(zInput.value) || Z_DEFAULT;
    for (const o of selectedObjects) o.z = z;
    rebuildLevel(currentLevelData);
    updateObjectList();
});
updateUndoButtons();

// I3: горячие клавиши editor2 (copy/paste/snap/grid)
window.addEventListener('keydown', (e) => {
    if (!editor2State.open) return;
    const inField = /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');
    if (inField) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'c') { e.preventDefault(); e2Copy(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'v') { e.preventDefault(); e2Paste(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) e2Redo(); else e2Undo(); }
    else if (k === 'g' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); editor2State.snapEnabled = !editor2State.snapEnabled; updateEditor2Status(); }
});

// ---- G3: горячие клавиши редактора ----
window.addEventListener('keydown', (e) => {
    if (!editor.classList.contains('active')) return;
    const inField = /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');
    if (inField) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
    } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault(); redo();
    } else if (key === 'd' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault(); duplicateSelected();
    } else if (key === 'delete' || key === 'backspace') {
        e.preventDefault(); removeSelected();
    }
});
