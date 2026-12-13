'use strict';

// ============================================================
//  ПЛАН 6 / Этап 2: глоу-спрайты вместо shadowBlur
//  ------------------------------------------------------------
//  Было: 825 ненулевых shadowBlur-установок за кадр; дорогой blur
//  считается браузером заново для каждой фигуры.
//  Стало: перехватываем примитивы перерисовки и, если у上下文 стоит
//  shadowBlur>0, рисуем вместо реального blur кэшированный радиальный
//  спрайт через source-over с подобранным alpha. Ореол визуально
//  тот же, стоимость — drawImage из атласа.
//
//  Перехват идёт на уровне самого ctx (не прототипа), поэтому
//  офскрин-контексты атласа/фона не затрагиваются.
// ============================================================

const _GLOW = {
    colors: Object.create(null),   // color -> canvas с градиентом
    count: 0,
    radius: 48,                    // спрайт 96×96
    maxColors: 96,                 // защита от разрастания кэша
    enabled: true,
};

function _glowSprite(color) {
    let c = _GLOW.colors[color];
    if (c) return c;
    if (_GLOW.count >= _GLOW.maxColors) { _GLOW.colors = Object.create(null); _GLOW.count = 0; }
    const R = _GLOW.radius, S = R * 2;
    c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(R, R, 0, R, R, R);
    grd.addColorStop(0, color);
    grd.addColorStop(0.22, color);
    grd.addColorStop(0.55, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.62;
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    _GLOW.colors[color] = c;
    _GLOW.count++;
    return c;
}

// Наложить ореол, центрированный в (cx, cy) текущего transform.
function _paintGlow(ctx, blur, color, cx, cy) {
    if (!_GLOW.enabled || blur <= 0 || !color) return;
    const sprite = _glowSprite(color);
    const R = _GLOW.radius;
    const k = Math.max(0.45, Math.min(2.6, blur / 12));
    const size = R * 2 * k;
    const prevOp = ctx.globalCompositeOperation;
    const prevAlpha = ctx.globalAlpha;
    ctx.save();
    ctx.translate(cx, cy);
    // shadowBlur в браузере — это source-over, не аддитивный lighter.
    // lighter давал белые пересвеченные центры на игроке.
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = prevAlpha * Math.min(0.6, 0.18 + blur / 55);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
    ctx.globalCompositeOperation = prevOp;
    ctx.globalAlpha = prevAlpha;
}

// Centroid примитива в локальных координатах ctx (для path-based — 0,0,
// потому что вызывающий код уже сделал translate к центру фигуры).
function _primCenter(name, args) {
    if (name === 'fillRect' || name === 'strokeRect') {
        return [args[0] + args[2] / 2, args[1] + args[3] / 2];
    }
    if (name === 'fillText' || name === 'strokeText') {
        return [args[1] || 0, args[2] || 0];
    }
    return [0, 0];
}

function installGlowOverride(targetCtx) {
    if (!targetCtx || targetCtx.__glowHooked) return () => {};
    targetCtx.__glowHooked = true;
    const prims = ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText'];
    const saved = {};

    for (const name of prims) {
        const orig = targetCtx[name];
        saved[name] = orig;
        targetCtx[name] = function (...args) {
            const blur = this.shadowBlur | 0;
            const color = this.shadowColor;
            if (blur <= 0 || !color || color === 'transparent') {
                return orig.apply(this, args);
            }
            // Гасим blur только на время самого примитива.
            this.shadowBlur = 0;
            const res = orig.apply(this, args);
            const c = _primCenter(name, args);
            _paintGlow(this, blur, color, c[0], c[1]);
            return res;
        };
    }

    return () => {
        for (const name of prims) targetCtx[name] = saved[name];
        delete targetCtx.__glowHooked;
    };
}

// ctx объявлен в 02-dom-state и доступен к моменту склейки модулей.
// uninstall на window — честный A/B и аварийный откат.
try { window.__glowUninstall = installGlowOverride(ctx); } catch (e) { /* в render ниже */ }
