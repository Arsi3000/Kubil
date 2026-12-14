'use strict';

// ============================================================
//  ПЛАН 6 / Этап 1: кэш статики (сетка, градиенты, видимые объекты)
//  Всё, что не меняется между кадрами, собирается один раз и пересоздаётся
//  только при смене размера окна или палитры локации.
// ============================================================
const _bgCache = { key: '', grid: [], sky: [], floor: [], glow: null, vig: null };
// ПЛАН 7 / этап 3: bloom рисуется через офскрин 1/4 размера — площадь blur
// в 16 раз меньше, чем фильтр по всему кадру (было ~39 мс за кадр).
const _bloomBuf = { canvas: null, ctx: null, w: 0, h: 0 };
// ПЛАН 7 / этап 3: офскрин-слой world. Весь кадр рисуется сюда, затем
// одним drawImage компонуется на экран. Bloom берёт источник из world,
// а не из main canvas — это убирает дорогое чтение GPU-кадра (getImageData).
const _layers = { enabled: true, canvas: null, ctx: null, w: 0, h: 0, main: null };
function _worldTarget(w, h) {
    const dpr = window.devicePixelRatio || 1;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (!_layers.canvas || _layers.canvas.width !== pw || _layers.canvas.height !== ph) {
        const c = document.createElement('canvas');
        c.width = pw; c.height = ph;
        const lc = c.getContext('2d');
        lc.setTransform(dpr, 0, 0, dpr, 0, 0);
        _layers.canvas = c; _layers.ctx = lc;
        _layers.w = w; _layers.h = h; _layers.dpr = dpr;
        if (typeof installGlowOverride === 'function') installGlowOverride(lc);
    }
    return _layers;
}
// ПЛАН 7 / этап 4: статичный fx-слой (виньетка + scanlines). Пересоздаётся
// только при смене размера, поэтому в кадре — один drawImage, без пересчёта.
const _postBuf = { canvas: null, ctx: null, w: 0, h: 0, dpr: 0 };
function _postTarget(w, h) {
    const dpr = window.devicePixelRatio || 1;
    if (!_postBuf.canvas || _postBuf.w !== w || _postBuf.h !== h || _postBuf.dpr !== dpr) {
        const c = document.createElement('canvas');
        c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
        const pc = c.getContext('2d');
        pc.setTransform(dpr, 0, 0, dpr, 0, 0);
        // Виньетка — мягкое затемнение краёв (рисуется один раз).
        const vg = pc.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.25,
                                           w / 2, h * 0.5, Math.max(w, h) * 0.72);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.38)');
        pc.fillStyle = vg; pc.fillRect(0, 0, w, h);
        // Scanlines — статичный паттерн 1×3 px через заливку full-canvas один раз.
        pc.fillStyle = 'rgba(0,0,0,0.055)';
        for (let y = 0; y < h; y += 3) pc.fillRect(0, y, w, 1);
        _postBuf.canvas = c; _postBuf.ctx = pc;
        _postBuf.w = w; _postBuf.h = h; _postBuf.dpr = dpr;
    }
    return _postBuf;
}
function _bloomTarget(w, h) {
    const bw = Math.max(1, Math.ceil(w / 4)), bh = Math.max(1, Math.ceil(h / 4));
    if (!_bloomBuf.canvas || _bloomBuf.w !== bw || _bloomBuf.h !== bh) {
        const c = document.createElement('canvas');
        c.width = bw; c.height = bh;
        _bloomBuf.canvas = c; _bloomBuf.ctx = c.getContext('2d');
        _bloomBuf.w = bw; _bloomBuf.h = bh;
    }
    return _bloomBuf;
}
const _BG_BUCKETS = 12;
function _bgBucket(v) {
    return Math.max(0, Math.min(_BG_BUCKETS - 1, Math.round((v || 0) * (_BG_BUCKETS - 1))));
}
// Один офскрин-слой сетки: тайл step×step с одним квадратом, размноженный
// по всей области. Тайл периодичен — сдвиг по параллаксу не даёт скачка на wrap.
// В кадре остаётся только drawImage.
function _makeGridLayer(w, h, step, size, layer, color) {
    const S = Math.max(8, Math.round(step));
    const tile = document.createElement('canvas');
    tile.width = tile.height = S;
    const t = tile.getContext('2d');
    const r = (Math.sin(S * 0.031 + S * 0.017 + layer) * 0.5 + 0.5);
    if (r >= 0.42) {
        t.fillStyle = color;
        const sz = size * (0.6 + r * 0.6);
        const ox = (layer * 13) % S, oy = (layer * 37) % S;
        for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) t.fillRect(ox + dx, oy + dy, sz, sz);
    }
    const c = document.createElement('canvas');
    c.width = Math.ceil(w + S); c.height = Math.ceil(h + S);
    const g = c.getContext('2d');
    g.fillStyle = g.createPattern(tile, 'repeat');
    g.fillRect(0, 0, c.width, c.height);
    return c;
}
function ensureBgCache(w, h, groundY, skyTop, skyBottom, groundColor, accent) {
    const key = [w | 0, h | 0, groundY | 0, skyTop, skyBottom, groundColor, accent].join('|');
    if (_bgCache.key === key) return _bgCache;
    _bgCache.key = key;
    const sizes = [70, 42, 14];
    _bgCache.grid = [];
    for (let layer = 0; layer < 3; layer++) {
        const step = sizes[layer] * 2.6;
        const layerCanvas = _makeGridLayer(w, groundY, step, sizes[layer], layer,
            darkenColor(accent, .72 - layer * .08));
        _bgCache.grid.push(layerCanvas);
    }
    const glow = ctx.createRadialGradient(w / 2, groundY * 0.55, 0, w / 2, groundY * 0.55, Math.max(w, groundY) * 0.7);
    glow.addColorStop(0, accent + '18'); glow.addColorStop(1, '#0000');
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .25, w / 2, h / 2, Math.max(w, h) * .72);
    vig.addColorStop(0, '#0000'); vig.addColorStop(1, '#0009');
    _bgCache.glow = glow; _bgCache.vig = vig;
    // Градиенты неба и пола по корзинам bass/mid — объекты создаются один раз.
    _bgCache.sky = []; _bgCache.floor = [];
    for (let b = 0; b < _BG_BUCKETS; b++) {
        const v = b / (_BG_BUCKETS - 1);
        const s = ctx.createLinearGradient(0, 0, 0, groundY);
        s.addColorStop(0, brighten(skyTop, v * 0.35));
        s.addColorStop(1, brighten(skyBottom, v * 0.25));
        _bgCache.sky.push(s);
        const f = ctx.createLinearGradient(0, groundY, 0, h);
        f.addColorStop(0, brighten(groundColor, 0.25 + v * 0.35));
        f.addColorStop(0.12, darkenColor(groundColor, 0.55));
        f.addColorStop(1, '#05060a');
        _bgCache.floor.push(f);
    }
    return _bgCache;
}
// Индекс видимых объектов для рендера. В отличие от XIndex коллизий, включает
// и не-материальные объекты (deco_block и т.п.), которые всё равно рисует рендер.
let _rxSrc = null, _rxArr = null, _rxLen = -1, _rxMaxW = 0;
function renderVisibleObjects(camX, w) {
    if (_rxSrc !== level || _rxLen !== level.length) {
        _rxSrc = level; _rxLen = level.length;
        // Индекс по X пересобирается только при смене уровня.
        _rxArr = level.slice().sort((a, b) => (a._minX !== undefined ? a._minX : a.x || 0) - (b._minX !== undefined ? b._minX : b.x || 0));
        _rxMaxW = _rxArr.reduce((m, o) => Math.max(m, o.w || 0), 0);
    }
    const lo = camX - 200, hi = camX + w + 100;
    const target = lo - _rxMaxW;
    let a = 0, b = _rxArr.length;
    while (a < b) {
        const m = (a + b) >> 1;
        const v = _rxArr[m]._minX !== undefined ? _rxArr[m]._minX : (_rxArr[m].x || 0);
        if (v < target) a = m + 1; else b = m;
    }
    // Собираем только видимые объекты (обычно десятки) и сортируем их по Z.
    // Полного прохода по level каждый кадр больше нет.
    const out = [];
    for (let i = a; i < _rxArr.length; i++) {
        const o = _rxArr[i];
        const mn = o._minX !== undefined ? o._minX : (o.x || 0);
        if (mn > hi) break;
        const mx = o._maxX !== undefined ? o._maxX : (o.x + (o.w || 0));
        if (mx < lo) continue;
        out.push(o);
    }
    out.sort((p, q) => (objZ(p) - objZ(q)) || ((p.uid || 0) - (q.uid || 0)));
    return out;
}

// ============================================================
//  Render
// ============================================================
function render() {
    // ПЛАН 6 / Этап 2: глоу-оверрайд может быть не установлен, если ctx
    // создаётся позже загрузки модуля. Ставим один раз лениво.
    if (typeof installGlowOverride === 'function' && !ctx.__glowHooked) installGlowOverride(ctx);
    const w = window.innerWidth, h = window.innerHeight;
    // ПЛАН 7 / этап 3: включаем послойную отрисовку. Весь код ниже работает
    // с офскрин-слоем world; на экран он попадёт одним проходом в конце.
    const layered = _layers.enabled === true && w > 0 && h > 0;
    if (layered) {
        const L = _worldTarget(w, h);
        L.main = ctx;
        ctx = L.ctx;
    }
    // Этап A2: вертикальная камера. camY — мировой Y нижней границы видимой области.
    // Все игровые объекты сдвигаются на +camY по экрану; фон (параллакс) — слабее.
    const camY = (isRunning || paused) ? cameraY : 0;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    // K5: тряска камеры (можно выключить в настройках)
    if (screenShake > 0 && cameraShakeEnabled) {
        ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }
    const groundY = h - CONFIG.groundHeight;

    // F3/K5: единый замер спектра за кадр + лёгкий zoom на бит
    const fx = (isRunning && !paused) ? music.getIntensity() : { bass: 0, mid: 0, high: 0, beatPulse: 0 };
    if (fx.beatPulse > 0.001 && cameraZoomEnabled) {
        const zoom = 1 + 0.02 * fx.beatPulse;
        ctx.translate(w / 2, h / 2); ctx.scale(zoom, zoom); ctx.translate(-w / 2, -h / 2);
    }

    // Фон и земля по палитре текущей локации (Фаза C)
    const loc = (isRunning || paused)
        ? getLocationForX(player.x)
        : (currentLevelData.locations ? currentLevelData.locations[0] : DEFAULT_LOCATION);
    const skyTop = loc.skyTop || DEFAULT_LOCATION.skyTop;
    const skyBottom = loc.skyBottom || DEFAULT_LOCATION.skyBottom;
    const groundColor = loc.groundColor || DEFAULT_LOCATION.groundColor;
    const accent = loc.accent || DEFAULT_LOCATION.accent;

    const cache = ensureBgCache(w, h, groundY, skyTop, skyBottom, groundColor, accent);
    ctx.fillStyle = cache.sky[_bgBucket(fx.bass)];
    ctx.fillRect(0, 0, w, groundY);

    // ПЛАН 6 / этап 4а: фото-фон (дуотон в палитру локации, параллакс 0.08 —
    // ПЛАН 7 / этап 8: дальний слой; ближний дают процедурные слои .12/.26).
    // Без загруженной пластины — procedural fallback (оригинальный градиент).
    if (typeof drawPhotoBackdrop === 'function') {
        drawPhotoBackdrop(ctx, w, groundY, cameraX, camY, loc, (music.ctx ? music.ctx.currentTime * 1000 : 0));
    }

    // Неоновые «звёзды» / частицы пыли в небе
    ctx.fillStyle = accent;
    for (let i = 0; i < 26; i++) {
        const seedX = ((i * 173) % 1000) / 1000;
        const seedY = ((i * 331) % 1000) / 1000;
        const sx = ((seedX * w - cameraX * 0.08) % w + w) % w;
        // Этап A2: параллакс по Y (фон двигается слабее игрового мира).
        const sy = ((seedY * groundY * 0.8 + camY * 0.4) % (groundY * 0.8) + groundY * 0.8) % (groundY * 0.8);
        const a = 0.08 + 0.18 * (0.5 + 0.5 * Math.sin((music.getBeatFloat() || 0) + i));
        ctx.globalAlpha = a;
        ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    // ПЛАН 6 / этап 1: сетка запечена в 3 офскрин-слоя; в кадре — 3 drawImage.
    // При активном фото-фоне сетку НЕ рисуем: она перекрывает фактуру и
    // превращает фотографию в серую муть (проверено на скриншотах).
    ctx.shadowBlur = 0;
    const _photoBgOn = (typeof photoBackdropActive === 'function') && photoBackdropActive();
    for (let layer = 0; layer < 3 && !_photoBgOn; layer++) {
        const par = [.04, .12, .26][layer];
        const step = [70, 42, 14][layer] * 2.6;
        const off = Math.round(-(cameraX * par) % step);
        const yoff = Math.round(camY * par * 0.5);
        ctx.globalAlpha = 0.18 + layer * 0.06 + fx.bass * 0.08;
        ctx.drawImage(cache.grid[layer], off, yoff);
    }
    ctx.globalAlpha = 1;
    ctx.globalAlpha = 1;
    ctx.fillStyle = cache.glow; ctx.fillRect(0, 0, w, groundY);
    ctx.fillStyle = cache.vig; ctx.fillRect(0, 0, w, h);

    // Неоновый пол: градиент + светящаяся кромка
    ctx.fillStyle = cache.floor[_bgBucket(fx.mid)];
    ctx.fillRect(0, groundY, w, CONFIG.groundHeight);
    // ПЛАН 6 / этап 6: отражение на полу (поверхность, а не плоский градиент).
    if (typeof drawFloorReflection === 'function')
        drawFloorReflection(ctx, w, groundY, CONFIG.groundHeight, accent, fx);
    ctx.fillStyle = accent;
    ctx.globalAlpha = neonAlpha(fx.beatPulse, 0.55);
    neonLine(ctx, accent, fx.beatPulse, 3);
    ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(w, groundY); ctx.stroke();
    ctx.shadowBlur = 0;
    // F3: искры на потолке по high
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.5;
    ctx.globalAlpha = Math.min(0.8, fx.high * 0.8);
    for (let i = 0; i < 12; i++) {
        const sx = ((i * 137 - cameraX * 0.3) % w + w) % w;
        ctx.fillRect(sx, groundY - 8 - (i % 3) * 4, 3, 3);
    }
    ctx.globalAlpha = 1;

    // Процедурные decoration (силуэты зданий/ящиков) по сетке локации
    const decSeed = (loc.name || '').length * 17;
    const decSpacing = 3; // каждые 3 бита
    const firstDec = Math.max(0, Math.floor(cameraX / (CONFIG.pixelsPerBeat * decSpacing)));
    const lastDec  = Math.ceil((cameraX + w) / (CONFIG.pixelsPerBeat * decSpacing));
    for (let d = firstDec; d <= lastDec && !_photoBgOn; d++) {
        const bx = d * CONFIG.pixelsPerBeat * decSpacing - cameraX;
        const r = (Math.sin(d * 12.9898 + decSeed) * 43758.5453) % 1;
        const height = 30 + Math.abs(r) * 90;
        const bw = 40 + Math.abs(Math.cos(d * 7.1 + decSeed)) * 70;
        ctx.fillStyle = darkenColor(groundColor, 0.55);
        ctx.fillRect(bx, groundY - height, bw, height);
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.25;
        for (let wy = groundY - height + 8; wy < groundY - 6; wy += 14) {
            for (let wx = bx + 6; wx < bx + bw - 6; wx += 14) {
                if (((wx + wy + d) | 0) % 3 === 0) ctx.fillRect(wx, wy, 4, 6);
            }
        }
        ctx.globalAlpha = 1;
    }

    const ppb = CONFIG.pixelsPerBeat;
    const firstBeat = Math.max(0, Math.floor(cameraX / ppb));
    const lastBeat  = Math.ceil((cameraX + w) / ppb);
    ctx.lineWidth = 1;
    // Неоновая сетка: яркие целые биты, тусклые дроби, свечение по биту
    const gridPulse = fx.beatPulse;
    // При фото-фоне сетка по битам режет фактуру: на снимках она читается
    // как швы тайла. Оставляем её еле заметной — ритм виден, картинка цела.
    const gridK = _photoBgOn ? 0.16 : 1;
    const gridStrong = accent + Math.round(neonAlpha(gridPulse, 0.22 * gridK) * 255).toString(16).padStart(2, '0');
    const gridWeak = accent + Math.round(neonAlpha(gridPulse, 0.07 * gridK) * 255).toString(16).padStart(2, '0');
    // При фото-фоне вертикальные линии не рисуем вовсе: на снимке они
    // читаются как швы и режут фактуру. Ритм остаётся в пульсации и объектах.
    for (let b = firstBeat; b <= lastBeat && !_photoBgOn; b++) {
        const sx = b * ppb - cameraX;
        const whole = Math.abs(b - Math.round(b)) < 1e-6;
        neonLine(ctx, whole ? gridStrong : gridWeak, gridPulse, whole ? 1.5 : 1);
        ctx.beginPath(); ctx.moveTo(sx, groundY); ctx.lineTo(sx, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, groundY); ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // G1: маркеры чекпоинтов в practice
    if (practiceMode && checkpoints.length) {
        for (let i = 0; i < checkpoints.length; i++) {
            const cx = checkpoints[i] * ppb - cameraX;
            if (cx < -40 || cx > w + 40) continue;
            const passed = i <= reachedCheckpoint;
            const color = passed ? '#34d399' : '#a78bfa';
            ctx.strokeStyle = color;
            ctx.globalAlpha = passed ? 0.35 : 0.65;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 6]);
            ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, groundY); ctx.stroke();
            ctx.setLineDash([]);
            // флажок
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(cx, groundY - 46);
            ctx.lineTo(cx + 18, groundY - 40);
            ctx.lineTo(cx, groundY - 34);
            ctx.closePath(); ctx.fill();
            ctx.fillRect(cx - 1, groundY - 60, 2, 14);
            ctx.globalAlpha = 1;
        }
    }

    const ceilingY = groundY - getCeilingHeight() + camY;
    neonLine(ctx, '#ff69b4', fx.beatPulse, 2);
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(0, ceilingY); ctx.lineTo(w, ceilingY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    // ПЛАН 7 / этап 4г: коридор вместо «пола и неба».
    // Потолок из блоков + вертикальные стены-секции с узкими проходами.
    // Рисуем ТОЛЬКО в процедурном режиме: поверх фото стены дали бы скачки
    // яркости по столбцам и провалили приёмку «0 вертикальных полос».
    // Физика не трогается — это чистая геометрия кадра.
    if (!_photoBgOn) {
        const seg = CONFIG.blockUnit;            // 44 px, тот же шаг, что у пола
        const ceilTop = ceilingY - seg;
        const firstC = Math.max(0, Math.floor(cameraX / seg));
        const lastC  = Math.ceil((cameraX + w) / seg);
        ctx.save();
        // Потолочные блоки: заливка + нижняя грань + двойная обводка.
        for (let c = firstC; c <= lastC; c++) {
            const bx = c * seg - cameraX;
            ctx.fillStyle = darkenColor(groundColor, 0.62);
            ctx.fillRect(bx + 1, ceilTop + 1, seg - 2, seg - 1);
            ctx.fillStyle = accent;
            ctx.globalAlpha = 0.30;
            ctx.fillRect(bx + 1, ceilingY - 4, seg - 2, 3);           // светлая кромка
            ctx.globalAlpha = 1;
            ctx.strokeStyle = accent;
            ctx.lineWidth = 1;
            ctx.strokeRect(bx + 1.5, ceilTop + 1.5, seg - 3, seg - 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.35)';
            ctx.strokeRect(bx + 3.5, ceilTop + 3.5, seg - 7, seg - 6);
        }
        // Вертикальные стены-секции: узкие проходы через каждые 8 блоков.
        const wallStep = seg * 8;
        const firstW = Math.max(0, Math.floor(cameraX / wallStep));
        const lastW  = Math.ceil((cameraX + w) / wallStep);
        for (let s = firstW; s <= lastW; s++) {
            const wx = s * wallStep - cameraX + seg;
            if (wx < -seg || wx > w) continue;
            const gapTop = ceilTop + seg * 2;                        // верхний проход
            const gapBot = groundY - seg * 3;                        // нижний проход
            ctx.fillStyle = darkenColor(groundColor, 0.55);
            ctx.fillRect(wx, ceilTop, 10, gapTop - ceilTop);          // верхняя стойка
            ctx.fillRect(wx, gapBot + seg, 10, groundY - gapBot - seg); // нижняя стойка
            ctx.strokeStyle = accent;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1;
            ctx.strokeRect(wx + 0.5, ceilTop + 0.5, 9, gapTop - ceilTop - 1);
            ctx.strokeRect(wx + 0.5, gapBot + seg + 0.5, 9, groundY - gapBot - seg - 1);
            ctx.globalAlpha = 1;
        }
        ctx.restore();
        ctx.shadowBlur = 0;
    }

    // ПЛАН 6 / этап 1: только объекты в окне камеры (индекс по X), Z-порядок сохранён.
    for (const obj of renderVisibleObjects(cameraX, w)) {
        const sx = obj.x - cameraX;
        if (sx > w + 100 || sx < -200) continue;
        const sy = groundY - obj.y - obj.h + camY;
        const custom = colorHex(obj.color);
        // ПЛАН 7 / 4в: k собирается от правого фронта. Хитбоксы от k НЕ зависят.
        const frontX = w - CONFIG.buildMargin;
        const buildK = (!CONFIG.buildAnimation || typeof practiceMode !== 'undefined' && practiceMode)
            ? 1
            : Math.max(0, Math.min(1, (frontX - sx) / CONFIG.buildSpan));
        if (buildK <= 0) continue; // объект ещё не начал собираться — невидим
        const smoothK = buildK * buildK * (3 - 2 * buildK); // smoothstep

        if (obj.type === 'spike' || obj.type === 'spike_small') {
            // ПЛАН 8 / этап 0: пилот скина за флагом. Атлас рисует только картинку;
            // хитбокс и smoothK-анимация сборки остаются в legacy-ветке ниже.
            // Если скин не нарисовался — старый код работает как раньше.
            if (buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                drawObjectSkin(ctx, obj, sx, sy, obj.w, obj.h, loc && loc.name)) {
                continue;
            }
            const spikeCol = custom || '#ef4444';
            ctx.save();
            ctx.globalAlpha = 0.35 + 0.65 * smoothK;
            // Шип «вырастает» от основания: clip снизу вверх.
            ctx.beginPath();
            ctx.rect(sx - 4, obj.flip ? sy : sy + obj.h * (1 - smoothK), obj.w + 8, obj.h * smoothK);
            ctx.clip();
            // ПЛАН 7 / 4б: градиент шипа #2a0a10 у основания → #ffe14d у вершины.
            const sg = obj.flip
                ? ctx.createLinearGradient(0, sy + obj.h, 0, sy)
                : ctx.createLinearGradient(0, sy, 0, sy + obj.h);
            sg.addColorStop(0, '#2a0a10');
            sg.addColorStop(1, '#ffe14d');
            ctx.fillStyle = sg;
            neonLine(ctx, accent || brighten(spikeCol, 0.6), fx.beatPulse, 2);
            ctx.beginPath();
            if (obj.flip) {
                ctx.moveTo(sx + obj.w / 2, sy + obj.h);
                ctx.lineTo(sx + obj.w, sy);
                ctx.lineTo(sx, sy);
            } else {
                ctx.moveTo(sx + obj.w / 2, sy);
                ctx.lineTo(sx + obj.w, sy + obj.h);
                ctx.lineTo(sx, sy + obj.h);
            }
            ctx.closePath(); ctx.fill();
            // Внутренняя белая обводка 1 px (внешнюю даёт neonLine).
            ctx.strokeStyle = accent || brighten(spikeCol, 0.6); ctx.lineWidth = 2; ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1; ctx.stroke();
            ctx.shadowBlur = 0;
            if (obj.type === 'spike_chain') {
                // БАГ 4: цепь качается по биту, как chain_saw/chain_block.
                const cb = music.getBeatFloat();
                const sw = Math.sin(cb * (obj.swingSpeed || 2) * Math.PI * 2) * (obj.swingAmp || 24);
                const chainTop = camY + 8; // цепь до потолка (экранные координаты)
                ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
                ctx.beginPath(); ctx.moveTo(sx + obj.w/2 + sw, obj.flip ? sy + obj.h : sy);
                ctx.lineTo(sx + obj.w/2, chainTop); ctx.stroke(); ctx.setLineDash([]);
            }
            ctx.restore();
        } else if (obj.type === 'saw') {
            // ПЛАН 8 / этап 2: атласная пила; вращение и хитбокс не меняются.
            const scx = sx + obj.w/2, scy = sy + obj.h/2, rr = obj.radius;
            obj.rot = (obj.rot || 0) + 0.03 * (obj.rotSpeed || 2);
            ctx.save(); ctx.translate(scx, scy); ctx.rotate(obj.rot);
            if (!(buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                  drawObjectSkin(ctx, obj, -rr, -rr, rr*2, rr*2, loc && loc.name))) {
                ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
                ctx.shadowBlur = 12; ctx.shadowColor = '#ef4444';
                ctx.beginPath();
                const teeth = 12;
                for (let i = 0; i < teeth * 2; i++) {
                    const a = i * Math.PI / teeth, rad = i % 2 ? rr : rr * 0.75;
                    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
                }
                ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, rr * 0.25, 0, Math.PI*2);
                ctx.fillStyle = '#1e293b'; ctx.fill(); ctx.stroke();
            }
            ctx.restore();
        } else if (obj.type === 'gear' || obj.type === 'chain_saw') {
            // БАГ 3: шестерня и пила на цепи. Качание — sin от игрового времени (beat),
            // без performance.now/setTimeout (инвариант единого времени).
            const isSaw = obj.type === 'chain_saw';
            const beat = music.getBeatFloat();
            const swing = isSaw ? Math.sin(beat * (obj.swingSpeed || 2) * Math.PI * 2) * (obj.swingAmp || 40) : 0;
            const rr = obj.radius || obj.w/2;
            const scx = sx + obj.w/2 + swing, scy = sy + obj.h/2;
            if (isSaw) { // цепь от потолка
                ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([3,3]);
                ctx.beginPath(); ctx.moveTo(sx + obj.w/2, camY + 8); ctx.lineTo(scx, scy); ctx.stroke();
                ctx.setLineDash([]);
            }
            obj.rot = (obj.rot || 0) + 0.02 * (obj.rotSpeed || (isSaw ? 2 : 1.4));
            ctx.save(); ctx.translate(scx, scy); ctx.rotate(obj.rot);
            // ПЛАН 8 / этап 2: атласная пила/шестерня; цепь и качание выше не тронуты.
            if (!(buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                  drawObjectSkin(ctx, obj, -rr, -rr, rr*2, rr*2, loc && loc.name))) {
                ctx.fillStyle = isSaw ? '#94a3b8' : '#64748b';
                ctx.strokeStyle = isSaw ? '#ef4444' : '#f59e0b'; ctx.lineWidth = 2;
                ctx.shadowBlur = 10; ctx.shadowColor = ctx.strokeStyle;
                ctx.beginPath();
                const teeth = isSaw ? 12 : 10;
                for (let i = 0; i < teeth * 2; i++) {
                    const a = i * Math.PI / teeth, rad = i % 2 ? rr : rr * (isSaw ? 0.75 : 0.85);
                    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
                }
                ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, rr * 0.25, 0, Math.PI*2);
                ctx.fillStyle = '#1e293b'; ctx.fill(); ctx.stroke();
            }
            ctx.restore();
        } else if (obj.type === 'chain_block') {
            const beat = music.getBeatFloat();
            const swing = Math.sin(beat * (obj.swingSpeed || 2) * Math.PI * 2) * (obj.swingAmp || 40);
            const bx = sx + obj.w/2 + swing;
            ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([3,3]);
            ctx.beginPath(); ctx.moveTo(sx + obj.w/2, camY + 8); ctx.lineTo(bx, sy); ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#475569'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
            ctx.fillRect(bx - obj.w/2, sy, obj.w, obj.h); ctx.strokeRect(bx - obj.w/2, sy, obj.w, obj.h);
            ctx.fillStyle = '#ef4444'; // шип снизу
            ctx.beginPath(); ctx.moveTo(bx, sy + obj.h); ctx.lineTo(bx + obj.w/2, sy);
            ctx.lineTo(bx - obj.w/2, sy); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
        } else if (obj.type === 'spike_carpet') {
            // сплошная полоса шипов по низу
            ctx.fillStyle = '#ef4444'; neonLine(ctx, '#fca5a5', fx.beatPulse, 1.5);
            const n = Math.max(1, Math.round(obj.w / (CONFIG.blockUnit * 0.5)));
            for (let i = 0; i < n; i++) {
                const x0 = sx + i * obj.w / n;
                ctx.beginPath(); ctx.moveTo(x0, sy + obj.h); ctx.lineTo(x0 + obj.w/(n*2), sy);
                ctx.lineTo(x0 + obj.w/n, sy + obj.h); ctx.closePath(); ctx.fill();
            }
            ctx.shadowBlur = 0;
        } else if (obj.type === 'arrow_block') {
            // ПЛАН 8 / этап 2: атласное остриё (шип локации), повёрнутое по dir.
            ctx.fillStyle = '#475569'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
            ctx.fillRect(sx, sy, obj.w, obj.h); ctx.strokeRect(sx, sy, obj.w, obj.h);
            const cx = sx + obj.w/2, cy = sy + obj.h/2, t = Math.min(obj.w, obj.h) * 0.7;
            let drawn = false;
            if (buildK > 0.05 && typeof drawObjectSkin === 'function') {
                const rot = obj.dir === 'down' ? Math.PI : obj.dir === 'left' ? -Math.PI/2
                          : obj.dir === 'right' ? Math.PI/2 : 0;
                ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
                drawn = drawObjectSkin(ctx, obj, -t, -t, t*2, t*2, loc && loc.name);
                ctx.restore();
            }
            if (!drawn) {
                ctx.fillStyle = '#ef4444'; ctx.beginPath();
                if (obj.dir === 'up') { ctx.moveTo(cx, cy - t); ctx.lineTo(cx + t/2, cy + t/2); ctx.lineTo(cx - t/2, cy + t/2); }
                else if (obj.dir === 'down') { ctx.moveTo(cx, cy + t); ctx.lineTo(cx + t/2, cy - t/2); ctx.lineTo(cx - t/2, cy - t/2); }
                else if (obj.dir === 'left') { ctx.moveTo(cx - t, cy); ctx.lineTo(cx + t/2, cy + t/2); ctx.lineTo(cx + t/2, cy - t/2); }
                else { ctx.moveTo(cx + t, cy); ctx.lineTo(cx - t/2, cy + t/2); ctx.lineTo(cx - t/2, cy - t/2); }
                ctx.closePath(); ctx.fill();
            }
            ctx.shadowBlur = 0;
        } else if (obj.type === 'enemy') {
            if (obj.alive !== false) {
                // ПЛАН 2 / F6: круг с глазами на ножке, покачивание по биту.
                const ebeat = music.getBeatFloat();
                const bob = Math.sin(ebeat * Math.PI * 2) * 2;
                const cx = sx + obj.w / 2, cy = sy + obj.h / 2 + bob;
                const rr = Math.min(obj.w, obj.h) * 0.42;
                ctx.save();
                ctx.strokeStyle = '#f0abfc'; ctx.lineWidth = 2;
                ctx.shadowBlur = 12; ctx.shadowColor = '#a855f7';
                ctx.beginPath(); ctx.moveTo(cx, sy + obj.h); ctx.lineTo(cx, cy); ctx.stroke();
                const eg = ctx.createRadialGradient(cx - rr*0.3, cy - rr*0.3, 1, cx, cy, rr);
                eg.addColorStop(0, '#d8b4fe'); eg.addColorStop(1, '#7e22ce');
                ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI*2); ctx.fill(); ctx.stroke();
                ctx.shadowBlur = 0;
                ctx.fillStyle = '#1e293b';
                ctx.beginPath(); ctx.arc(cx - rr*0.35, cy - rr*0.1, rr*0.16, 0, Math.PI*2); ctx.fill();
                ctx.beginPath(); ctx.arc(cx + rr*0.35, cy - rr*0.1, rr*0.16, 0, Math.PI*2); ctx.fill();
                ctx.restore();
            }
        } else if (obj.type === 'floor' || obj.type === 'ceiling') {
            const fc = obj.type === 'floor' ? '#3b82f6' : '#f472b6';
            ctx.fillStyle = fc + '88'; ctx.fillRect(sx, sy, obj.w, obj.h);
            ctx.strokeStyle = brighten(fc, 0.5); ctx.lineWidth = 1;
            for (let c = 0; c < obj.rows; c++) {
                const y0 = sy + c * CONFIG.blockUnit;
                ctx.beginPath(); ctx.moveTo(sx, y0); ctx.lineTo(sx + obj.w, y0); ctx.stroke();
            }
            neonLine(ctx, brighten(fc, 0.6), fx.beatPulse, 2);
            ctx.strokeRect(sx, sy, obj.w, obj.h);
            ctx.shadowBlur = 0;
        } else if (obj.type === 'platform' || obj.type === 'platform_half' || obj.type === 'platform_oneway') {
            const pc = obj.oneway ? '#a78bfa' : '#22d3ee';
            ctx.save();
            // ПЛАН 7 / 4в: заливка «вырастает» снизу, пока объект собирается.
            ctx.globalAlpha = 0.35 + 0.65 * smoothK;
            ctx.beginPath();
            ctx.rect(sx, sy + obj.h * (1 - smoothK), obj.w, obj.h * smoothK);
            ctx.clip();
            // ПЛАН 8 / этап 1: скин полки из атласа (та же текстура блока,
            // палитра локации); кромка и oneway-пунктир остаются поверх.
            if (!(buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                  drawObjectSkin(ctx, obj, sx, sy, obj.w, obj.h, loc && loc.name))) {
                // ПЛАН 2 / F2+F3: кирпичная заливка + сетка 1x1 + яркая кромка сверху.
                drawStoneBlock(sx, sy, obj.w, obj.h, pc, accent, fx.beatPulse);
            }
            ctx.save();
            ctx.shadowBlur = 14 + fx.beatPulse * 10; ctx.shadowColor = brighten(pc, 0.6);
            ctx.fillStyle = brighten(pc, 0.7); ctx.fillRect(sx, sy, obj.w, 3);
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(sx, sy + 3, obj.w, 1);
            ctx.restore();
            if (obj.oneway) { ctx.setLineDash([4,4]); ctx.beginPath(); ctx.moveTo(sx, sy+obj.h); ctx.lineTo(sx+obj.w, sy+obj.h); ctx.stroke(); ctx.setLineDash([]); }
            ctx.shadowBlur = 0;
            ctx.restore();
        } else if (obj.type === 'ring') {
            const rx = sx+obj.w/2, ry = sy+obj.h/2, rr = obj.radius;
            const pulse = 0.85 + 0.15*Math.sin(fx.beatPulse*Math.PI*2);
            ctx.save(); ctx.shadowBlur = 18*pulse; ctx.shadowColor = '#ffd400';
            ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(rx,ry,rr,0,Math.PI*2); ctx.stroke(); ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255,212,0,0.10)';
            ctx.beginPath(); ctx.arc(rx,ry,rr*0.78,0,Math.PI*2); ctx.fill();
            for (let a=0;a<3;a++) {
                const rot = fx.beatPulse*Math.PI*2*(a%2?-1:1) + a*Math.PI*2/3;
                ctx.strokeStyle = '#ff8c00'; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(rx,ry,rr*0.62,rot,rot+0.7); ctx.stroke();
            }
            for (let i=0;i<6;i++) {
                const ang = fx.beatPulse*Math.PI*2 + i*Math.PI/3;
                ctx.fillStyle = '#fff3b0';
                ctx.beginPath(); ctx.arc(rx+Math.cos(ang)*rr*1.1, ry+Math.sin(ang)*rr*1.1, 1.6, 0, Math.PI*2); ctx.fill();
            }
            ctx.restore();
        } else if (obj.type === 'block') {
            // ПЛАН 8 / этап 1: скин блока из атласа; при провале — legacydrawStoneBlock.
            // Хитбокс и smoothK-анимация сборки не меняются.
            if (buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                drawObjectSkin(ctx, obj, sx, sy, obj.w, obj.h, loc && loc.name)) {
                if (obj.letter) {
                    ctx.save();
                    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.min(obj.w, obj.h) * 0.6 + 'px sans-serif';
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(obj.letter, sx + obj.w / 2, sy + obj.h / 2);
                    ctx.restore();
                }
                continue;
            }
            const blockCol = custom || (obj.letter ? (BLOCK_LETTER_COLORS[obj.letter] || '#3b82f6') : accent);
            ctx.save();
            ctx.globalAlpha = 0.35 + 0.65 * smoothK;
            ctx.beginPath();
            ctx.rect(sx, sy + obj.h * (1 - smoothK), obj.w, obj.h * smoothK);
            ctx.clip();
            drawStoneBlock(sx, sy, obj.w, obj.h, blockCol, accent, fx.beatPulse);
            if (obj.letter) { // H3: буква на блоке
                ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.min(obj.w, obj.h) * 0.6 + 'px sans-serif';
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText(obj.letter, sx + obj.w / 2, sy + obj.h / 2);
            }
            ctx.shadowBlur = 0;
            ctx.restore();
        } else if (obj.type === 'portal') {
            let color = '#0ff';
            if (obj.speed) {
                const step = SPEED_STEPS.find(s => s.name === obj.speed);
                color = step ? step.color : '#94a3b8';
            } else {
                const modeColors = { ship: '#f0f', ball: '#ff0', ufo: '#f80', wave: '#ff0', robot: '#f55', spider: '#f55', swing: '#ff0' };
                color = modeColors[obj.mode] || '#0ff';
            }
            const px = sx + obj.w/2, py = sy + obj.h/2, prx = obj.w/2, pry = obj.h/2;
            ctx.save();
            // ПЛАН 8 / этап 4: атласный портал локации — под цветным контуром,
            // чтобы тип (mode/speed) оставался читаемым. При провале — legacy.
            const portalSkinned = buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                drawObjectSkin(ctx, obj, sx, sy, obj.w, obj.h, loc && loc.name);
            if (!portalSkinned) { ctx.shadowBlur = 16 + 8*fx.beatPulse; ctx.shadowColor = color;
            ctx.fillStyle = color + '22';
            ctx.beginPath(); ctx.ellipse(px, py, prx, pry, 0, 0, Math.PI*2); ctx.fill();
            }
            ctx.strokeStyle = color; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(px, py, prx, pry, 0, 0, Math.PI*2); ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = brighten(color, 0.4); ctx.lineWidth = 1;
            ctx.beginPath(); ctx.ellipse(px, py, prx*0.82, pry*0.82, 0, 0, Math.PI*2); ctx.stroke();
            ctx.setLineDash([6, 10]); ctx.lineDashOffset = -fx.beatPulse * 30;
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(px, py, prx*0.92, pry*0.92, 0, 0, Math.PI*2); ctx.stroke();
            ctx.setLineDash([]); ctx.restore();
        } else if (obj.type === 'slope') {
            // ПЛАН 8 / этап 1: склон из палитры локации; legacy — ниже.
            if (buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                drawObjectSkin(ctx, obj, sx, sy, obj.w, obj.h, loc && loc.name)) {
                continue;
            }
            const color = '#3b82f6';
            ctx.fillStyle = color;
            neonLine(ctx, '#60a5fa', fx.beatPulse, 2);
            ctx.beginPath();
            if (obj.dir === 'up') {
                ctx.moveTo(sx, sy + obj.h);
                ctx.lineTo(sx + obj.w, sy);
                ctx.lineTo(sx + obj.w, sy + obj.h);
            } else {
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + obj.w, sy + obj.h);
                ctx.lineTo(sx, sy + obj.h);
            }
            ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
        } else if (obj.type === 'orb') {
            // ПЛАН 8 / этап 3: атласный орб 6 цветов; хитбокс не меняется.
            if (!(buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                  drawObjectSkin(ctx, obj, sx, sy, obj.w, obj.h, loc && loc.name))) {
                const colorMap = { yellow:'#facc15', blue:'#60a5fa', red:'#ef4444', green:'#4ade80', dash:'#22d3ee', black:'#334155', spider:'#f472b6' };
                const color = colorMap[obj.color] || colorMap.yellow;
                ctx.fillStyle = color + '60'; ctx.strokeStyle = color; ctx.lineWidth = 2;
                neonLine(ctx, color, fx.beatPulse, 2);
                ctx.beginPath(); ctx.arc(sx + obj.w/2, sy + obj.h/2, obj.w/2, 0, Math.PI*2); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.arc(sx + obj.w/2, sy + obj.h/2, obj.w/4, 0, Math.PI*2); ctx.stroke();
                ctx.shadowBlur = 0;
            }
        } else if (obj.type === 'pad') {
            // ПЛАН 8 / этап 2: атласный pad (гейзер/гриб/пружина/кнопка) по локации.
            if (!(buildK > 0.05 && typeof drawObjectSkin === 'function' &&
                  drawObjectSkin(ctx, obj, sx, sy, obj.w, obj.h, loc && loc.name))) {
                const pc = { yellow:'#facc15', red:'#f87171', purple:'#c084fc', blue:'#60a5fa', dash:'#22d3ee', black:'#334155', spider:'#f472b6' };
                const color = pc[obj.color] || '#facc15';
                ctx.fillStyle = color;
                neonLine(ctx, color, fx.beatPulse, 2);
                ctx.fillRect(sx, sy + obj.h * 0.5, obj.w, obj.h);
                ctx.shadowBlur = 0;
            }
        } else if (obj.type === 'deco_block') {
            const dc = obj.color || accent;
            ctx.save();
            ctx.globalAlpha = 0.35 + 0.65 * smoothK;
            if (obj.z > 5) {
                ctx.fillStyle = dc + '12'; ctx.fillRect(sx, sy, obj.w, obj.h);
                ctx.strokeStyle = dc + '55'; ctx.lineWidth = 1;
                for (let gx = sx; gx < sx + obj.w; gx += 8) { ctx.beginPath(); ctx.moveTo(gx, sy); ctx.lineTo(gx, sy + obj.h); ctx.stroke(); }
            } else {
                // ПЛАН 7 / 4б: псевдо-3D — крышка светлее 25%, бок темнее 35%.
                const d = Math.max(3, Math.min(obj.w, obj.h) * 0.22);
                ctx.fillStyle = darkenColor(dc, 0.35);
                ctx.fillRect(sx, sy, obj.w, obj.h);
                ctx.fillStyle = brighten(dc, 0.25);
                ctx.beginPath();
                ctx.moveTo(sx, sy); ctx.lineTo(sx + d, sy - d);
                ctx.lineTo(sx + obj.w + d, sy - d); ctx.lineTo(sx + obj.w, sy);
                ctx.closePath(); ctx.fill();
                ctx.fillStyle = darkenColor(dc, 0.35);
                ctx.beginPath();
                ctx.moveTo(sx + obj.w, sy); ctx.lineTo(sx + obj.w + d, sy - d);
                ctx.lineTo(sx + obj.w + d, sy + obj.h - d); ctx.lineTo(sx + obj.w, sy + obj.h);
                ctx.closePath(); ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
                ctx.strokeRect(sx, sy, obj.w, obj.h);
                ctx.fillStyle = dc + '33'; ctx.fillRect(sx + 3, sy + 3, Math.max(2, obj.w - 6), 2);
            }
            ctx.restore();
        } else if (obj.type === 'gravity') {
            // #10: гравитационная зона — заливка + стрелки, пульсация по биту
            const beatPulse = isRunning ? music.getIntensity().beatPulse : 0;
            const col = obj.dir === -1 ? '167,139,250' : '52,211,153';
            ctx.fillStyle = `rgba(${col},${0.07 + beatPulse * 0.07})`;
            ctx.fillRect(sx, sy, obj.w, obj.h);
            ctx.strokeStyle = `rgba(${col},${0.35 + beatPulse * 0.3})`;
            ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
            ctx.strokeRect(sx, sy, obj.w, obj.h); ctx.setLineDash([]);
            ctx.strokeStyle = `rgba(${col},${0.6 + beatPulse * 0.3})`;
            ctx.lineWidth = 2;
            for (let ax = sx + 18; ax < sx + obj.w - 8; ax += 34) {
                const ay = sy + obj.h / 2;
                const d = obj.dir === -1 ? -1 : 1;
                ctx.beginPath();
                ctx.moveTo(ax, ay + d * 9);
                ctx.lineTo(ax, ay - d * 9);
                ctx.moveTo(ax - 5, ay - d * 4);
                ctx.lineTo(ax, ay - d * 9);
                ctx.lineTo(ax + 5, ay - d * 4);
                ctx.stroke();
            }
        } else if (obj.type === 'coin') {
            // ПЛАН 7 / 4б: кольцо + точка + ореол, вращение по фазе бита.
            const art = objectArtifact(obj);
            const beat = music.getBeatFloat();
            const phase = beat - Math.floor(beat);
            const bob = Math.sin(beat * Math.PI * 2 + (obj.uid || 0)) * 3;
            const cx = sx + obj.w / 2, cy = sy + obj.h / 2 + bob;
            const r = Math.max(14, obj.w);
            ctx.save();
            ctx.globalAlpha = 0.35 + 0.65 * smoothK;
            // Монета «масштабируется» при сборке (детерминированно, без random).
            const cs = 0.4 + 0.6 * smoothK;
            ctx.translate(cx * (1 - cs), cy * (1 - cs));
            ctx.scale(cs, cs);
            // ПЛАН 8 / этап 3: атласная монета (скарабей/жёлудь/гайка/жетон) по локации.
            let coinDrawn = false;
            if (buildK > 0.05 && typeof drawObjectSkin === 'function') {
                const S = Math.max(20, obj.w * 1.6);
                coinDrawn = drawObjectSkin(ctx, obj, -S/2, -S/2, S, S, loc && loc.name);
            }
            if (coinDrawn) { ctx.restore(); continue; }
            // Ореол (мягкий радиальный градиент).
            ctx.shadowBlur = 20 + 8 * Math.sin(beat * Math.PI * 2);
            ctx.shadowColor = art.color;
            const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
            glow.addColorStop(0, art.color + '66');
            glow.addColorStop(1, art.color + '00');
            ctx.fillStyle = glow;
            ctx.fillRect(-r, -r, r * 2, r * 2);
            // Кольцо вращается детерминированно по фазе бита (не Math.random).
            const rr = Math.max(8, obj.w * 0.5);
            ctx.rotate(phase * Math.PI * 2);
            ctx.shadowBlur = 8; ctx.shadowColor = art.color;
            ctx.strokeStyle = art.color; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 1.7); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(0, 0, rr - 2, 0, Math.PI * 1.7); ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(0, 0, Math.max(2, rr * 0.2), 0, Math.PI * 2); ctx.fill();
            ctx.rotate(-phase * Math.PI * 2);
            ctx.font = `${Math.round(obj.w * 0.7)}px Arial`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff';
            ctx.fillText(art.icon, 0, 0);
            ctx.restore();
        } else if (obj.type === 'secret') {
            // #11: тонкое мерцание — игрок видит «намёк», но не табличку
            if (!collectedSecrets.has(obj.uid)) {
                const beat = music.getBeatFloat();
                const a = 0.12 + 0.1 * Math.sin(beat * Math.PI * 2 + (obj.uid || 0));
                ctx.save();
                ctx.strokeStyle = `rgba(251,191,36,${a})`; ctx.lineWidth = 1.5;
                ctx.setLineDash([3, 6]);
                ctx.strokeRect(sx, sy, obj.w, obj.h);
                ctx.setLineDash([]);
                ctx.restore();
            }
        } else if (obj.type === 'relic') {
            // G4: каждая реликвия — своя форма и цвет, пульсация по биту
            const info = relicInfo(obj.id === null || obj.id === undefined ? 0 : obj.id - 1);
            const cx = sx + obj.w / 2, cy = sy + obj.h / 2;
            const r = obj.w / 2;
            const beat = music.getBeatFloat();
            const pulse = 1 + 0.12 * Math.sin(beat * Math.PI * 2);
            const col = custom || info.color;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(pulse, pulse);
            ctx.fillStyle = col + 'cc';
            ctx.strokeStyle = col;
            ctx.lineWidth = 2;
            ctx.shadowBlur = 14; ctx.shadowColor = col;
            const k = info.key;
            if (k === 'chip') {
                ctx.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
                ctx.strokeRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
                ctx.clearRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.6);
                ctx.fillStyle = col; ctx.fillRect(-r * 0.2, -r * 0.2, r * 0.4, r * 0.4);
            } else if (k === 'key') {
                ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.45, 0, Math.PI * 2); ctx.stroke();
                ctx.fillRect(-r * 0.15, -r * 0.15, r * 1.1, r * 0.28);
                ctx.fillRect(r * 0.55, r * 0.05, r * 0.25, r * 0.5);
            } else if (k === 'core') {
                ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.stroke();
                ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
            } else if (k === 'cell') {
                ctx.fillRect(-r * 0.85, -r * 0.55, r * 1.7, r * 1.1);
                ctx.fillStyle = '#0b1524';
                ctx.fillRect(-r * 0.35, -r * 0.65, r * 0.7, r * 0.16);
                ctx.fillStyle = col;
                ctx.fillRect(-r * 0.6, -r * 0.3, r * 0.5, r * 0.6);
            } else {
                ctx.beginPath();
                ctx.moveTo(-r * 0.9, r * 0.5);
                ctx.lineTo(-r * 0.2, -r * 0.7);
                ctx.lineTo(r * 0.15, r * 0.1);
                ctx.lineTo(r * 0.9, -r * 0.6);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    // Частицы (поверх объектов) — тоже сдвигаются при активной вертикальной камере.
    ctx.save();
    ctx.translate(0, camY);
    for (const p of particles) p.draw(ctx);
    ctx.restore();

    drawEditorOverlay(groundY);
    // F5: полупрозрачный призрак лучшего забега
    ctx.save();
    ctx.translate(0, camY);
    if (isRunning && ghostData && music.isPlaying) {
        const gp = ghostPoseAt(music.getBeatFloat());
        if (gp && !gp.dead) {
            const gx = music.getBeatFloat() * CONFIG.speed - cameraX;
            const gy2 = groundY - gp.y - CONFIG.playerSize;
            ctx.save();
            ctx.globalAlpha = 0.35;
            ctx.translate(gx + CONFIG.playerSize / 2, gy2 + CONFIG.playerSize / 2);
            ctx.fillStyle = '#a78bfa';
            ctx.shadowBlur = 12; ctx.shadowColor = '#a78bfa';
            if (gp.mode === 0) ctx.fillRect(-CONFIG.playerSize / 2, -CONFIG.playerSize / 2, CONFIG.playerSize, CONFIG.playerSize);
            else if (gp.mode === 1) { ctx.beginPath(); ctx.moveTo(CONFIG.playerSize/2,0); ctx.lineTo(-CONFIG.playerSize/2,-CONFIG.playerSize/2); ctx.lineTo(-CONFIG.playerSize/2,CONFIG.playerSize/2); ctx.closePath(); ctx.fill(); }
            else { ctx.beginPath(); ctx.arc(0, 0, CONFIG.playerSize / 2, 0, Math.PI * 2); ctx.fill(); }
            ctx.restore();
        }
    }
    ctx.restore(); // конец сдвига camY для F5-призрака
    // ПЛАН 5/этап 6: второй призрак — маршрут бота (отдельный от личного лучшего).
    if (isRunning && typeof window.__drawBotGhost === 'function') {
        ctx.save(); ctx.translate(0, camY);
        window.__drawBotGhost(ctx, groundY, cameraX);
        ctx.restore();
    }
    // #7: эхо смертей — полупрозрачные силуэты в точках гибели
    drawDeathMarks(groundY, cameraX);
    // Этап A2: сдвигаем игрока, призраков и их эффекты на camY одним transform.
    ctx.save();
    ctx.translate(0, camY);
    // #8: реплей-театр — призрак чужого прохождения
    drawTheaterGhost(groundY, cameraX);
    drawPlayer(groundY, cameraX, fx);
    ctx.restore();

    // Bloom: лёгкое свечение всего кадра, усиливающееся на бите ( Phil refference )
    // #12: босс справа от камеры + HP-бар
    if (bossState) {
        const bx = w - 90, by = groundY - 70;
        ctx.save();
        ctx.shadowBlur = 24; ctx.shadowColor = '#ef4444';
        ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(bx, by, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
        ctx.fillText('☠', bx, by + 8);
        ctx.shadowBlur = 0;
        // HP-bar
        const hpFrac = bossState.hp / (bossState.trigger.hp || 12);
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 40, by - 58, 80, 8);
        ctx.fillStyle = hpFrac > 0.5 ? '#4ade80' : hpFrac > 0.25 ? '#fbbf24' : '#ef4444';
        ctx.fillRect(bx - 40, by - 58, 80 * hpFrac, 8);
        ctx.restore();
    }

    // #19: туман локации (MILITARY BASE) — плавный переход
    if (weatherState.fog > 0.01) {
        ctx.fillStyle = `rgba(180,190,200,${Math.min(0.35, weatherState.fog)})`;
        ctx.fillRect(0, 0, w, h);
    }

    // #13: слепые зоны — затемнение по битам, под HUD и под bloom
    if (isRunning && currentLevelData.blindZones && currentLevelData.blindZones.length) {
        const beat = music.getBeatFloat();
        for (const z of currentLevelData.blindZones) {
            if (beat < z.beat || beat > z.toBeat) continue;
            const edge = 0.25;
            let alpha = z.opacity === undefined ? 0.85 : z.opacity;
            if (beat < z.beat + edge) alpha *= (beat - z.beat) / edge;
            if (beat > z.toBeat - edge) alpha *= (z.toBeat - beat) / edge;
            ctx.fillStyle = `rgba(0,0,0,${Math.max(0, alpha)})`;
            ctx.fillRect(0, 0, w, h);
            // контуры препятствий за 0.5 бита до игрока (слабый силуэт)
            if (z.telegraph !== false && beat < z.toBeat - 0.5) {
                const nextBeat = Math.ceil(beat * 2) / 2;
                ctx.strokeStyle = 'rgba(148,163,184,.08)'; ctx.lineWidth = 1;
                for (const o of currentLevelData.objects) {
                    if (o.beat < nextBeat || o.beat > nextBeat + 0.5) continue;
                    const ox = o.beat * CONFIG.speed - cameraX;
                    const oy = h - CONFIG.groundHeight - (o.y || 0);
                    ctx.strokeRect(ox - 6, oy - 6, 12, 12);
                }
            }
            break;
        }
    }

    ctx.restore(); // restore render zoom/shake
    if (layered) {
        // Возвращаем основной контекст и компонуем слой одним проходом.
        // Если bloom включён — он рисуется прямо поверх world до композита.
        const L = _layers;
        const main = L.main;
        ctx = main;
        const dpr = L.dpr || 1;
        main.setTransform(dpr, 0, 0, dpr, 0, 0);
        main.globalCompositeOperation = 'source-over';
        main.globalAlpha = 1;
        main.filter = 'none';
        main.clearRect(0, 0, w, h);
        main.drawImage(L.canvas, 0, 0, w, h);
        // ПЛАН 7 / этап 3: дешёвый bloom из world (уже в памяти, без чтения
        // GPU-кадра). Размываем копию 1/4 размера и накладываем аддитивно.
        if (bloomEnabled) {
            try {
                const beat = isRunning ? music.getBeatFloat() : 0;
                const inten = isRunning ? music.getIntensity() : { bass: 0, beatPulse: 0 };
                const intensity = inten.bass;
                const amount = 0.06 + (beat - Math.floor(beat) < 0.15 ? 0.1 : 0) + intensity * 0.12;
                const buf = _bloomTarget(w, h);
                const bc = buf.ctx;
                bc.setTransform(1, 0, 0, 1, 0, 0);
                bc.globalCompositeOperation = 'source-over';
                bc.globalAlpha = 1;
                bc.filter = 'none';
                bc.clearRect(0, 0, buf.w, buf.h);
                bc.drawImage(L.canvas, 0, 0, L.canvas.width, L.canvas.height, 0, 0, buf.w, buf.h);
                main.save();
                main.globalCompositeOperation = 'lighter';
                main.globalAlpha = amount;
                main.filter = `blur(${Math.max(1, (1.5 + intensity * 1.25)).toFixed(2)}px) brightness(1.3)`;
                main.drawImage(buf.canvas, 0, 0, buf.w, buf.h, 0, 0, w, h);
                main.restore();
                main.filter = 'none';
            } catch (e) { main.filter = 'none'; }
        }
        // ПЛАН 7 / этап 4: пост-обработка поверх композита.
        // High: хроматическая аберрация (два прохода world со сдвигом ±1 px,
// screen, alpha 0.08) + статичный fx-слой. Low: только кэшированная виньетка.
        const high = CONFIG.quality !== 'low';
        if (high) {
            main.save();
            main.globalCompositeOperation = 'screen';
            main.globalAlpha = 0.08;
            main.drawImage(L.canvas, -1, 0, w, h);
            main.drawImage(L.canvas, 1, 0, w, h);
            main.restore();
        }
        const post = _postTarget(w, h);
        main.globalAlpha = high ? 1 : 0.55;
        main.drawImage(post.canvas, 0, 0, w, h);
        main.globalAlpha = 1;
        main.globalCompositeOperation = 'source-over';
    }
}

function drawStoneBlock(x, y, w, h, color, accent, pulse) {
    // ПЛАН 7 / 4б: градиент + «миллиметровка» 4×4 + двойная обводка.
    // ПЛАН 6 / этап 6: ламберт + блик (Блинн-Фонг) + rim — блок «освещён»,
    // а не просто залит цветом. Свет фиксирован сверху-слева, поэтому читается
    // объём даже без движения.
    const grad = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
    grad.addColorStop(0, brighten(color, 0.32));
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, darkenColor(color, 0.58));
    ctx.fillStyle = grad; ctx.fillRect(x, y, w, h);
    // Внутренняя сетка 4×4 px, alpha 0.25 (рисуется только по телу блока).
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 1, y + 1, w - 2, h - 2); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = x + 4; gx < x + w; gx += 4) { ctx.moveTo(gx + 0.5, y); ctx.lineTo(gx + 0.5, y + h); }
    for (let gy = y + 4; gy < y + h; gy += 4) { ctx.moveTo(x, gy + 0.5); ctx.lineTo(x + w, gy + 0.5); }
    ctx.stroke();
    ctx.restore();
    const rows = Math.max(1, Math.round(h / CONFIG.blockUnit));
    const cols = Math.max(1, Math.round(w / CONFIG.blockUnit));
    ctx.strokeStyle = darkenColor(color, 0.72); ctx.lineWidth = 1;
    for (let r = 1; r < rows; r++) {
        const yy = y + r * h / rows;
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
        for (let c = 0; c < cols; c++) {
            const off = (r % 2) * (w / cols) / 2;
            const xx = x + c * (w / cols) + off;
            if (xx < x + w - 1) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + h / rows); ctx.stroke(); }
        }
    }
    for (let c = 1; c < cols; c++) {
        const xx = x + c * w / cols;
        ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y + h / rows); ctx.stroke();
    }
    // Блик Блинн-Фонг: одна узкая полоса по диагонали от источника света.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 1, y + 2, Math.max(2, w * 0.16), 2);
    // Верхняя/левая кромка — рассеянный свет; нижняя/правая — тень.
    ctx.fillStyle = 'rgba(255,255,255,0.30)'; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y, 2, h);
    ctx.fillStyle = 'rgba(0,0,0,0.40)'; ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x + w - 2, y, 2, h);
    // Rim light по правому краю (контровой свет accent).
    ctx.globalAlpha = 0.55; ctx.fillStyle = accent || brighten(color, 0.5);
    ctx.fillRect(x + w - 2, y + 2, 2, h - 4); ctx.globalAlpha = 1;
    // Двойная обводка: внешняя accent 2 px + внутренняя белая 1 px alpha .85.
    neonLine(ctx, accent || brighten(color, 0.5), pulse, 2);
    ctx.strokeStyle = accent || brighten(color, 0.5); ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    ctx.shadowBlur = 0;
}

const MODE_COLORS = {
    cube: '#0ff', ship: '#f0f', ball: '#ff0', ufo: '#f80',
    wave: '#ff0', robot: '#f55', spider: '#f55', swing: '#ff0',
};
function playerColor() { return MODE_COLORS[player.mode] || '#0ff'; }
// ---- Скины игрока: 3 процедурных стиля, локальные координаты (-s/2..s/2) ----
function drawCubeCyber(ctx, s) {
    ctx.fillStyle = '#111'; ctx.fillRect(-s/2, -s/2, s/2, s);
    ctx.fillStyle = '#f0f0f0'; ctx.fillRect(0, -s/2, s/2, s);
    ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 2;
    ctx.shadowBlur = 12; ctx.shadowColor = '#00ffff';
    ctx.strokeRect(-s/2, -s/2, s, s);
    ctx.fillStyle = '#ff00ff'; ctx.shadowColor = '#ff00ff';
    const t = s * 0.25;
    ctx.beginPath(); ctx.moveTo(-s/2,-s/2); ctx.lineTo(-s/2+t,-s/2); ctx.lineTo(-s/2,-s/2+t); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s/2,s/2); ctx.lineTo(s/2-t,s/2); ctx.lineTo(s/2,s/2-t); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#00ff88'; ctx.shadowColor = '#00ff88';
    const r = s * 0.18;
    ctx.beginPath(); ctx.moveTo(0,-r); ctx.lineTo(r,0); ctx.lineTo(0,r); ctx.lineTo(-r,0); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
    ctx.fillRect(-s*0.18, -s*0.08, s*0.1, s*0.1);
    ctx.fillRect(s*0.08, -s*0.08, s*0.1, s*0.1);
}
function drawShipCyber(ctx, s) {
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 2;
    ctx.shadowBlur = 12; ctx.shadowColor = '#00ffff';
    ctx.beginPath(); ctx.moveTo(s*0.5,0); ctx.lineTo(-s*0.5,-s*0.5);
    ctx.lineTo(-s*0.2,0); ctx.lineTo(-s*0.5,s*0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff00ff'; ctx.shadowColor = '#ff00ff';
    ctx.beginPath(); ctx.moveTo(-s*0.2,0); ctx.lineTo(-s*0.5,-s*0.2); ctx.lineTo(-s*0.5,s*0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#00ff88'; ctx.shadowColor = '#00ff88';
    ctx.beginPath(); ctx.arc(s*0.1,0,s*0.12,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0;
}
function drawCubeDragon(ctx, s) {
    const grad = ctx.createLinearGradient(-s/2, -s/2, s/2, s/2);
    grad.addColorStop(0, '#2a0a4a'); grad.addColorStop(1, '#0a2a4a');
    ctx.fillStyle = grad; ctx.fillRect(-s/2, -s/2, s, s);
    ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 1;
    ctx.shadowBlur = 8; ctx.shadowColor = '#00ffff';
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const x = -s/2 + (col + 0.5) * s/3, y = -s/2 + (row + 0.5) * s/3;
        ctx.beginPath(); ctx.moveTo(x, y - s/8); ctx.lineTo(x + s/8, y + s/8);
        ctx.lineTo(x - s/8, y + s/8); ctx.closePath(); ctx.stroke();
    }
    ctx.fillStyle = '#ff00ff'; ctx.shadowColor = '#ff00ff';
    ctx.beginPath(); ctx.arc(s*0.2, -s*0.2, s*0.1, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(s*0.22, -s*0.22, s*0.04, 0, Math.PI*2); ctx.fill();
}
function drawShipDragon(ctx, s) {
    ctx.fillStyle = '#0a2a4a'; ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 2;
    ctx.shadowBlur = 15; ctx.shadowColor = '#00ffff';
    ctx.beginPath(); ctx.moveTo(s*0.6,0); ctx.lineTo(-s*0.3,-s*0.5);
    ctx.lineTo(-s*0.5,0); ctx.lineTo(-s*0.3,s*0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff00ff'; ctx.shadowColor = '#ff00ff';
    ctx.beginPath(); ctx.moveTo(-s*0.1,-s*0.1); ctx.lineTo(-s*0.6,-s*0.6); ctx.lineTo(-s*0.4,-s*0.1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s*0.1,s*0.1); ctx.lineTo(-s*0.6,s*0.6); ctx.lineTo(-s*0.4,s*0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(s*0.2,0,s*0.08,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ff00ff';
    ctx.beginPath(); ctx.arc(s*0.22,0,s*0.04,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0;
}
function drawCubeRacer(ctx, s) {
    ctx.fillStyle = '#fff'; ctx.fillRect(-s/2, -s/2, s, s);
    ctx.fillStyle = '#ff6600'; ctx.fillRect(-s/2, -s/2, s, s*0.35);
    ctx.fillStyle = '#111';
    ctx.fillRect(-s*0.3, -s*0.15, s*0.1, s*0.65);
    ctx.fillRect(s*0.2, -s*0.15, s*0.1, s*0.65);
    ctx.fillStyle = '#ffcc00'; ctx.shadowBlur = 8; ctx.shadowColor = '#ffcc00';
    ctx.beginPath();
    ctx.moveTo(-s*0.05,-s*0.1); ctx.lineTo(s*0.05,s*0.05); ctx.lineTo(-s*0.1,s*0.1);
    ctx.lineTo(s*0.1,s*0.3); ctx.lineTo(0,s*0.15); ctx.lineTo(s*0.15,s*0.1);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff6600'; ctx.lineWidth = 2; ctx.shadowBlur = 0;
    ctx.strokeRect(-s/2, -s/2, s, s);
}
function drawShipRacer(ctx, s) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ff6600'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s*0.6,0); ctx.lineTo(-s*0.4,-s*0.4);
    ctx.lineTo(-s*0.2,0); ctx.lineTo(-s*0.4,s*0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6600';
    ctx.beginPath(); ctx.moveTo(s*0.6,0); ctx.lineTo(-s*0.4,0); ctx.lineTo(-s*0.4,-s*0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcc00'; ctx.shadowBlur = 12; ctx.shadowColor = '#ffcc00';
    ctx.beginPath(); ctx.moveTo(-s*0.4,-s*0.15); ctx.lineTo(-s*0.65,0); ctx.lineTo(-s*0.4,s*0.15); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
}
const SKIN_DRAW = {
    cyber:  { cube: drawCubeCyber,  ship: drawShipCyber },
    dragon: { cube: drawCubeDragon, ship: drawShipDragon },
    racer:  { cube: drawCubeRacer,  ship: drawShipRacer },
};
function drawPlayer(groundY, camX, fx) {
    if (!player.alive) return;
    const sx = player.x - camX;
    const sy = groundY - player.y - player.h;
    const size = player.w;
    const color = playerColor();
    // ПЛАН 7 / этап 8: плавный вход в режим 0.25 с — только визуальный scale,
    // хитбокс (player.w/h) не меняется.
    const tr = Math.max(0, Math.min(1, player.modeTransition || 0));
    if (tr > 0) {
        ctx.save();
        const s8 = 1 + 0.15 * tr;
        ctx.translate(sx + size / 2, sy + size / 2);
        ctx.scale(s8, s8);
        ctx.translate(-(sx + size / 2), -(sy + size / 2));
    }

    if (player.mode === 'ship') {
        ctx.save(); ctx.globalAlpha = 0.55 + fx.beatPulse * 0.35;
        ctx.shadowBlur = 14; ctx.shadowColor = '#ff8c00';
        const flame = 14 + fx.bass * 18;
        const fg = ctx.createLinearGradient(sx, sy + size/2, sx - flame, sy + size/2);
        fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.5, '#ff8c00'); fg.addColorStop(1, 'rgba(255,80,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.moveTo(sx, sy + size*0.35);
        ctx.lineTo(sx - flame, sy + size/2);
        ctx.lineTo(sx, sy + size*0.65); ctx.closePath(); ctx.fill();
        ctx.restore();
    }

    // Skin Rush «змей»: светящаяся цепочка сегментов за ракетой. Каждый сегмент —
    // уменьшающийся ромб/капля, цвет по режиму (магента), затухает к хвосту.
    if (player.mode === 'ship' && player.snakeTrail && player.snakeTrail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        // Сначала — сплошная светящаяся нить по центрам сегментов.
        for (let i = 1; i < player.snakeTrail.length; i++) {
            const a = player.snakeTrail[i - 1], b = player.snakeTrail[i];
            const ax = a.x - camX + size / 2, ay = groundY - a.y - player.h / 2;
            const bx = b.x - camX + size / 2, by = groundY - b.y - player.h / 2;
            const seg = i / player.snakeTrail.length;
            ctx.globalAlpha = b.life * seg * 0.85;
            ctx.strokeStyle = '#ff00ff';
            ctx.shadowBlur = 18; ctx.shadowColor = '#ff00ff';
            ctx.lineWidth = Math.max(1, 6 * b.life * seg);
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        }
        // Затем — сами «чешуйки»: ромбы вдоль хвоста.
        for (let i = 0; i < player.snakeTrail.length; i++) {
            const t = player.snakeTrail[i];
            const tx = t.x - camX + size / 2;
            const ty = groundY - t.y - player.h / 2;
            const seg = i / player.snakeTrail.length;
            const r = size * 0.34 * t.life * (0.4 + 0.6 * seg);
            ctx.globalAlpha = t.life * seg * 0.9;
            ctx.fillStyle = i % 2 ? '#ff66ff' : '#ff00ff';
            ctx.shadowBlur = 16; ctx.shadowColor = '#ff00ff';
            ctx.beginPath();
            ctx.moveTo(tx + r, ty);
            ctx.lineTo(tx, ty - r * 0.7);
            ctx.lineTo(tx - r, ty);
            ctx.lineTo(tx, ty + r * 0.7);
            ctx.closePath(); ctx.fill();
        }
        ctx.restore();
    }
    // Сплошная светящаяся дуга-линия за кубом (как в оригинале):
    // соединяем-points трейла в единую линию, толщина и прозрачность убывают к хвосту.
    if (player.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const col = MODE_COLORS[player.mode] || color;
        for (let i = 1; i < player.trail.length; i++) {
            const a = player.trail[i - 1], b = player.trail[i];
            const ax = a.x - camX + size / 2, ay = groundY - a.y - player.h / 2;
            const bx = b.x - camX + size / 2, by = groundY - b.y - player.h / 2;
            const seg = i / player.trail.length; // 0 у хвоста, 1 у игрока
            ctx.globalAlpha = b.life * seg * 0.9;
            ctx.strokeStyle = col;
            ctx.shadowBlur = 14; ctx.shadowColor = col;
            ctx.lineWidth = Math.max(1, 4 * b.life * seg);
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        }
        ctx.restore();
        // ПЛАН 2 / F7: струя цвета режима — искры вдоль трейла, пульсирующие по биту.
        ctx.save();
        const sparkCol = MODE_COLORS[player.mode] || color;
        ctx.fillStyle = sparkCol; ctx.shadowBlur = 10; ctx.shadowColor = sparkCol;
        for (let i = 1; i < player.trail.length; i += 2) {
            const t = player.trail[i];
            if (t.life <= 0) continue;
            const px = t.x - camX + size / 2, py = groundY - t.y - player.h / 2;
            const r = (1 + fx.beatPulse * 2) * t.life;
            ctx.globalAlpha = t.life * (0.25 + fx.beatPulse * 0.35);
            ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }
    // Хвост: последние позиции с затуханием и уменьшением размера (из референса)
    for (const t of player.trail) {
        if (t.life <= 0) continue;
        const tx = t.x - camX;
        const ty = groundY - t.y - player.h;
        const s = size * t.life;
        ctx.save();
        ctx.globalAlpha = t.life * 0.3;
        ctx.translate(tx + size / 2, ty + size / 2);
        ctx.rotate(t.r);
        ctx.fillStyle = MODE_COLORS[t.mode] || color; // BUG-014: исторический цвет режима в трейле
        ctx.shadowBlur = 12; ctx.shadowColor = color;
        if (player.mode === 'cube') ctx.fillRect(-s / 2, -s / 2, s, s);
        else if (player.mode === 'ship') drawShipPath(ctx, s);
        else { ctx.beginPath(); ctx.arc(0, 0, s / 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Сам игрок — с свечением и поворотом
    ctx.save();
    ctx.translate(sx + size / 2, sy + size / 2);
    if (player.mode === 'cube' || player.mode === 'ball') ctx.rotate(player.visualRotation);
    else if (player.mode === 'ship') ctx.rotate(player.rotation);
    ctx.shadowBlur = 30; ctx.shadowColor = color;

    // ПЛАН 8 / этап 5: герой 8 режимов × 4 локации из heroes_real.js.
    // Хитбокс (player.w/h), rotate, trail/flame/dual — не трогаем; только замена body.
    const heroLoc = (typeof getLocationForX === 'function') ? getLocationForX(player.x) : null;
    const heroDrawn = (typeof drawHeroSkin === 'function') &&
        drawHeroSkin(ctx, player.mode, heroLoc && heroLoc.name, -size / 2, -size / 2, size);

    const skin = SKIN_DRAW[playerSkin] || SKIN_DRAW.cyber;
    if (heroDrawn) {
        // скин нарисован; оставляем свечение и поворот выше как есть.
    } else if (player.mode === 'cube') {
        skin.cube(ctx, size);
    } else if (player.mode === 'ship') {
        skin.ship(ctx, size);
    } else if (player.mode === 'ball') {
        ctx.fillStyle = '#ff0';
        ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-size * 0.3, 0);
        ctx.lineTo(size * 0.3, 0);
        ctx.stroke();
    } else if (player.mode === 'ufo') {
        // НЛО: тарелка с куполом
        ctx.fillStyle = '#f80';
        ctx.beginPath(); ctx.ellipse(0, 0, size * 0.55, size * 0.22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(0, -size * 0.16, size * 0.22, size * 0.16, 0, Math.PI, 0); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#111';
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * size * 0.3, size * 0.08, size * 0.05, 0, Math.PI * 2); ctx.fill(); }
    } else if (player.mode === 'wave') {
        // Волна: стрелка по направлению движения (вверх/вниз)
        const up = player.vy > 0;
        ctx.fillStyle = '#ff0';
        ctx.beginPath();
        ctx.moveTo(0, up ? -size / 2 : size / 2);
        ctx.lineTo(size * 0.4, up ? size / 2 : -size / 2);
        ctx.lineTo(-size * 0.4, up ? size / 2 : -size / 2);
        ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
    } else if (player.mode === 'robot') {
        // Робот: квадрат с «глазами» и антенной
        skin.cube(ctx, size);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#111';
        ctx.fillRect(-size * 0.22, -size * 0.12, size * 0.16, size * 0.14);
        ctx.fillRect(size * 0.06, -size * 0.12, size * 0.16, size * 0.14);
        ctx.fillStyle = '#f55';
        ctx.fillRect(-size * 0.04, -size * 0.42, size * 0.08, size * 0.2);
    } else if (player.mode === 'spider') {
        // Паук: восьмиугольник с лапками
        ctx.fillStyle = '#f55';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const r = size * 0.42;
            const x = Math.cos(a) * r, y = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            const a = Math.PI * (0.15 + i * 0.23);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * size * 0.4, Math.sin(a) * size * 0.4);
            ctx.lineTo(Math.cos(a) * size * 0.62, Math.sin(a) * size * 0.62);
            ctx.stroke();
        }
    } else if (player.mode === 'swing') {
        drawShipPath(ctx, size);
    }
    ctx.restore();

    // K1: Dual mode — вторая иконка, зеркально отражённая по Y (инверсная гравитация)
    if (player.dual) {
        const ceiling = getCeilingHeight(); // K1: тот же потолок, что и в физике
        const dualY = ceiling - player.y - player.h;
        const dsy = groundY - dualY - player.h;
        ctx.save();
        ctx.translate(sx + size / 2, dsy + size / 2);
        ctx.rotate(-(player.visualRotation || 0));
        ctx.shadowBlur = 20; ctx.shadowColor = '#f472b6';
        ctx.fillStyle = '#f472b6';
        ctx.globalAlpha = 0.85;
        if (player.mode === 'cube' || player.mode === 'ball') {
            ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.fillRect(-size / 2, -size / 2, size, size);
        }
        ctx.restore();
    }
    if (tr > 0) ctx.restore();
}
// ПЛАН 6 / этап 6: отражение на полу. Перевёрнутый градиент от кромки,
// размытый по вертикали, — пол читается как поверхность, а не градиент.
// Рисуется в нижней части (под игровым миром), поэтому хитбоксы не задевает.
// Кэш отражения: пересоздаётся только при смене width/accent, в кадре —
// один drawImage (иначе цикл по полосам каждый кадр съедал ~350 мс в боте).
const _reflBuf = { canvas: null, ctx: null, key: '', depth: 0 };
function drawFloorReflection(ctx, w, groundY, floorH, color, fx) {
    const depth = Math.min(floorH, 34);
    const key = w + '|' + color + '|' + depth;
    if (!_reflBuf.canvas || _reflBuf.key !== key) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, w); c.height = depth;
        const rc = c.getContext('2d');
        const refl = rc.createLinearGradient(0, 0, 0, depth);
        refl.addColorStop(0, color); refl.addColorStop(0.12, color);
        refl.addColorStop(1, 'rgba(0,0,0,0)');
        rc.fillStyle = refl; rc.fillRect(0, 0, w, depth);
        const step = CONFIG.pixelsPerBeat / 2;
        rc.globalAlpha = 0.14;
        for (let x = 0; x < w; x += step) {
            const a = 0.5 + 0.5 * Math.sin(x * 0.05);
            rc.fillStyle = a > 0.5 ? color : 'rgba(0,0,0,0.25)';
            rc.fillRect(x, 2, 2, depth * (0.4 + a * 0.6));
        }
        _reflBuf.canvas = c; _reflBuf.ctx = rc; _reflBuf.key = key; _reflBuf.depth = depth;
    }
    ctx.save();
    ctx.globalAlpha = 0.28 + (fx.mid || 0) * 0.18;
    ctx.drawImage(_reflBuf.canvas, 0, groundY);
    ctx.restore();
}

function drawShipPath(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(-s / 2, -s / 2);
    ctx.lineTo(-s * 0.1, 0);
    ctx.lineTo(-s / 2, s / 2);
    ctx.closePath();
    ctx.fillStyle = '#f0f';
    ctx.fill();
}
