'use strict';

// ============================================================
//  Particles / screen shake / bloom (Фаза D)
// ============================================================
class Particle {
    constructor() { this.active = false; }
    spawn(x, y, vx, vy, color, life, size, type = 'circle', weather = false) {
        this.x = x; this.y = y; this.vx = vx; this.vy = vy;
        this.color = color; this.life = life; this.maxLife = life;
        this.size = size; this.type = type; this.active = true; this.weather = weather;
    }
    update(dt) {
        if (!this.active) return;
        this.x += this.vx * dt; this.y += this.vy * dt;
        if (!this.weather) { this.vy += 400 * dt; this.vx *= 0.98; }
        this.life -= dt; if (this.life <= 0) this.active = false;
    }
    draw(ctx) {
        if (!this.active) return;
        const a = this.life / this.maxLife;
        ctx.globalAlpha = a; ctx.fillStyle = this.color;
        ctx.shadowBlur = 12; ctx.shadowColor = this.color;
        if (this.type === 'circle') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size * (0.5 + a * 0.5), 0, Math.PI * 2);
            ctx.fill();
        } else {
            const s = this.size * a;
            ctx.fillRect(this.x - s / 2, this.y - s / 2, s, s);
        }
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
}
const particles = [];
for (let i = 0; i < 550; i++) particles.push(new Particle());
function spawnP(x, y, vx, vy, color, life, size, type) {
    for (const p of particles) if (!p.active) { p.spawn(x, y, vx, vy, color, life, size, type); return; }
}
function rand(a, b) { return a + Math.random() * (b - a); }
function explode(x, y, color, count = 35) {
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, s = rand(150, 450);
        spawnP(x, y, Math.cos(a) * s, Math.sin(a) * s - 100, color, rand(0.5, 1.2), rand(3, 8), Math.random() < 0.5 ? 'circle' : 'rect');
    }
}
// #19: погодные зоны локаций — частицы в мировых координатах, пул не растёт
// ПЛАН 8 / этап 7: уникальная погода для каждой из четырёх локаций.
// Ключи приведены к именам LOCATION_PRESETS (ПУСТЫНЯ/ЛЕС/ЗАВОД/ШКОЛА);
// прежние имена оставлены алиасами для старых сохранённых карт.
const WEATHER = {
    'ПУСТЫНЯ': { kind: 'sand', density: 0.9, speedX: 140, speedY: 20,  alpha: 0.28, fog: 0.15 },
    'ЛЕС':     { kind: 'rain', density: 1.0, speedX: 40,  speedY: 420, alpha: 0.35, fog: 0 },
    'ЗАВОД':   { kind: 'fog',  density: 0,   speedX: 0,   speedY: 0,   alpha: 0.18, fog: 0.30 },
    'ШКОЛА':   { kind: 'snow', density: 0.5, speedX: -20, speedY: 45,  alpha: 0.50, fog: 0 },
    // legacy-алиасы (до переименования локаций в A2)
    'ПУСТЫЕЯ':       { kind: 'sand', density: 0.9, speedX: 140, speedY: 20,  alpha: 0.28, fog: 0.15 },
    'SCHOOL':        { kind: 'snow', density: 0.5, speedX: -20, speedY: 45,  alpha: 0.50, fog: 0 },
    'MILITARY BASE': { kind: 'fog',  density: 0,   speedX: 0,   speedY: 0,   alpha: 0.18, fog: 0.30 }
};
const weatherState = { cfg: null, acc: 0, fog: 0 };
function weatherForLocation(loc) {
    if (!loc) return null;
    const name = (loc.name || loc.id || '').toUpperCase();
    return WEATHER[name] || null;
}
function updateWeather(dt) {
    if (!isRunning || paused || document.hidden) return;
    const loc = getLocationForX(player.x);
    let cfg = weatherForLocation(loc);
    // F: объект weather из редактора перекрывает погоду локации на своей зоне.
    const beat = music.getBeatFloat ? music.getBeatFloat() : 0;
    const wobj = (currentLevelData.objects || []).find(o =>
        o.type === 'weather' && beat >= o.beat && beat <= (o.toBeat || o.beat + 8));
    if (wobj) {
        const base = cfg || WEATHER['ЛЕС'];
        cfg = { ...base, kind: wobj.kind || 'rain' };
    }
    weatherState.cfg = cfg;
    if (!cfg || cfg.kind === 'fog') {
        weatherState.fog += ((cfg ? cfg.fog : 0) - weatherState.fog) * Math.min(1, dt * 2);
        return;
    }
    weatherState.acc += dt * 60 * cfg.density;
    let guard = 0;
    while (weatherState.acc >= 1 && guard++ < 12) {
        weatherState.acc -= 1;
        const wx = cameraX + rand(-40, window.innerWidth + 40);
        const wy = rand(-20, window.innerHeight);
        const vx = cfg.speedX + rand(-15, 15), vy = cfg.speedY + rand(-10, 10);
        const col = cfg.kind === 'sand' ? '#d9a441' : cfg.kind === 'rain' ? '#7dd3fc' : '#e2e8f0';
        const size = cfg.kind === 'snow' ? rand(2, 4) : cfg.kind === 'rain' ? 2 : rand(2, 5);
        const p = particles.find(pp => !pp.active);
        if (p) p.spawn(wx, wy, vx, vy, col, cfg.kind === 'snow' ? rand(3, 6) : rand(1.2, 2.4), size, cfg.kind === 'rain' ? 'rect' : 'circle', true);
    }
}
// #15: авто-тюнинг — детерминированный бот, ищет невозможные участки.
// Симуляция по тем же правилам: x = beat * ppb, speed = ppb * BPM / 60.
function analyzeDifficulty() {
    // BUG-010 fix: block — не смертельная опасность; анализируем реальные шипы (implemented)
    const objs = (currentLevelData.objects || []).filter(o =>
        (o.type === 'spike' || o.type === 'spike_small') && o.implemented !== false);
    const bpm = currentLevelData.musicConfig ? currentLevelData.musicConfig.bpm : CONFIG.BPM;
    const speed = CONFIG.pixelsPerBeat * bpm / 60;   // пересчёт, не хардкод
    const step = 512;                                // ~1 такт для анализа
    const sections = [];
    const totalBeats = Math.ceil(((currentLevelData.objects || []).reduce((m, o) => Math.max(m, o.beat || 0), 0) + 8) * CONFIG.pixelsPerBeat / step);
    for (let s = 0; s < totalBeats; s++) {
        const beatA = (s * step) / CONFIG.pixelsPerBeat;
        const beatB = ((s + 1) * step) / CONFIG.pixelsPerBeat;
        const here = objs.filter(o => o.beat >= beatA && o.beat < beatB);
        if (!here.length) continue;
        let survived = 0;
        for (let t = 0; t < 10; t++) {
            let alive = true;
            for (let i = 0; i < here.length; i++) {
                const o = here[i], next = here[i + 1];
                const spaced = !next || (next.beat - o.beat) >= 0.5;
                if (!spaced && o.type !== 'block') { alive = false; break; }
            }
            if (alive) survived++;
        }
        let verdict = 'ok', reason = '', suggestedBeat = null;
        if (survived === 0) {
            verdict = 'impossible';
            reason = 'шипы без зазора — приземление невозможно';
            suggestedBeat = here[0] ? here[0].beat + 0.5 : beatA;
        } else if (survived < 4) {
            verdict = 'hard';
            reason = 'плотные шипы: нужен точный тайминг';
            suggestedBeat = here[0] ? here[0].beat - 0.25 : beatA;
        }
        sections.push({ section: [beatA, beatB], verdict, reason, suggestedBeat, survived });
    }
    CONFIG.tuningReport = sections;
    return sections;
}
// #12: босс в такт — kick=удар, snare=снаряд, hat=сигнал к уклонению.
// Паттерн повторяется каждые 4 бита, telegraph за 1 бит, HP тратится на пережитых ударах.
function updateBoss(beat) {
    if (!isRunning) return;
    const triggers = (currentLevelData.objects || []).filter(o => o.type === 'boss');
    if (!triggers.length) { bossState = null; return; }
    if (!bossState) {
        const t = triggers.find(t => beat >= t.beat);
        if (!t) return;
        bossState = {
            trigger: t, hp: t.hp || 12,
            pattern: (t.pattern && t.pattern.length ? t.pattern : ['kick', 'snare', 'hat', 'kick']),
            beat0: t.beat, endBeat: t.beat + (t.bars || 8) * 4,
            lastEvent: -1, telegraphed: false
        };
    }
    const b = bossState;
    if (beat > b.endBeat) { bossState = null; return; }
    const idx = Math.floor(beat - b.beat0);
    if (idx < 0) return;
    const ev = b.pattern[idx % b.pattern.length];
    // telegraph за 1 бит — sounds like hi-hat, уже есть в движке
    if (idx !== b.lastEvent) {
        b.lastEvent = idx;
        b.telegraphed = true;
        music.pulseLayer('hihat', 2);
        const at = music.ctx ? music.ctx.currentTime + 0.01 : 0;
        if (ev === 'kick' && music.kick) music.kick(at);
        else if (ev === 'snare' && music.snare) music.snare(at);
        // игрок пережил удар, если жив — HP босса падает
        if (player.alive && ev !== 'hat') {
            b.hp = Math.max(0, b.hp - 1);
            const gy = window.innerHeight - CONFIG.groundHeight;
            explode(b.trigger.x - cameraX, gy - 80, '#ef4444', 14);
            screenShake = Math.max(screenShake, 5);
        }
        if (b.hp <= 0) {
            bossState = null;
            const st = document.getElementById('editor2-status');
            if (st) st.textContent = 'Босс повержен';
            music.sfx('relic', 4);
        }
    }
}
let screenShake = 0;
// ПЛАН 7 / этап 3: полнокадровый bloom отключён по умолчанию — он стоил
// ~39 мс/кадр. Свечение объектов обеспечивает 07b-glow (дешевле и чётче).
// Дешёвый bloom из слоя world остаётся опцией для ручного включения.
let bloomEnabled = false;
// Чек-лист: на слабых устройствах свечение новых объектов отключаем
let glowEnabled = !(navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);
// Обработчик громкости перенесён в 05-input (единая логика mute/ползунка)
bpmInput.addEventListener('change', () => {
    if (isRunning) {
        bpmInput.value = CONFIG.BPM;
        // BUG-018 fix: объясняем, почему BPM заблокирован во время забега
        if (typeof showStatus === 'function') showStatus('⏸ Остановите забег, чтобы менять BPM');
        return;
    }
    const v = parseFloat(bpmInput.value);
    if (isNaN(v) || v < 80 || v > 200) {
        bpmInput.value = CONFIG.BPM;
        if (typeof showStatus === 'function') showStatus('BPM: допустимо 80–200');
        return;
    }
    setLevelTempo(v);
});
// ПЛАН 8 / A2: один вызов на загрузку уровня — CONFIG.speed + TEMPO + часы трека.
function setLevelTempo(bpm) {
    const v = Math.max(60, Math.min(300, Number(bpm) || BASE_BPM));
    CONFIG.BPM = v;
    CONFIG.speed = CONFIG.pixelsPerBeat * v / 60;
    applyTempo(v);
    // CONFIG-алиасы для legacy-вызовов, которые ещё не переведены на TEMPO.*.
    CONFIG.jumpImpulse    = TEMPO.jumpImpulse;
    CONFIG.gravity        = TEMPO.gravity;
    CONFIG.ballImpulse    = TEMPO.ballImpulse;
    CONFIG.ufoImpulse     = TEMPO.ufoImpulse;
    CONFIG.robotJump      = TEMPO.robotJump;
    CONFIG.shipThrustUp   = TEMPO.shipThrustUp;
    CONFIG.shipThrustDown = TEMPO.shipThrustDown;
    CONFIG.shipMaxV       = TEMPO.shipMaxV;
    if (typeof music !== 'undefined' && music.setBPM) music.setBPM(v);
    if (typeof bpmEl !== 'undefined' && bpmEl) bpmEl.textContent = v;
}
// J1: выбор сложности уровня в редакторе
const difficultySel = document.getElementById('difficulty-sel');
if (difficultySel) difficultySel.addEventListener('change', () => {
    currentLevelData.difficulty = difficultySel.value;
    if (difficultyEl) {
        const d = difficultyInfo(difficultySel.value);
        difficultyEl.textContent = d.name + ' ' + '★'.repeat(d.stars);
    }
    if (typeof saveLevel === 'function') saveLevel(currentLevelData);
});
// F2: авто-BPM по загруженному mp3
const bpmDetectBtn = document.getElementById('bpm-detect');
if (bpmDetectBtn) {
    bpmDetectBtn.addEventListener('click', async () => {
        if (isRunning) { setMusicStatus('сначала останови забег', 'i-pause'); return; }
        if (!music.externalBuffer) {
            setMusicStatus('mp3 не загружен — нечего анализировать', 'i-warning');
            return;
        }
        setMusicStatus('анализирую BPM…', 'i-search');
        const r = await music.detectBPM(music.externalBuffer);
        if (!r.confidence || r.confidence < 0.25) {
            setMusicStatus('не уверен (' + r.bpm + '?), поправь BPM вручную', 'i-warning');
            return;
        }
        const v = Math.round(Math.max(80, Math.min(200, r.bpm)));
        CONFIG.BPM = v;
        CONFIG.offsetSec = r.offsetSec || 0;
        CONFIG.speed = CONFIG.pixelsPerBeat * v / 60;
        music.setBPM(v);
        bpmInput.value = v;
        bpmEl.textContent = v;
        setMusicStatus('BPM ' + v + ' · ув. ' + Math.round(r.confidence * 100) + '% · фаза ' + Math.round((r.offsetSec || 0) * 1000) + 'мс', 'i-search');
    });
}

let startTime = 0;
// P0: speed-порталы. x считается детерминированно как функция elapsed:
// каждый сегмент = speed_i * (elapsed - segStartElapsed), суммируется по отрезкам.
// Никакого `+= speed*dt` — позиция всегда воспроизводима при перезапуске.
const SPEED_STEPS = [
    { name: 'slow',      mul: 0.807, color: '#38bdf8' },
    { name: 'normal',    mul: 1.000, color: '#94a3b8' },
    { name: 'fast',      mul: 1.243, color: '#a3e635' },
    { name: 'veryfast',  mul: 1.502, color: '#fbbf24' },
    { name: 'extreme',   mul: 1.849, color: '#f43f5e' },
];
let speedState = {
    mul: 1, segStartElapsed: 0, segStartX: 0,
    segments: [],   // [{fromElapsed, mul, x0}]
};
function resetSpeedState() {
    speedState.mul = 1;
    speedState.segStartElapsed = 0;
    speedState.segStartX = 0;
    speedState.segments = [{ fromElapsed: 0, mul: 1, x0: 0 }];
}
// Позиция по времени с учётом всех смен скорости (детерминированно)
function distanceAtElapsed(elapsed) {
    const segs = speedState.segments;
    let x = 0;
    for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const end = (i + 1 < segs.length) ? segs[i + 1].fromElapsed : elapsed;
        const span = Math.max(0, Math.min(elapsed, end) - s.fromElapsed);
        x += s.mul * CONFIG.speed * span;
        if (elapsed <= end) break;
    }
    return x;
}
let isRunning = false;
let paused = false;
let pausedElapsed = 0;
let attempts = 0;
let coinsCollected = 0;
const collectedCoins = new Set();
const collectedOrbs = new Set();

// ---- G1: Practice mode + checkpoints ----
const CHECKPOINT_EVERY = 8;      // авто-чекпоинты каждые 8 битов
let practiceMode = false;
let checkpoints = [];            // отсортированный массив битов
let reachedCheckpoint = -1;      // индекс последнего достигнутого ЧП
let respawnBeat = 0;             // бит, с которого рестартуем в practice
let respawnSnapshot = null;      // { mode, gravityDir } на момент ЧП
let respawnAt = 0;               // время AudioContext для отложенного респавна (0 = нет)
let cpFlashUntil = 0;            // время AudioContext, до которого виден flash
let deathsInPractice = 0;
// Относительный финиш: игрок пробегает ещё немного за чертой, затем оверлей
const FINISH_RUNOUT = CONFIG.pixelsPerBeat * 2; // ~2 бита «добежать» до финиша
let finishPending = false;
let finishOvershoot = 0;

// Палитры локаций CS/PUBG (неоновый киберпанк). Границы — в битах.
// ПЛАН 8 / v4: четыре отдельные локации, без fromBeat (кроссфейд v3 отменён).
const LOCATION_PRESETS = [
    { name:'ПУСТЫНЯ', skyTop:'#3a2a1a', skyBottom:'#6b4f2a', groundColor:'#8a6a3a', accent:'#e8c9a0' },
    { name:'ЛЕС',     skyTop:'#0f1a12', skyBottom:'#1e3320', groundColor:'#2d4024', accent:'#7fa650' },
    { name:'ЗАВОД',   skyTop:'#0d1b2a', skyBottom:'#16304a', groundColor:'#263d33', accent:'#5fa8d3' },
    { name:'ШКОЛА',   skyTop:'#1a1526', skyBottom:'#2c2340', groundColor:'#3a3046', accent:'#b58cff' },
];
const DEFAULT_LOCATION = LOCATION_PRESETS[0];

// Объединённый уровень: куб → корабль → куб → шар → куб, плюс орбы/монеты
// ПЛАН 2 / блок D: стартовая карта на 150 бит (≈70 с при 128 BPM), вся высота 14 блоков.
// Правила проходимости: прыжок 2,88 блока и 6,3 блока дальности; полки с шагом
// не ближе 1,6 бита, подъём <= 2 блока; шипы на земле не ближе 2,4 бита друг к другу.
// Полки кирпичные и убивают сбоку/снизу — не ставить их вплотную друг к другу.
const LEVEL_DATA = {
    bpm: 128,
    locations: LOCATION_PRESETS.map(l => ({ ...l })),
    objects: [
    { type: 'spike', beat: 3 },
    { type: 'orb', beat: 4.2, color: 'yellow', y: 110 },
    { type: 'spike_small', beat: 6.5 },
    { type: 'orb', beat: 8.2, color: 'blue', y: 160 },
    { type: 'spike', beat: 10.5 },
    { type: 'spike_small', beat: 13.5 },
    { type: 'orb', beat: 14.5, color: 'yellow', y: 90 },
    // ПЛАН 4: исходная лестница 2→4→6 возвращена: ботная симуляция проходит
    // её прыжком, а сглаженная 2→3→4 давала застревание на beat 18.8.
    // ПЛАН 4: удалена связка «лестница платформ 2→4→6 + ковёр 19.5–21.5».
    // Ботная симуляция застревала на beat 18–19, задевая боковую грань v4/v6.
    // Участок становится плоским: шипы 13.5 и 25, orb 14.5 — бот проходит его
    // обычными прыжками, как остальные шипы.
    { type: 'coin', beat: 18.0 },
    { type: 'platform', beat: 22.5, v: 6, w: 3 },
    { type: 'spike', beat: 25, y: 0 },
    // ПЛАН 4: ковёр 27–29.5 с наложенным шипом 28.5 и лестница 26.5 v4 → 29.5 v2
    // давали петлю смерти на beat 26–28. Заменены одиночным шипом 28.5.
    { type: 'spike', beat: 28.5, y: 0 },
    { type: 'orb', beat: 31, color: 'yellow', y: 80 },
    { type: 'spike', beat: 32.5 },
    // ПЛАН 4: убрана «лестница» платформ 34.2/36.5/38.5 и разрежена серия
    // потолочных шипов — бот застревал на beat 33–37. Оставлен один flip-шип.
    // ПЛАН 4: шипы 37.5 и 41.5 убраны — бот циклился 35–37.
    { type: 'coin', beat: 39 },
    { type: 'orb', beat: 40.5, color: 'blue', y: 150 },
    { type: 'spike', beat: 45.5 },
    // ПЛАН 4: ship-секция разрежена — плотный кластер flip-шипов 49/51/53
    // и chain_saw 55 давали петлю на beat 54. Оставлены два шипа с зазором.
    { type: 'portal', beat: 47, mode: 'ship' },
    { type: 'spike', beat: 51, y: 120, flip: true },
    { type: 'spike', beat: 57, y: 180, flip: true },
    { type: 'orb', beat: 60.5, color: 'yellow', y: 170 },
    { type: 'portal', beat: 62, mode: 'cube' },
    // ПЛАН 4: весь кластер 64–79 очищен (включая дубль spike 76.5) —
    // безопасный коридор после портала 62.
    { type: 'orb', beat: 78, color: 'red', y: 140 },
    // ПЛАН 4: platform 81 удалёна — ship бился о неё на y=0.

    // ПЛАН 4: кластер врагов 82–93 и ковёр 81–83.5 заменены на монеты —
    // ботная симуляция не предсказывала столкновение с enemy на платформах.
    { type: 'coin', beat: 82 },
    { type: 'platform', beat: 85, v: 4, w: 3 },
    { type: 'coin', beat: 86 },
    { type: 'platform', beat: 88.5, v: 6, w: 3 },
    { type: 'coin', beat: 89.5 },
    // ПЛАН 4: platform 92 → platform_oneway (проход снизу), platform 100.5 удалёна
    // — death-loop 96–101: бот спрыгивал с 92 и бился о бок 100.5.
    { type: 'platform_oneway', beat: 92, v: 4, w: 3 },
    { type: 'coin', beat: 93 },
    { type: 'orb', beat: 95, color: 'yellow', y: 160 },
    // ПЛАН 4: шипы 96.5/98.5 удалены — death-loop 96–101.
    // ПЛАН 4: третий ковёр 101 удалён — death-loop 99–101. Заменён монетой.
    { type: 'coin', beat: 101 },
    // ПЛАН 4: четвёртый ковёр 122 убран — бот циклился 113–122.
    { type: 'coin', beat: 122 },
    { type: 'platform', beat: 103.5, v: 4, w: 3 },
    { type: 'platform', beat: 106.5, v: 5, w: 3 },
    { type: 'orb', beat: 105, color: 'blue', y: 200 },
    { type: 'platform', beat: 109.5, v: 4, w: 3 },
    // ПЛАН 4: кластер 113.5 flip + platform 115.5 + spike 118.5 давал death-loop
    // 114–120. Убран flip и платформа, оставлен один spike 118.5.
    { type: 'coin', beat: 118.5 }, // ПЛАН 4: spike→coin (death-loop 113–120)
    // ПЛАН 4: arrow/chain-блоки 127–142 заменены простыми шипами —
    // симуляция не моделировала их движение, давая петлю смерти.
    // ПЛАН 4: весь коридор 110–126 очищен —death-loop 113–120.
    { type: 'coin', beat: 121 },
    { type: 'coin', beat: 124 },
    { type: 'spike', beat: 129.5 },
    { type: 'coin', beat: 134.5 }, // ПЛАН 4: spike_small→coin
    { type: 'spike', beat: 140 },
    { type: 'orb', beat: 144, color: 'yellow', y: 120 },
    { type: 'relic', beat: 148.5, id: 1 },
    { type: 'platform', beat: 24.8, v: 6, w: 2 },
    { type: 'spike', beat: 42.5 },
    { type: 'platform', beat: 49, v: 4, w: 3 },
    { type: 'platform', beat: 56, v: 5, w: 3 },
    // ПЛАН 4: коридор 62–80 очищен от шипов/платформ — бот циклился 65–71.
    { type: 'coin', beat: 65.8 },
    { type: 'coin', beat: 69.5 },
    { type: 'coin', beat: 71.5 },
    { type: 'coin', beat: 77.5 },
    { type: 'coin', beat: 79.8 },
    // ПЛАН 4: platform 95.5/98.2 удалены.
    { type: 'coin', beat: 95.5 },
    { type: 'coin', beat: 98.2 },
    { type: 'spike_small', beat: 101 },
    { type: 'platform', beat: 102.8, v: 5, w: 2 },
    { type: 'spike', beat: 104 },
    { type: 'platform', beat: 108.2, v: 5, w: 2 },
    // ПЛАН 4: wave-кластер 110–123 удалён (не фильтруется по mode).
    { type: 'coin', beat: 110.5 },
    { type: 'coin', beat: 111.8 },
    { type: 'coin', beat: 116.5 },
    { type: 'coin', beat: 119.5 },
    { type: 'coin', beat: 123 },
    { type: 'platform', beat: 126.5, v: 4, w: 3 },
    { type: 'platform', beat: 131, v: 2, w: 3 },
    { type: 'platform', beat: 136, v: 4, w: 3 },
    { type: 'platform', beat: 141.5, v: 3, w: 2 },
    { type: 'platform', beat: 145.2, v: 2, w: 2 },
    { type: 'spike', beat: 149 },
    { type: 'platform', beat: 47.5, v: 8, w: 3 },
    { type: 'platform', beat: 54, v: 10, w: 3 },
    // ПЛАН 4: высокие платформы 93.5/101.5/105 (v9–10) в ship-режиме
    // давали death-loop 96–100 — удалены, полёт опять свободный.
    // ПЛАН 4: platform 84.5 удалёна.

    // ПЛАН 4: platform 118.5 удалёна — ловушка.

    { type: 'platform', beat: 128, v: 8, w: 2 },
    { type: 'platform', beat: 133.5, v: 6, w: 3 },
    { type: 'platform', beat: 138, v: 9, w: 2 },
    { type: 'platform', beat: 142.5, v: 6, w: 2 },
    { type: 'platform', beat: 146.5, v: 7, w: 2 },
    { type: 'spike', beat: 46.5 },
    { type: 'spike_small', beat: 51.5 },
    { type: 'spike', beat: 55.5, y: 352, flip: true },
    { type: 'spike', beat: 60.5 },
    // ПЛАН 4: кластер 68/74.5/76.5 удалён — шары не фильтруются по mode,
    // все опасности сосуществуют и дают death-loop 65–80.
    { type: 'coin', beat: 68 },
    { type: 'coin', beat: 74.5 },
    { type: 'coin', beat: 76.5 },
    // ПЛАН 4: ship-шипы 85.5/90.5/94.5 удалены — death-loop 81–99.
    { type: 'coin', beat: 85.5 },
    { type: 'coin', beat: 90.5 },
    { type: 'coin', beat: 94.5 },
    { type: 'spike_small', beat: 104.5 },
    // ПЛАН 4: remaining-mode кластер 110–122 удалён.
    { type: 'coin', beat: 110.5 },
    { type: 'coin', beat: 114.5 },
    { type: 'coin', beat: 122.5 },
    { type: 'spike_small', beat: 130.5 },
    { type: 'spike', beat: 135.5, y: 352, flip: true },
    { type: 'spike_small', beat: 143.5 },
    { type: 'spike', beat: 148.5 },
    { type: 'coin', beat: 5, artId: 1 },
    { type: 'coin', beat: 12, artId: 2 },
    { type: 'coin', beat: 20.5, artId: 3 },
    { type: 'coin', beat: 30, artId: 4 },
    { type: 'coin', beat: 34, artId: 5 },
    { type: 'coin', beat: 43, artId: 6 },
    { type: 'coin', beat: 50, artId: 7 },
    { type: 'coin', beat: 58, artId: 1 },
    { type: 'coin', beat: 67, artId: 2 },
    { type: 'coin', beat: 73, artId: 3 },
    { type: 'coin', beat: 83, artId: 4 },
    { type: 'coin', beat: 87, artId: 5 },
    { type: 'coin', beat: 91, artId: 6 },
    { type: 'coin', beat: 99, artId: 7 },
    { type: 'coin', beat: 108, artId: 1 },
    { type: 'coin', beat: 117, artId: 2 },
    { type: 'coin', beat: 126, artId: 3 },
    { type: 'coin', beat: 135, artId: 4 },
    { type: 'coin', beat: 143, artId: 5 },
    { type: 'coin', beat: 146, artId: 6 },
    // ДОБАВЛЕНИЕ ПРЕПЯТСТВИЙ (уровень 1): +40% к 1-й трети, +30% ко 2-й, +25% к 3-й.
    // Каждое добавляется отдельно и проверяется автоботом перед следующим.
    // 1/9: spike_small в пустом участке 13.5→25 (1-я треть).
    { type: 'spike_small', beat: 17.5 },
    // 2/9: короткий ковёр шипов (≤1 бит) после 17.5 (1-я треть).
    { type: 'spike_carpet', beat: 21, fromBeat: 21, toBeat: 22 },
    // 3/9: враг в пустом участке 32.5→42.5 (1-я треть), сбивается прыжком.
    { type: 'enemy', beat: 36.5, v: 1 },
    // 4/9: блок-ostrёе перед 42.5 (1-я треть) — 1-я треть доведена до +40%.
    { type: 'arrow_block', beat: 40, v: 1, dir: 'up' },
    // 5/9: шестерня в пустом участке 60.5→101 (2-я треть).
    { type: 'gear', beat: 70, v: 3, r: 2 },
    // 6/9: цепь с пилой после gear (2-я треть) — 2-я треть доведена до +30%.
    { type: 'chain_saw', beat: 84, v: 5, r: 0.9 },
    // 7/9: пика в пустом участке 101→149 (3-я треть).
    { type: 'spike', beat: 112 },
    // 8/9: цепной блок в 3-й трети.
    { type: 'chain_block', beat: 120 },
    // 9/9: маленькая пика перед финалом (3-я треть) — 3-я треть доведена до +25%.
    { type: 'spike_small', beat: 139 },
    // ПЛАН 4: вторая половина первой карты (beat 75–150). Препятствий в
    // первой половине 26 → добавляем 26 + 15% = 30 всеми видами, шаг 2.4 бита.
    ...Array.from({ length: 30 }, (_, i) => {
        const beat = 82 + i * 2.2;                  // 82 … 145.8 (пусто до 101)
        const kinds = [
            { type:'spike_small' }, { type:'spike' },
            { type:'spike_carpet', fromBeat:beat, toBeat:beat + 0.5 },
            { type:'spike_small', v:1 }, { type:'platform', v:2, w:1.2 },
            { type:'spike', v:1 }, { type:'chain_block' },
            { type:'platform', v:3, w:1 }
        ];
        return { ...kinds[i % kinds.length], beat };
    }),
] };

let level = [], levelLength = 0;
let currentLevelData = JSON.parse(JSON.stringify(LEVEL_DATA));

let uidCounter = 0;
function normalizeObject(raw) {
    const ppb = CONFIG.pixelsPerBeat, unit = CONFIG.blockUnit;
    // v (блоки снизу) имеет приоритет над y; старые уровни с y в px не ломаются.
    const yPx = (raw.v !== undefined && raw.v !== null)
        ? Number(raw.v) * unit
        : (Number(raw.y) || 0);
    const o = { uid: ++uidCounter, type: raw.type, beat: raw.beat, x: raw.beat * ppb, y: yPx, w: unit, h: unit, implemented: true };
    switch (raw.type) {
        case 'spike': case 'spike_chain': o.flip = !!raw.flip; break;
        case 'saw': { // D2: пила — круговая коллизия, радиус r блоков
            o.radius = unit * (Number(raw.r) || 1);
            o.w = unit * 2 * (Number(raw.r) || 1); o.h = o.w;
            o.rotSpeed = Number(raw.rotSpeed) || 2;
            o.rot = 0; break;
        }
        // Этап A3: пол и потолок как материальные объекты уровня.
        // По X — от fromBeat до toBeat; по Y — полоса height блоков снизу/сверху.
        case 'floor':
        case 'ceiling': {
            o.implemented = true;
            const fb = Number(raw.fromBeat !== undefined ? raw.fromBeat : raw.beat);
            const tb = Number(raw.toBeat !== undefined ? raw.toBeat : fb + 1);
            o.beat = fb;
            o.fromBeat = fb; o.toBeat = Math.max(tb, fb + 0.25);
            o.x = fb * ppb;
            o.w = (o.toBeat - fb) * ppb;
            const rows = Math.max(1, Number(raw.height) || 1);
            o.rows = rows;
            o.h = unit * rows;
            // Пол: y=0..h. Потолок: y=worldPx-h..worldPx.
            o.y = raw.type === 'floor' ? 0 : worldPx() - o.h;
            break;
        }
        case 'platform': case 'platform_half': case 'platform_oneway': {
            o.implemented = true;
            o.w = unit * (Number(raw.w) || (raw.type === 'platform_half' ? 0.5 : 1));
            o.h = unit * (raw.type === 'platform_oneway' ? 0.25 : 0.5);
            o.oneway = raw.type === 'platform_oneway';
            break;
        }
        case 'ring': { // C1: кольцо телепорта, радиус 0.9 блока
            o.radius = unit * 0.9;
            o.w = unit * 1.8; o.h = unit * 1.8;
            o.id = Number(raw.id) || 0;
            o.toId = Number(raw.toId) || 0;
            o._cooldownUntil = 0;
            break;
        }
        case 'block': // H3: буквенные блоки D/J/S/H/F
            o.h = unit * (raw.height || 1);
            if (raw.letter) { o.letter = raw.letter; o.h = unit * (BLOCK_LETTERS[raw.letter] || 1); }
            break;
        case 'portal': o.mode = raw.mode || 'cube'; o.speed = raw.speed || null; o.h = unit * 3; break;
        case 'slope':
            o.implemented = true;
            o.dir = raw.dir === 'down' ? 'down' : 'up';
            o.h = unit * (raw.height || 1);
            o.w = unit;
            break;
        case 'spike_small':
            o.implemented = true;
            o.w = unit * 0.5;
            o.h = unit * 0.5;
            break;
        case 'orb': o.color = raw.color || 'yellow'; o.w = o.h = unit * 0.6; break;
        case 'pad':
            o.implemented = true;
            o.color = raw.color || 'yellow';
            o.w = unit;
            o.h = unit * 0.2;
            o._used = false;
            break;
        case 'deco_block':
            o.implemented = true; // F: рисуется в 07-render, не коллизится
            o.deco = true;
            o.solid = false; o.deadly = false; // БАГ 5: явные флаги — декор никогда не убивает
            o.w = unit * (raw.w || 1);
            o.h = unit * (raw.h || 1);
            break;
        case 'coin':
            o.id = (raw.id === undefined || raw.id === null) ? 1 : raw.id;
            o.artId = (raw.artId === undefined || raw.artId === null) ? 1 : raw.artId;
            o.w = o.h = unit * 0.6;
            break;
        case 'relic': o.id = (raw.id === undefined ? null : raw.id); o.w = o.h = unit * 0.6; break;
        case 'trigger': // I1 (не препятствие — checkTriggers обрабатывает его отдельно)
            o.implemented = false;
            o.action = raw.action || 'toggle';
            o.target = raw.target != null ? raw.target : 0;
            o.value = raw.value;
            o.dx = Number(raw.dx) || 0;
            o.dy = Number(raw.dy) || 0;
            o.w = o.h = unit * 0.4;
            o._fired = false;
            break;
        case 'gravity':
            o.toBeat = Number(raw.toBeat) || (raw.beat + 4);
            o.dir = raw.dir === -1 ? -1 : 1;
            o.ease = Math.max(0.05, Number(raw.ease) || 0.2);
            o.x = raw.beat * ppb;
            o.w = (o.toBeat - raw.beat) * ppb;
            o.yTop = Number(raw.yTop) || 0;
            o.yBottom = Number(raw.yBottom) || (window.innerHeight - CONFIG.groundHeight);
            o.h = o.yBottom - o.yTop;
            break;
        // F: типы, которые уже обещает редактор.
        case 'secret':
            o.implemented = true; // подбирается в checkCollisions как collectible
            o.w = o.h = unit * 0.8;
            break;
        case 'blindZone':
            o.implemented = false;
            o.toBeat = Number(raw.toBeat) || (raw.beat + 8);
            o.opacity = Math.min(1, Math.max(0, Number(raw.opacity) || 0.85));
            o.w = (o.toBeat - raw.beat) * ppb;
            break;
        // БАГ 3: новые типы из палитры редактора. Раньше попадали в default →
        // implemented=false и console.warn, поэтому ставились, но не появлялись.
        case 'gear': { // шестерня: круглая коллизия как у пилы, но крупнее
            o.radius = unit * (Number(raw.r) || 2);
            o.w = o.h = o.radius * 2;
            o.rotSpeed = Number(raw.rotSpeed) || 1.4;
            o.rot = 0;
            break;
        }
        case 'chain_saw': { // цепь от потолка + пила на конце, качание по синусу
            o.radius = unit * (Number(raw.r) || 0.9);
            o.w = o.h = o.radius * 2;
            o.swingAmp = Number(raw.swingAmp) || 40;
            o.swingSpeed = Number(raw.swingSpeed) || 2;
            o.rot = 0;
            break;
        }
        case 'chain_block': { // цепь + блок с шипом снизу, то же качание
            o.w = unit * (Number(raw.w) || 1);
            o.h = unit * (Number(raw.h) || 1);
            o.swingAmp = Number(raw.swingAmp) || 40;
            o.swingSpeed = Number(raw.swingSpeed) || 2;
            break;
        }
        case 'enemy': { // враг на ножке, hp:1, сбивается прыжком сверху
            o.w = unit * 0.9; o.h = unit * 1.3;
            o.hp = Math.max(1, Number(raw.hp) || 1);
            o.alive = true;
            break;
        }
        case 'spike_carpet': { // сплошные шипы от fromBeat до toBeat по низу
            o.implemented = true;
            const fb = Number(raw.fromBeat !== undefined ? raw.fromBeat : raw.beat);
            const tb = Number(raw.toBeat !== undefined ? raw.toBeat : fb + 2);
            o.beat = fb; o.fromBeat = fb; o.toBeat = Math.max(tb, fb + 0.5);
            o.x = fb * ppb;
            o.w = (o.toBeat - fb) * ppb;
            o.h = unit * 0.5;
            break;
        }
        case 'arrow_block': { // блок с остриём в одну из 4 сторон
            o.implemented = true;
            o.w = unit; o.h = unit;
            o.dir = raw.dir === 'down' || raw.dir === 'left' || raw.dir === 'right' ? raw.dir : 'up';
            break;
        }
        case 'prefab_stairs': case 'prefab_terrace': case 'prefab_well': {
            // Префаб уже разворачивается в platform в e2PlaceAt; если объект попал
            // сюда (импорт/старый уровень), расширяем его в те же платформы.
            o.implemented = false; // сам контейнер не материальный
            o.w = unit * 5; o.h = unit * 8;
            break;
        }
        case 'boss':
            o.implemented = false;
            o.bars = Math.max(1, Number(raw.bars) || 8);
            o.hp = Math.max(1, Number(raw.hp) || 12);
            o.w = (o.bars || 8) * ppb; o.h = unit * 4;
            break;
        case 'weather':
            o.implemented = false;
            o.kind = raw.kind || 'rain';
            o.w = unit * 2; o.h = unit * 4;
            break;
        default: o.implemented = false; console.warn('[Level] неизвестный тип:', raw.type);
    }
    // G3: переносим редакторские атрибуты в рантайм-объект
    if (Number.isFinite(raw.z)) o.z = raw.z;
    if (raw.groupId != null) o.groupId = Number(raw.groupId) || 0; // I2
    if (raw.layer != null) { o.layer = Number(raw.layer) || 0; o.z = o.layer; }
    if (Number.isFinite(raw.rotation)) o.rotation = raw.rotation;
    if (raw.color && raw.type !== 'orb') o.color = raw.color;
    if (raw.id !== undefined) o.id = raw.id; // I1: target-объекты по id
    // ПЛАН 4, ШАГ 3: пространственный индекс по X (один раз при загрузке уровня).
    // Коллизии ищут только объекты в окне [x-range], а не весь уровень.
    o._minX = o.x - (o.hitPadX || 4);
    o._maxX = o.x + o.w + (o.hitPadX || 4);
    return o;
}
function buildLevel(data) {
    clearDeathMarks(); // #7: смена уровня — полная очистка
    const objects = (data.objects || []).map(normalizeObject);
    // D3: вместо разбросанных декоративных блоков («буквы») — бусты-орбы.
    // Орбы полезны (ускоряют/подбрасывают), в отличие от мёртвого декора.
    const maxBeat = Math.floor(objects.length ? Math.max(...objects.map(o => o.beat)) + 8 : 96);
    const deco = [];
    const ORB_COLORS = ['yellow','blue','red'];
    for (let b = 1; b < maxBeat; b += 2) {
        deco.push(normalizeObject({ type:'orb', beat:b, color:ORB_COLORS[b % 3], v: 6 + (b % 3), y: 100 + (b % 4) * 25 }));
        if (b % 4 === 0) deco.push(normalizeObject({ type:'orb', beat:b + 0.5, color:'dash', v: 2 + (b % 3), y: 80 }));
    }
    objects.push(...deco);
    const lastX = objects.length ? Math.max(...objects.map(o => o.x + o.w)) : 0;
    return { objects, length: lastX + 400 };
}
({ objects: level, length: levelLength } = buildLevel(currentLevelData));

// ---------- G1: Checkpoints ----------
function buildCheckpoints() {
    // Чекпоинты задаются в битах. Из данных уровня берём currentLevelData.checkpoints,
    // иначе ставим авто-чекпоинты каждые CHECKPOINT_EVERY битов (кроме нуля).
    const fromData = Array.isArray(currentLevelData.checkpoints)
        ? currentLevelData.checkpoints.map(Number).filter(n => Number.isFinite(n) && n > 0)
        : [];
    const lastBeat = Math.floor(levelLength / CONFIG.pixelsPerBeat);
    let beats = fromData.length ? fromData.slice() : [];
    if (!fromData.length) {
        for (let b = CHECKPOINT_EVERY; b < lastBeat; b += CHECKPOINT_EVERY) beats.push(b);
        // K4: авто-чекпоинт на 1 бит после смены режима/скорости (как в оригинале)
        for (const o of level) {
            if (o.type !== 'portal') continue;
            if (!o.mode && !o.speed) continue;
            const cb = Math.ceil(o.beat) + 1;
            if (cb > 0 && cb < lastBeat) beats.push(cb);
        }
    }
    beats = [...new Set(beats)].filter(b => b > 0 && b < lastBeat).sort((a, b) => a - b);
    checkpoints = beats;
    reachedCheckpoint = -1;
    respawnBeat = 0;
    respawnSnapshot = null;
    updatePracticeUI();
}
function updatePracticeUI() {
    if (!practiceStateEl) return;
    practiceStateEl.textContent = practiceMode ? 'вкл' : 'выкл';
    practiceStateEl.style.color = practiceMode ? '#a78bfa' : '';
    practiceRow.classList.toggle('active', practiceMode);
    cpCountEl.textContent = !practiceMode ? '—' : (checkpoints.length ? String(Math.max(0, reachedCheckpoint + 1)) + '/' + checkpoints.length : '0');
    if (practiceDeathsEl) practiceDeathsEl.textContent = String(deathsInPractice);
}
function snapshotMode() {
    return { mode: player.mode, gravityDir: player.gravityDir };
}
// Возвращает индекс последнего пройденного чекпоинта для заданного бита
function checkpointIndexAtBeat(beat) {
    let idx = -1;
    for (let i = 0; i < checkpoints.length; i++) {
        if (checkpoints[i] <= beat + 1e-6) idx = i; else break;
    }
    return idx;
}
// Возвращает множитель скорости на момент бита (для чекпоинтов)
function speedAtBeat(beat) {
    let mul = 1;
    for (const obj of level) {
        if (obj.type === 'portal' && obj.speed && obj.beat <= beat + 1e-6) {
            const step = SPEED_STEPS.find(s => s.name === obj.speed);
            if (step) mul = step.mul;
        }
    }
    return mul;
}
// Восстанавливает состояние игрока на момент чекпоинта из objects(level)
function modeAtBeat(beat) {
    let mode = 'cube';
    for (const obj of level) {
        if (obj.type === 'portal' && obj.beat <= beat + 1e-6) mode = obj.mode;
    }
    return mode;
}
buildCheckpoints();

// ---------- Player ----------
let player = {
    x: 0, y: 0, vy: 0,
    w: CONFIG.playerSize, h: CONFIG.playerSize,
    mode: 'cube', gravityDir: 1, gravityTarget: 1, holding: false,
    grounded: true, alive: true, dual: false, // K1
    // Audit fix C: объявлены сразу, а не только в resetPlayer
    invulnUntil: 0, slowUntil: 0, slowCharged: false,
    activeBuffs: newBuffs(),
    trail: [], rotation: 0, visualRotation: 0, comboJumps: 0,
    snakeTrail: [], // Skin Rush ship: сегменты «змеи» за ракетой
    // P0: состояние новых режимов
    holdStart: 0, waveElapsed: 0, spiderLock: 0, mini: false,
    coyoteUntil: 0, // Этап B2: «coyote time» — прыжок сразу после схода с полки.
    modeTransition: 0, // ПЛАН 7 / этап 8: визуальный вход в режим (0.25 с).
};
let cameraX = -window.innerWidth * 0.3;
// Этап A2: вертикальная камера (аналог cameraX). Declared here, used in 07-render.
let cameraY = 0;
const worldPx = () => CONFIG.worldBlocksHigh * CONFIG.blockUnit;
const visiblePx = () => window.innerHeight - CONFIG.groundHeight;
const worldScale = () => Math.min(1, visiblePx() / worldPx());

function getCeilingHeight() {
    // Было: (window.innerHeight - CONFIG.groundHeight) * 0.85 — зависел от окна.
    // Стало: фиксированная сетка блоков, одинаковая на телефоне и мониторе.
    return worldPx();
}
function updateGravityIndicator() {
    gravityIndicatorEl.classList.toggle('flipped', player.gravityDir <= -0.5);
}
// ---------- Locations (Фаза C) ----------
function darkenColor(hex, factor) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const r = Math.round(((n >> 16) & 255) * factor);
    const g = Math.round(((n >> 8) & 255) * factor);
    const b = Math.round((n & 255) * factor);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
// F3: осветлить цвет на amount (0..1) — реакция неба/земли на bass/mid
function brighten(hex, amount) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const ch = (v) => Math.round(v + (255 - v) * Math.max(0, Math.min(1, amount)));
    const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
// Неоновый стиль: пульсирующая яркость по биту + однотонная подсветка линий.
// value 0..1 (beatPulse/bass), base — базовый RGB-кортеж.
function neonAlpha(pulse, base) {
    return Math.min(1, base + pulse * 0.45);
}
function neonLine(ctx, color, pulse, lineWidth) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.shadowBlur = glowEnabled ? (8 + pulse * 14) : 0;
    ctx.shadowColor = color;
}
function getLocationForBeat(beat) {
    const locs = (currentLevelData.locations && currentLevelData.locations.length)
        ? currentLevelData.locations : LOCATION_PRESETS;
    let current = locs[0] || DEFAULT_LOCATION;
    for (const l of locs) { if (beat >= l.fromBeat) current = l; else break; }
    return current;
}
function getLocationForX(x) {
    return getLocationForBeat(x / CONFIG.pixelsPerBeat);
}
let currentLocationName = null;
let bannerHideAt = 0; // по времени AudioContext, без setTimeout
function showLocationBanner(loc) {
    // Блок A: названия карт/локаций на экране убраны полностью.
    // ПЛАН 8 / этап 6: вместо баннера — тематическая окраска HUD под локацию.
    // Все 5 элементов HUD (рамка, пауза/настройки/звук, ромб режима, бит) берут
    // цвета из CSS-переменных, которые выставляются здесь один раз на смену локации.
    // Игровая логика/хитбоксы не затрагиваются.
    const root = document.documentElement;
    if (loc && root && root.style) {
        root.style.setProperty('--loc-accent', loc.accent || '#e8c9a0');
        root.style.setProperty('--loc-sky', loc.skyTop || '#3a2a1a');
        root.style.setProperty('--loc-ground', loc.groundColor || '#8a6a3a');
        // «Горячий» цвет для градиента: осветлённый акцент или дефолт.
        root.style.setProperty('--loc-hot', brighten(loc.accent || '#e8c9a0', 0.45));
    }
    return;
}
function updateCurrentLocation() {
    const loc = getLocationForX(player.x);
    if (loc.name !== currentLocationName) {
        currentLocationName = loc.name;
        if (isRunning && player.x > 0) showLocationBanner(loc);
    }
    return loc;
}

function updateModeIndicator(mode) {
    const data = {
        cube:   { ico: 'i-chip',   name: 'КУБ',      color: '#0ff' },
        ship:   { ico: 'i-bolt',   name: 'РАКЕТА',   color: '#f0f' },
        ball:   { ico: 'i-target', name: 'ШАР',      color: '#ff0' },
        ufo:    { ico: 'i-sound',  name: 'НЛО',      color: '#f80' },
        wave:   { ico: 'i-wave',   name: 'ВОЛНА',    color: '#ff0' },
        robot:  { ico: 'i-chip',   name: 'РОБОТ',    color: '#f55' },
        spider: { ico: 'i-grid',   name: 'ПАУК',     color: '#f55' },
        swing:  { ico: 'i-pulse',  name: 'СВИНГ',    color: '#ff0' },
    };
    const d = data[mode] || data.cube;
    // Название героя пишем внутри ромба: КУБ / РАКЕТА / КОРАБЛЬ (и остальные режимы)
    const labelEl = modeIndicatorEl.querySelector('#mode-icon-label');
    if (labelEl) labelEl.textContent = d.name + (player.mini ? ' · MINI' : ''); // G7
    // Подсвечиваем ромб цветом текущего режима (рамка / свечение / фон)
    modeIndicatorEl.style.color = d.color;
    const diamond = modeIndicatorEl.querySelector('.mode-diamond');
    if (diamond) {
        diamond.style.borderColor = d.color;
        diamond.style.background = d.color + '1f';
        diamond.style.boxShadow = `0 0 14px ${d.color}, inset 0 0 12px ${d.color}33`;
    }
    modeEl.textContent = mode;
}
// G7: mini/full — изменение размера хитбокса (не режим).
function applyPlayerSize(mini) {
    player.mini = !!mini;
    const s = CONFIG.playerSize * (mini ? CONFIG.miniScale : 1);
    player.w = s; player.h = s;
    if (typeof updateModeIndicator === 'function') updateModeIndicator(player.mode);
}
function setMode(newMode) {
    if (newMode === 'mini' || newMode === 'full') { applyPlayerSize(newMode === 'mini'); return; }
    if (player.mode === newMode) return;
    player.mode = newMode;
    player.modeTransition = 1; // ПЛАН 7 / этап 8: плавный вход 0.25 с (визуал)
    player.vy = 0;
    player.gravityDir = 1;
    player.gravityTarget = 1;
    player.holding = false;
    player.grounded = newMode !== 'ship' && newMode !== 'ufo' && newMode !== 'wave' && newMode !== 'swing' && newMode !== 'robot';
    player.trail.length = 0;
    player.snakeTrail.length = 0;
    player.rotation = 0;
    // P0: состояние новых режимов
    player.holdStart = 0;        // robot — начало удержания
    player.waveBase = null;      // wave — база Y для детерминированной траектории
    player.waveElapsed = 0;      // wave — время в режиме
    player.spiderLock = 0;       // spider — кулдаун телепорта
    updateGravityIndicator();
    music.sfx('mode');
    const gy = window.innerHeight - CONFIG.groundHeight;
    explode(player.x - cameraX, gy - player.y - player.h / 2, '#f0f', 20);
    screenShake = Math.max(screenShake, 8);
    updateModeIndicator(newMode);
}
function flipGravity() {
    player.gravityTarget = -player.gravityTarget;
    player.gravityDir = player.gravityTarget;
    updateGravityIndicator();
    music.sfx('jump');
}
function resetPlayer(fromBeat = 0, snapshot = null) {
    // Чек-лист: при retry все pad._used сброшены
    for (const obj of level) { if (obj.type === 'pad') obj._used = false; if (obj.type === 'trigger') obj._fired = false; } // I1
    // Audit fix D: CHIP-разрушенные блоки восстанавливаются при рестарте
    for (const obj of level) if (obj.type === 'block') obj.implemented = true;
    player.x = (fromBeat || 0) * CONFIG.pixelsPerBeat;
    player.y = 0; player.vy = 0;
    const snap = snapshot || (fromBeat > 0 ? { mode: modeAtBeat(fromBeat), gravityDir: 1 } : null);
    player.mode = snap ? snap.mode : 'cube';
    player.gravityDir = snap ? snap.gravityDir : 1;
    player.gravityTarget = player.gravityDir;
    // Рестарт с чекпоинта: 2 с неуязвимости, чтобы не умереть сразу в той же точке.
    player.invulnUntil = (fromBeat > 0 && music.ctx)
        ? music.ctx.currentTime + 2
        : 0;
    player.slowUntil = 0;
    player.slowCharged = false;
    // #9: баффы сохраняются при респавне с чекпоинта, сбрасываются при новом забеге
    if (!fromBeat && !snapshot) { player.activeBuffs = newBuffs(); updateBuffBar(); }
    player.holding = false;
    player.comboJumps = 0;
    player.grounded = player.mode !== 'ship' && player.mode !== 'ufo' && player.mode !== 'wave' && player.mode !== 'swing' && player.mode !== 'robot';
    player.holdStart = 0;
    player.waveElapsed = 0;
    player.spiderLock = 0;
    applyPlayerSize(false);
    player.dual = false; // K1
    player.alive = true;
    player.trail.length = 0;
    player.snakeTrail.length = 0;
    player.rotation = 0;
    player.visualRotation = 0;
    screenShake = 0;
    cameraX = player.x - window.innerWidth * 0.3;
    cameraY = 0; // Этап A2: сброс вертикальной камеры на рестарте
    collectedCoins.clear(); collectedOrbs.clear();
    coinsCollected = 0; coinsEl.textContent = '0';
    relicCombo = 0;
    if (relicComboEl) relicComboEl.textContent = '0';
    collectedSecrets.clear();
    bossState = null; // #12: полный сброс босса при рестарте уровня
    voiceNotes.forEach(n => n.played = false); // #18: комменты играют заново после рестарта
    if (secretsEl) {
        const total = (currentLevelData.objects || []).filter(o => o.type === 'secret').length;
        secretsEl.textContent = '0/' + total;
    }
    currentLocationName = null;
    bannerHideAt = 0;
    updateCurrentLocation();
    updateGravityIndicator();
    updateModeIndicator(player.mode);
    // В practice восстанавливаем индекс чекпоинта, чтобы не пересчитывать пройденное заново
    if (practiceMode && fromBeat > 0) {
        const idx = checkpointIndexAtBeat(fromBeat);
        reachedCheckpoint = idx;
        respawnBeat = checkpoints[idx] || 0;
        respawnSnapshot = snapshotMode();
    }
}
function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();
updateModeIndicator('cube');
