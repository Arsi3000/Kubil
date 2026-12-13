'use strict';

// ============================================================
//  ПЛАН 6 / Этап 4а: фото-фон (atmospheric backdrop)
//  ------------------------------------------------------------
//  JPEG-пластина (base64 внутри HTML) -> box-blur 1/4 -> дуотон в
//  палитру текущей локации (тени = skyTop, света = accent) ->
//  виньетка. Параллакс 0.15 по cameraX, кроссфейд 0.6 с между
//  локациями. Если картинка не загрузилась — procedural fallback
//  (оригинальный градиентный фон остаётся нетронутым).
//
//  В кадре: 1 drawImage + 1 fillRect (дуотон и виньетка запечены
//  в офскрин-версии по палитре, пересчёт — только на смену локации).
// ============================================================

const _PHOTO = {
    w: 800, h: 450,
    loaded: false,
    plateImg: null,              // процедурная пластина (запасная, общая)
    photoImg: null,              // последнее загруженное фото (для диагностики)
    byLoc: Object.create(null),  // имя локации -> {img, started, failed}
    img: null,                   // не используется, оставлено для совместимости
    cache: Object.create(null),   // палитра -> {canvas, tint}
    // Base64 JPEG-пластина подставляется сборкой (см. scripts/embed_photo.py).
    dataURI: (typeof PHOTO_DATA_URI !== 'undefined') ? PHOTO_DATA_URI : '',
    // Фото-пластина лежит в репозитории на GitHub Pages и подгружается при
    // первом заходе, дальше живёт в localStorage. Встроенная процедурная
    // пластина остаётся запасной: игра рисует кадр сразу, без ожидания сети.
    remote: (typeof PHOTO_REMOTE_URL !== 'undefined') ? PHOTO_REMOTE_URL : '',
    source: 'none',              // 'plate' | 'photo' | 'none'
    fade: 0.6,                    // секунд кроссфейда
    parallax: 0.08,   // ПЛАН 7 / этап 8: дальний слой (было 0.15)
};

// Картинка для конкретной локации. Порядок: её фото -> общая пластина.
function _photoCanvasFor(name) {
    const e = _PHOTO.byLoc[name];
    if (e && e.img) return e.img;
    return _PHOTO.plateImg || null;
}

// Есть ли у локации настоящее фото (а не запасная пластина).
function _photoHasReal(name) {
    const e = _PHOTO.byLoc[name];
    return !!(e && e.img);
}

// Имя локации по объекту палитры.
function _photoLocName(loc) {
    if (!loc) return 'ПУСТЫЕЯ';
    const n = loc.name || loc.id || 'ПУСТЫЕЯ';
    return PHOTO_URLS[n] ? n : (PHOTO_URLS[String(n).toUpperCase()] ? String(n).toUpperCase() : 'ПУСТЫЕЯ');
}

// Препроцессинг пластины: downscale до 1/4 + upscale (дешёвый box-blur),
// затем дуотон в палитру локации через 'source-in'/'source-atop'.
function _buildPhotoVariant(name, skyTop, skyBottom, groundColor, accent) {
    const key = [name, skyTop, skyBottom, groundColor, accent].join('|');
    let v = _PHOTO.cache[key];
    if (v) return v;
    const src = _photoCanvasFor(name);
    if (!src) return null;
    const W = _PHOTO.w, H = _PHOTO.h;
    // 1) box-blur 1/4
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.round(W / 2)); small.height = Math.max(1, Math.round(H / 2));
    const sg = small.getContext('2d');
    sg.drawImage(src, 0, 0, small.width, small.height);
    const blur = document.createElement('canvas');
    blur.width = W; blur.height = H;
    const bg = blur.getContext('2d');
    bg.imageSmoothingEnabled = true;
    bg.drawImage(small, 0, 0, W, H);
    // 2) Тонирование С СОХРАНЕНИЕМ ЯРКОСТИ.
    // Раньше здесь был градиент в режиме source-atop с alpha 0.9: он заливал
    // фотографию почти полностью, и от неё оставалась серая муть. Теперь так:
    // сначала обесцвечиваем и поднимаем контраст, потом красим в режиме
    // 'color' — он меняет тон и насыщенность, но ОСТАВЛЯЕТ яркость. Боке и
    // тёмный верх картинки остаются на месте.
    // Авто-экспозиция: разные фотографии приходят с разной яркостью (ночной лес
    // и светлый коридор — не сравнить). Меряем среднюю яркость уменьшенной
    // копии и подтягиваем её к целевой. Иначе тёмный кадр после тонирования
    // превращается в чёрный прямоугольник, а светлый — в белую засветку.
    let gain = 1;
    try {
        const sd = sg.getImageData(0, 0, small.width, small.height).data;
        let sum = 0, cnt = 0;
        for (let i = 0; i < sd.length; i += 4) {
            sum += 0.299 * sd[i] + 0.587 * sd[i + 1] + 0.114 * sd[i + 2];
            cnt++;
        }
        const avg = cnt ? sum / cnt : 0;
        if (avg > 2 && avg < 112) gain = Math.min(2.6, 112 / avg);
        else if (avg > 175) gain = Math.max(0.75, 175 / avg);
    } catch (e) { /* getImageData недоступен — оставляем как есть */ }

    const tint = document.createElement('canvas');
    tint.width = W; tint.height = H;
    const tg = tint.getContext('2d');
    tg.imageSmoothingEnabled = true;
    try { tg.filter = 'brightness(' + gain.toFixed(2) + ') contrast(1.08) saturate(0.9)'; } catch (e) {}
    tg.drawImage(blur, 0, 0);
    try { tg.filter = 'none'; } catch (e) {}

    // Лёгкая подкраска, а не перекраска: фотография уже в нужной гамме,
    // полный 'color' убивал её и давал плоскую коричневую муть.
    let toned = false;
    try {
        const grad = tg.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, skyTop);
        grad.addColorStop(0.5, skyBottom);
        grad.addColorStop(1, accent);
        tg.globalCompositeOperation = 'color';
        tg.globalAlpha = 0.26;
        tg.fillStyle = grad;
        tg.fillRect(0, 0, W, H);
        toned = true;
    } catch (e) { toned = false; }
    if (!toned) {
        // Запасной путь для старых браузеров без 'color': мягкая подкраска.
        tg.globalCompositeOperation = 'source-atop';
        tg.globalAlpha = 0.45;
        tg.fillStyle = skyBottom;
        tg.fillRect(0, 0, W, H);
    }
    tg.globalAlpha = 1;
    tg.globalCompositeOperation = 'source-over';

    // 3) Глубина: верх темнее (там HUD и «небо»), низ чуть светлее.
    //    Умножение сохраняет фактуру, но даёт объём.
    const shade = tg.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, '#8c8c8c');
    shade.addColorStop(0.55, '#e2e2e2');
    shade.addColorStop(1, '#ffffff');
    tg.globalCompositeOperation = 'multiply';
    tg.fillStyle = shade;
    tg.fillRect(0, 0, W, H);
    tg.globalCompositeOperation = 'source-over';

    // 4) виньетка
    const vig = tg.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.7);
    vig.addColorStop(0, '#0000'); vig.addColorStop(1, '#0009');
    tg.fillStyle = vig; tg.fillRect(0, 0, W, H);
    v = { canvas: tint, key };
    if (Object.keys(_PHOTO.cache).length > 8) _PHOTO.cache = Object.create(null);
    _PHOTO.cache[key] = v;
    return v;
}

// Ключ кэша — на каждую локацию свой: иначе лес подменялся бы школой.
const PHOTO_CACHE_PREFIX = 'gd_photo_v2_';
function _cacheKeyFor(name) { return PHOTO_CACHE_PREFIX + name; }

// Ставит картинку фоном. Сброс кэша вариантов обязателен: иначе дуотон
// останется посчитанным по старой (процедурной) пластине.
// Две картинки живут независимо: процедурная пластина (запасная, вшита в файл)
// и фото из сети. Раньше они писали в одно поле _PHOTO.img, и при быстрой
// загрузке друг друга перекрывали: в кадре оказывалась пластина с городом,
// хотя state уже говорил «photo». Теперь выбор источника — явный.
function _loadImage(src, onReady) {
    const img = new Image();
    img.onload = () => onReady(img);
    img.onerror = () => {};
    img.src = src;
}

function _readCachedPhoto(name) {
    try { return localStorage.getItem(_cacheKeyFor(name)) || ''; } catch (e) { return ''; }
}

function _writeCachedPhoto(name, dataURI) {
    try { localStorage.setItem(_cacheKeyFor(name), dataURI); } catch (e) { /* квота — не беда */ }
}

// Освобождаем место под фото: старый единый ключ больше не нужен.
function _dropLegacyCache() {
    try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && k.indexOf('gd_photo_plate_') === 0) localStorage.removeItem(k);
        }
    } catch (e) {}
}

// Загрузка фото локации. Молчаливая: не вышло — остаёмся на общей пластине.
// Вызывается один раз на локацию: повторные заходы в ту же зону бесплатны.
function _loadLocPhoto(name) {
    const e = _PHOTO.byLoc[name];
    if (!e || e.started) return;
    e.started = true;
    const url = PHOTO_URLS[name] || _PHOTO.remote;
    const cached = _readCachedPhoto(name);
    const apply = img => {
        e.img = img;
        _PHOTO.photoImg = img;
        _photoHardReset();   // пересчитать тонирование с нуля
    };
    if (cached) { _loadImage(cached, apply); return; }
    if (!url || typeof fetch !== 'function') return;
    fetch(url, { cache: 'force-cache' })
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
        .then(blob => new Promise((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(fr.result);
            fr.onerror = rej;
            fr.readAsDataURL(blob);
        }))
        .then(dataURI => {
            _writeCachedPhoto(name, dataURI);
            _loadImage(dataURI, apply);
        })
        .catch(() => { e.failed = true; /* офлайн или 404 — общая пластина в кадре */ });
}

// Завести запись локации (без сети) — чтобы drawPhotoBackdrop мог её найти.
function _ensureLoc(name) {
    if (!_PHOTO.byLoc[name]) _PHOTO.byLoc[name] = { img: null, started: false, failed: false };
    return _PHOTO.byLoc[name];
}

function initPhotoBackdrop() {
    _dropLegacyCache();
    // 1) мгновенно: встроенная процедурная пластина — кадр не пустой даже офлайн.
    if (_PHOTO.dataURI) {
        _loadImage(_PHOTO.dataURI, img => { _PHOTO.plateImg = img; _photoHardReset(); });
    }
    // 2) заводим все локации и тянем их фото: из кэша сразу, иначе из сети.
    const names = Object.keys(PHOTO_URLS || {});
    for (const n of names) _ensureLoc(n);
    // Первая по списку (стартовая) — без задержки, остальные с небольшим
    // разбегом, чтобы не забивать канал четырьмя запросами разом.
    names.forEach((n, i) => {
        if (i === 0) { _loadLocPhoto(n); return; }
        setTimeout(() => { try { _loadLocPhoto(n); } catch (e) {} }, 400 * i);
    });
}

// Состояние кроссфейда локаций: смена палитры плавно подмешивает новый вариант.
let _photoCur = null, _photoPrev = null, _photoMix = 1, _photoLastKey = '';

// Полный сброс после подмены картинки (пластина -> фото).
// Ключ варианта — это ПАЛИТРА, она не меняется, поэтому одного сброса
// _PHOTO.cache мало: _photoTick видит тот же key и продолжает рисовать
// старый канвас, посчитанный по пластине. Отсюда и был «город» в кадре,
// хотя в state уже стояло photo.
function _photoHardReset() {
    _PHOTO.cache = Object.create(null);
    _photoCur = null;
    _photoPrev = null;
    _photoLastKey = '';
    _photoMix = 1;
}
let _photoLastMs = 0;
function _photoTick(nowMs, key, variant) {
    if (key !== _photoLastKey) {
        _photoPrev = _photoCur;
        _photoCur = variant;
        _photoLastKey = key;
        _photoMix = 0;
    }
    if (_photoMix < 1) _photoMix = Math.min(1, _photoMix + (nowMs - _photoLastMs) / (_PHOTO.fade * 1000));
    _photoLastMs = nowMs;
}

// Рисует фото-фон вarea [0..w] x [0..groundY]. Возвращает true, если нарисовал.
function drawPhotoBackdrop(ctx, w, groundY, cameraX, camY, loc, nowMs) {
    const name = _photoLocName(loc);
    _ensureLoc(name);
    _loadLocPhoto(name);                 // первый заход в зону — тянем её фото
    if (!_photoCanvasFor(name)) return false;
    const variant = _buildPhotoVariant(name, loc.skyTop, loc.skyBottom, loc.groundColor, loc.accent);
    if (!variant) return false;
    _photoTick(nowMs, variant.key, variant);
    const par = _PHOTO.parallax;
    const srcW = _PHOTO.w, srcH = _PHOTO.h;
    // Одна плита на кадр, БЕЗ повторов. Раньше фон укладывался тайлами
    // «A | отражение(A)»: на узком экране граница отражения попадала в кадр и
    // читалась как вертикальная полоса, режущая фактуру. Параллакс у нас
    // маленький (0.15), запаса по краям хватает — тайлинг просто не нужен.
    let scale = groundY / srcH;                       // покрыть высоту до земли
    const minW = w * 1.6;                             // запас на сдвиг параллакса
    if (srcW * scale < minW) scale = minW / srcW;
    const dw = srcW * scale, dh = srcH * scale;
    const spare = Math.max(0, dw - w);
    const off = -(((cameraX * par) % (spare || 1)) + (spare || 1)) % (spare || 1);
    const dy = (groundY - dh) * 0.35 + camY * par * 0.25;
    const draw = (v, alpha) => {
        if (!v) return;
        const src = v.canvas || v.tile;
        if (!src) return;
        ctx.globalAlpha = alpha;
        ctx.drawImage(src, off, dy, dw, dh);
    };
    if (_photoPrev && _photoMix < 1) {
        draw(_photoPrev, 0.85 * (1 - _photoMix));
        draw(_photoCur, 0.85 * _photoMix);
    } else {
        draw(_photoCur, 1.0);
    }
    return true;
}

try { initPhotoBackdrop(); } catch (e) { /* без фото — исходный градиент */ }
// Диагностика: видно, что реально в кадре — фото, пластина или ничего.
// Нужен рендеру: когда фото-фон в кадре, процедурная сетка кубов лишняя —
// она забивает фактуру и стоит 679 fillRect на кадр.
function photoBackdropActive() {
    try {
        if (!_PHOTO) return false;
        for (const k in _PHOTO.byLoc) if (_PHOTO.byLoc[k].img) return true;
        return false;
    } catch (e) { return false; }
}

window.__photoBackdrop = {
    get state() {
        const locs = {};
        for (const k in _PHOTO.byLoc) {
            const e = _PHOTO.byLoc[k];
            locs[k] = { loaded: !!e.img, w: e.img ? e.img.naturalWidth : 0,
                        failed: !!e.failed };
        }
        const cur = (typeof getLocationForX === 'function' && typeof player !== 'undefined' && player) ? _photoLocName(getLocationForX(player.x)) : '';
        return { source: _photoHasReal(cur) ? 'photo' : (_PHOTO.plateImg ? 'plate' : 'none'),
                 current: cur, locs,
                 loaded: !!_photoCanvasFor(cur),
                 remote: PHOTO_URLS[cur] || '',
                 w: _photoCanvasFor(cur) ? _photoCanvasFor(cur).naturalWidth : 0 };
    },
    // Принудительно перекачать фото локации (диагностика/сброс кэша).
    reload(name) {
        const e = _PHOTO.byLoc[name];
        if (!e) return false;
        try { localStorage.removeItem(_cacheKeyFor(name)); } catch (err) {}
        e.img = null; e.started = false; e.failed = false;
        _photoHardReset();
        _loadLocPhoto(name);
        return true;
    },
};
