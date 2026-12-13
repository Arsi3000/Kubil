'use strict';

// ============================================================
//  ПЛАН 6 / Этап 11: профили качества и авто-детект.
//  Три профиля, переключатель «Авто / Красиво / Быстро», замер первого
//  кадра с гистерезисом и сохранение выбора в localStorage.
//  Модуль вставлен после 03-fx: все флаги, которые он меняет, уже объявлены.
// ============================================================

const QUALITY_PRESETS = {
    low:  { quality: 'low',  bloom: false, glow: false, zoom: false, shake: false },
    med:  { quality: 'med',  bloom: false, glow: true,  zoom: true,  shake: true  },
    // Полнокадровый bloom отключён и в high: он стоил ~39 мс/кадр и давал
    // недетерминированный blur (этап 3 плана 7). «Красиво» = high-пост + glow.
    high: { quality: 'high', bloom: false, glow: true,  zoom: true,  shake: true  }
};
// Порядок ВНИЗ для авто-детекта (высокий → низкий) и наоборот для повышения.
const QUALITY_LADDER = ['low', 'med', 'high'];

const QUALITY_KEY = 'gd_quality_mode';
let qualityMode = 'auto';   // 'auto' | 'high' | 'med' | 'low'
let qualityActive = 'high';
try {
    const saved = localStorage.getItem(QUALITY_KEY);
    if (saved === 'auto' || saved === 'high' || saved === 'med' || saved === 'low') {
        qualityMode = saved;
    }
} catch (e) { /* приватный режим — работаем без сохранения */ }

// Гистерезис: три медленных кадра подряд — понижаем, десять быстрых — повышаем.
const QUALITY_SLOW_MS = 20, QUALITY_FAST_MS = 8;
let _qSlow = 0, _qFast = 0, _qSamples = 0, _qSum = 0, _qWarmup = 0;

function applyQualityProfile(name) {
    const p = QUALITY_PRESETS[name] || QUALITY_PRESETS.high;
    qualityActive = name;
    CONFIG.quality = p.quality;
    bloomEnabled = p.bloom;
    glowEnabled = p.glow;
    cameraZoomEnabled = p.zoom;
    cameraShakeEnabled = p.shake;
    const sel = document.getElementById('quality-sel');
    if (sel && sel.value !== qualityMode) sel.value = qualityMode;
    _qSlow = 0; _qFast = 0;
}

function setQualityMode(mode) {
    if (mode !== 'auto' && mode !== 'high' && mode !== 'med' && mode !== 'low') return;
    qualityMode = mode;
    try { localStorage.setItem(QUALITY_KEY, mode); } catch (e) {}
    if (mode === 'auto') {
        // Стартуем с консервативного профиля; первый кадр поднимет/опустит его.
        _qSamples = 0; _qSum = 0; _qWarmup = 12;
        applyQualityProfile(navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4 ? 'low' : 'med');
    } else {
        _qWarmup = 0;
        applyQualityProfile(mode);
    }
}

// Вызывается один раз в конце render() с временем кадра в миллисекундах.
function qualityAutoSample(ms) {
    if (qualityMode !== 'auto') return;
    if (_qWarmup > 0) { _qWarmup--; return; }
    if (!isFinite(ms) || ms <= 0) return;
    _qSamples++; _qSum += ms;
    if (ms > QUALITY_SLOW_MS) { _qSlow++; _qFast = 0; }
    else if (ms < QUALITY_FAST_MS) { _qFast++; _qSlow = 0; }
    else { _qSlow = 0; _qFast = 0; }
    // Решаем только после первых 30 кадров, дальше — по гистерезису.
    if (_qSamples < 30) return;
    const i = QUALITY_LADDER.indexOf(qualityActive);
    if (_qSlow >= 3 && i > 0) {
        applyQualityProfile(QUALITY_LADDER[i - 1]);
        _qSlow = 0;
    } else if (_qFast >= 10 && i < QUALITY_LADDER.length - 1) {
        applyQualityProfile(QUALITY_LADDER[i + 1]);
        _qFast = 0;
    }
}

// Инициализация: применяем сохранённый режим на старте.
(function initQuality() {
    const sel = document.getElementById('quality-sel');
    if (sel) {
        sel.value = qualityMode;
        sel.addEventListener('change', () => setQualityMode(sel.value));
    }
    if (qualityMode === 'auto') {
        _qWarmup = 12;
        applyQualityProfile(navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4 ? 'low' : 'med');
    } else {
        applyQualityProfile(qualityMode);
    }
})();

// Сброс из настроек (для тестов и «вернуть как было»).
function resetQualitySettings() {
    try { localStorage.removeItem(QUALITY_KEY); } catch (e) {}
    setQualityMode('auto');
}
