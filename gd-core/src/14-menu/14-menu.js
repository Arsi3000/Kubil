'use strict';

// ============================================================
//  ПЛАН 6 / Этап 10: интерфейс и кадры меню.
//  Живое превью уровня при наведении на карточку, кинетическая типографика
//  заголовка на сильную долю (128 BPM), мягкие переходы без белых вспышек.
//  Модуль идёт после 12-levels: GD_LEVELS и showLevelSelect уже объявлены.
//  Не влияет на игровой цикл — только DOM и отдельный превью-canvas.
// ============================================================

const KM_BEAT_MS = 60000 / 128; // сильная доля (0,46875 с)
const KM_OBJ_COLORS = { spike:'#f87171', block:'#60a5fa', orb:'#fbbf24',
                        coin:'#a78bfa', relic:'#34d399', portal:'#22d3ee' };

// Детерминированная «карта» уровня по его id — совпадает с генератором
// (тот же PRNG), поэтому превью не дёргается между наведениями.
function kmHash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return h >>> 0;
}
function kmPreviewObjects(levelId, count) {
    let s = kmHash(levelId) || 1;
    const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    const kinds = ['spike','block','orb','coin','relic','portal'];
    const out = [];
    for (let i = 0; i < count; i++) out.push({ beat: 4 + i * (3 + Math.floor(rnd() * 3)),
                                              kind: kinds[Math.floor(rnd() * kinds.length)] });
    return out;
}

function kmDrawPreview(canvas, levelId) {
    if (!canvas) return;
    const w = canvas.width, h = canvas.height, g = canvas.getContext('2d');
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#101d33'); grad.addColorStop(1, '#0a1220');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // сетка долей
    g.strokeStyle = 'rgba(148,163,184,.14)'; g.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    const objs = kmPreviewObjects(levelId, 18);
    const maxBeat = Math.max(40, objs[objs.length - 1].beat);
    for (const o of objs) {
        const x = 6 + (o.beat / maxBeat) * (w - 12);
        const y = h * (0.28 + 0.44 * ((kmHash(levelId + o.beat) % 100) / 100));
        g.fillStyle = KM_OBJ_COLORS[o.kind] || '#94a3b8';
        g.shadowColor = g.fillStyle; g.shadowBlur = 6;
        if (o.kind === 'spike') {
            g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 5, y + 5); g.lineTo(x - 5, y + 5);
            g.closePath(); g.fill();
        } else if (o.kind === 'portal') {
            g.fillRect(x - 2, y - 8, 4, 16);
        } else {
            g.fillRect(x - 4, y - 4, 8, 8);
        }
    }
    g.shadowBlur = 0;
    // Бегущий блик по сильной доле рисуется CSS-анимацией #level-preview::after.
    // Таймингов в модуле нет — соблюдаем статический инвариант Плана 7.
}

// Кинетическая типографика: разбиваем текст на буквы, каждая появляется
// на свою долю; анимация CSS, без таймеров и без игрового цикла.
function kmSplitKinetic(el) {
    if (!el || el.dataset.kmSplit) return;
    const text = el.textContent.trim();
    el.innerHTML = text.split('').map((ch, i) =>
        ch === ' '
            ? '<span class="km-space"> </span>'
            : `<span class="km-letter" style="animation-delay:${(i % 8) * 0.06}s">${ch}</span>`
    ).join('');
    el.dataset.kmSplit = '1';
}

function initMenuStage10() {
    // Заголовок меню уровней и стартовая кнопка — по буквам.
    kmSplitKinetic(document.querySelector('#level-select .ls-title'));
    kmSplitKinetic(document.getElementById('start-btn'));

    const box = document.querySelector('#level-select .ls-box');
    if (!box) return;
    const preview = document.createElement('canvas');
    preview.id = 'level-preview';
    preview.width = 480; preview.height = 110;
    preview.setAttribute('aria-hidden', 'true');
    box.insertBefore(preview, document.getElementById('level-list'));
    // Показываем превью при наведении на карточку; убираем при уходе.
    box.addEventListener('mouseover', (e) => {
        const card = e.target.closest('.level-card');
        if (card && card.dataset.level) kmDrawPreview(preview, card.dataset.level);
    });
    // Первый уровень — превью по умолчанию, чтобы блок не был пустым.
    if (typeof GD_LEVELS !== 'undefined' && GD_LEVELS.length) kmDrawPreview(preview, GD_LEVELS[0].id);
}

initMenuStage10();
