'use strict';

// ---------- ПЛАН 2 / БЛОК E: три уровня, прогресс, экран выбора ----------
// Хранилище — localStorage 'gd_progress' = { levelId: { done, best, attempts } }.
// Уровни 2 и 3 собираются процедурно из генератора с разными профилями сложности,
// чтобы не держать в коде три раза по 150 бит объектов.

const GD_PROGRESS_KEY = 'gd_progress';
const GD_LEVELS = [
    { id: 'dust',    name: 'ПУСТЫНЯ',       subtitle: 'разминка · 112 BPM', diff: 'Легко',  loc: 0, bpm: 112, music: 'pustyea-112.mp3' },
    { id: 'pochinki',name: 'ЛЕС',           subtitle: 'плотнее · 104 BPM',  diff: 'Средне', loc: 1, bpm: 104, music: 'les-104.mp3' },
    { id: 'military',name: 'ЗАВОД',         subtitle: 'жёстко · 144 BPM',   diff: 'Сложно', loc: 2, bpm: 144, music: 'military-144.mp3' },
    { id: 'school',  name: 'ШКОЛА',         subtitle: 'финал · 124 BPM',    diff: 'Босс',   loc: 3, bpm: 124, music: 'school-124.mp3' },
];

function loadProgress() {
    try {
        const raw = JSON.parse(localStorage.getItem(GD_PROGRESS_KEY) || '{}');
        return raw && typeof raw === 'object' ? raw : {};
    } catch (e) { return {}; }
}
function saveProgress(p) {
    try { localStorage.setItem(GD_PROGRESS_KEY, JSON.stringify(p)); } catch (e) {}
}
function getLevelProgress(levelId) {
    const p = loadProgress();
    return p[levelId] || { done: false, best: 0, attempts: 0 };
}
function recordLevelResult(levelId, { done, progress, attempts }) {
    const all = loadProgress();
    const cur = all[levelId] || { done: false, best: 0, attempts: 0 };
    cur.done = cur.done || !!done;
    cur.best = Math.max(cur.best || 0, Math.round(progress || 0));
    cur.attempts = Math.max(cur.attempts || 0, attempts || 0);
    all[levelId] = cur;
    saveProgress(all);
    return cur;
}
function isLevelUnlocked(levelId) {
    const idx = GD_LEVELS.findIndex(l => l.id === levelId);
    if (idx <= 0) return true;
    const prev = getLevelProgress(GD_LEVELS[idx - 1].id);
    return !!prev.done;
}

// ---- Генератор: детерминированный PRNG, чтобы уровень был одинаковым всегда ----
function levelRng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
        s ^= s << 13; s >>>= 0;
        s ^= s >> 17;
        s ^= s << 5;  s >>>= 0;
        return s / 4294967296;
    };
}

// Профиль сложности: длина, шаг шипов, плотность полок, сколько опасных объектов.
function levelProfile(idx) {
    if (idx === 0) return { beats: 150, spikeGap: 5.5, platEvery: 2.6, hazards: 0.55, highChance: 0.35, seed: 1301 };
    if (idx === 1) return { beats: 160, spikeGap: 4.2, platEvery: 2.1, hazards: 0.75, highChance: 0.5,  seed: 2207 };
    if (idx === 2) return { beats: 175, spikeGap: 3.3, platEvery: 1.8, hazards: 0.95, highChance: 0.6,  seed: 3313 };
    return            { beats: 185, spikeGap: 3.0, platEvery: 1.7, hazards: 1.05, highChance: 0.65, seed: 4429 }; // ШКОЛА
}

function generateLevelObjects(idx) {
    const pr = levelProfile(idx);
    const rnd = levelRng(pr.seed);
    const objs = [];
    const add = (type, beat, extra = {}) => objs.push({ type, beat: +beat.toFixed(2), ...extra });

    // Полки: высота 2..10, подъём между соседями не больше 2 блоков (прыжок 2.88).
    let beat = 3.0, lastH = 0, flip = false;
    while (beat < pr.beats - 3) {
        let h = 2 + Math.floor(rnd() * 5);                       // 2..6 база
        if (rnd() < pr.highChance) h = 7 + Math.floor(rnd() * 4); // 7..10 верхний ярус
        if (Math.abs(h - lastH) > 2) h = lastH + (h > lastH ? 2 : -2);
        h = Math.max(1, Math.min(10, h));
        add('platform', beat, { v: h, w: rnd() < 0.6 ? 3 : 2 });
        lastH = h;
        beat += pr.platEvery + rnd() * 0.7;
    }

    // Шипы на земле — шаг не меньше spikeGap, чтобы можно было перепрыгивать.
    beat = 4.5;
    while (beat < pr.beats - 2) {
        add(rnd() < 0.65 ? 'spike' : 'spike_small', beat);
        if (rnd() < 0.12) add('spike_small', beat + 0.55);
        beat += pr.spikeGap + rnd() * 1.6;
    }

    // Ковры шипов — редкие, не на старте и не шире 2 битов (перепрыгиваются).
    // Старт сдвинут на 34, чтобы не накладываться на первую полку у 30–32 битов.
    // ЛЕС (idx 1): ковёр на бите 62 делим на две части с проходом посередине —
    // альтернатива прыжку через весь ковёр; по лестнице полок можно пройти сверху.
    const forestCarpetBeat = 62;
    const forestGapHalf = 0.35; // проход ~0.7 бита
    for (let b = 34; b < pr.beats - 10; b += 26 + Math.floor(rnd() * 8)) {
        const hasGap = idx === 1 && Math.abs(b - forestCarpetBeat) < 0.5;
        if (hasGap) {
            const gapA = +(b + 1 - forestGapHalf).toFixed(2);
            const gapB = +(b + 1 + forestGapHalf).toFixed(2);
            add('spike_carpet', b, { fromBeat: b, toBeat: gapA });
            add('spike_carpet', gapB, { fromBeat: gapB, toBeat: b + 2 });
        } else {
            add('spike_carpet', b, { fromBeat: b, toBeat: b + 2 });
        }
    }
    // Одиночный шип, попавший в проход, убираем — иначе дыра непроходима.
    if (idx === 1) {
        const gapA = forestCarpetBeat + 1 - forestGapHalf;
        const gapB = forestCarpetBeat + 1 + forestGapHalf;
        for (let i = objs.length - 1; i >= 0; i--) {
            const o = objs[i];
            if ((o.type === 'spike' || o.type === 'spike_small') && o.beat > gapA && o.beat < gapB) {
                objs.splice(i, 1);
            }
        }
    }

    // Опасная механика в зависимости от сложности.
    const hazardEvery = 22 - idx * 4;
    for (let b = 18; b < pr.beats - 8; b += hazardEvery + rnd() * 6) {
        const r = rnd();
        if (r < 0.3 * pr.hazards) add('gear', b, { v: 3 + Math.floor(rnd() * 3), r: 34 });
        else if (r < 0.5 * pr.hazards) add('chain_saw', b, { v: 5 + Math.floor(rnd() * 3) });
        else if (r < 0.7 * pr.hazards) add('enemy', b, { v: 1 });
        else if (r < 0.85 * pr.hazards) add('arrow_block', b, { v: 2, w: 2 });
        else add('chain_block', b, { v: 4, w: 2 });
    }

    // Орбы — по одному в среднем каждые 15 битов, чтобы был путь в воздухе.
    for (let b = 12; b < pr.beats - 6; b += 13 + rnd() * 5) {
        add('orb', b, { v: 3 + Math.floor(rnd() * 4), color: ['yellow', 'blue', 'red'][Math.floor(rnd() * 3)] });
    }

    // Порталы смены режима — 2 на уровень.
    add('portal', Math.round(pr.beats * 0.42), { mode: idx === 0 ? 'ship' : 'ball' });
    add('portal', Math.round(pr.beats * 0.74), { mode: 'cube' });

    // Реликвия и монеты.
    add('relic', Math.round(pr.beats * 0.62), { v: 4 });
    for (let b = 6; b < pr.beats - 4; b += 7 + rnd() * 3) add('coin', b, { v: 1 + Math.floor(rnd() * 4) });

    return objs;
}

// Данные уровня: первый берётся из LEVEL_DATA (ручная карта), остальные — генератор.
// ПЛАН 8 / A1+A2: BPM и трек — параметры уровня, локации — только его локация.
function getLevelData(idx) {
    const meta = GD_LEVELS[idx] || GD_LEVELS[0];
    const locs = (typeof LOCATION_PRESETS !== 'undefined')
        ? LOCATION_PRESETS.map(l => ({ ...l })) : [];
    if (idx === 0) {
        const d = JSON.parse(JSON.stringify(LEVEL_DATA));
        d.bpm = meta.bpm; d.music = meta.music;
        return d;
    }
    const objs = generateLevelObjects(idx);
    const maxBeat = Math.max(...objs.map(o => o.beat));
    return {
        bpm: meta.bpm, music: meta.music,
        locations: locs.filter(l => {
            const n = String(l.name).toUpperCase();
            return n === String(meta.name).toUpperCase();
        }),
        objects: objs,
        _maxBeat: maxBeat,
    };
}

function loadLevelById(levelId) {
    const idx = GD_LEVELS.findIndex(l => l.id === levelId);
    if (idx < 0) return false;
    if (!isLevelUnlocked(levelId)) {
        if (typeof showStatus === 'function') showStatus('Сначала пройди ' + GD_LEVELS[idx - 1].name);
        return false;
    }
    currentLevelData = getLevelData(idx);
    // ПЛАН 8 / A2: темп уровня — один раз на загрузку карты.
    if (typeof setLevelTempo === 'function') setLevelTempo(currentLevelData.bpm || GD_LEVELS[idx].bpm);
    // ПЛАН 8 / этап 6: выставить тему HUD под локацию уровня сразу на загрузке,
    // не дожидаясь первого кадра (иначе цвет рамки/бит-индикатора — дефолтный).
    if (typeof showLocationBanner === 'function' && currentLevelData.locations && currentLevelData.locations[0])
        showLocationBanner(currentLevelData.locations[0]);
    ({ objects: level, length: levelLength } = buildLevel(currentLevelData));
    // ПЛАН 4, ШАГ 3: перестраиваем пространственный индекс под новый уровень.
    if (typeof buildXIndex === 'function') buildXIndex();
    buildCheckpoints();
    currentLevelIdx = idx;
    attempts = 1;
    if (typeof attemptsEl !== 'undefined' && attemptsEl) attemptsEl.textContent = attempts;
    resetPlayer(0);
    if (typeof showStatus === 'function') showStatus('Уровень: ' + GD_LEVELS[idx].name);
    renderLevelSelect();
    return true;
}

let currentLevelIdx = 0;

function nextLevel() {
    const next = GD_LEVELS[currentLevelIdx + 1];
    if (!next) { showStatus('Это последний уровень'); return false; }
    if (loadLevelById(next.id)) {
        attempts = 1;
        if (attemptsEl) attemptsEl.textContent = attempts;
        // ПЛАН 9: после смены карты новая карта ждёт старта — показываем
        // кнопку «Начать», иначе игрок застревает на статичном кадре без хода.
        if (typeof showStartButton === 'function') showStartButton('Начать');
        if (typeof setLevelProgress === 'function') setLevelProgress(0);
        return true;
    }
    return false;
}

// ---- Экран выбора уровня ----
function renderLevelSelect() {
    const box = document.getElementById('level-list');
    if (!box) return;
    const prog = loadProgress();
    box.innerHTML = GD_LEVELS.map((l, i) => {
        const p = prog[l.id] || { done: false, best: 0 };
        const locked = i > 0 && !(prog[GD_LEVELS[i - 1].id] || {}).done;
        return `<button class="level-card${locked ? ' locked' : ''}" data-level="${l.id}" ${locked ? 'disabled' : ''}>
            <span class="lv-num">${i + 1}</span>
            <span class="lv-name">${l.name}</span>
            <span class="lv-sub">${l.subtitle}</span>
            <span class="lv-diff">${l.diff}</span>
            <span class="lv-state">${p.done ? '✔ пройден · лучший ' + p.best + '%' : locked ? '🔒 закрыт' : p.best ? 'лучший ' + p.best + '%' : 'не начат'}</span>
        </button>`;
    }).join('');
    box.querySelectorAll('.level-card').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.level;
            if (loadLevelById(id)) hideLevelSelect();
        });
    });
}

function showLevelSelect() {
    const el = document.getElementById('level-select');
    if (!el) return;
    renderLevelSelect();
    el.classList.add('show');
}
function hideLevelSelect() {
    const el = document.getElementById('level-select');
    if (el) el.classList.remove('show');
}

function initLevelSelect() {
    renderLevelSelect();
    const openBtn = document.getElementById('levels-btn');
    if (openBtn) openBtn.addEventListener('click', showLevelSelect);
    const closeBtn = document.getElementById('level-close');
    if (closeBtn) closeBtn.addEventListener('click', hideLevelSelect);
    // Запоминаем, какой уровень играем, и пишем прогресс по финишу/смерти.
    const origFinish = showFinishOverlay;
    showFinishOverlay = function () {
        const l = GD_LEVELS[currentLevelIdx];
        if (l) recordLevelResult(l.id, { done: true, progress: 100, attempts });
        // Ограничиваем доступ к следующему уровню, пока не пройден текущий.
        const idx = GD_LEVELS.findIndex(x => x.id === l.id);
        origFinish();
        renderLevelSelect();
    };
}

// публичный API для отладки/тестов
window.__levelProgress = { levels: GD_LEVELS, load: loadLevelById, select: showLevelSelect,
                           getProgress: getLevelProgress, record: recordLevelResult, next: nextLevel,
                           get current() { return GD_LEVELS[currentLevelIdx]; } };
window.nextLevel = nextLevel;
// Инициализация после того, как все модули и DOM готовы (модуль идёт последним в order.txt).
initLevelSelect();
