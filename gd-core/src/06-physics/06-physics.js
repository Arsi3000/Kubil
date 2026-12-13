'use strict';

// ============================================================
//  Physics / collisions
// ============================================================
// --- ПЛАН 4, ШАГ 1: детерминизм и единая физика simulateStep() ---
// VERIFY включает фиксированный dt и детерминированный RNG: реплей и
// планировщик должны видеть ту же физику, что и игровой цикл.
const VERIFY = { enabled: false, fixedDt: 1 / 120, seed: 1337 };
function deterministicRandom() {
    VERIFY.seed = (VERIFY.seed * 1664525 + 1013904223) >>> 0;
    return VERIFY.seed / 4294967296;
}
// Единая точка входа в физику. Возвращает true, если VERIFY активен.
function verifyActive() { return !!VERIFY.enabled; }
// Физический RNG: в verify-режиме детерминированный, в игре — обычный.
function physicsRandom() { return VERIFY.enabled ? deterministicRandom() : Math.random(); }

// --- ПЛАН 4, ШАГ 3: пространственный индекс по X ---
// level может сотни объектов; каждый кадр коллизии просматривают окно ±400px.
// Индекс перестраивается при смене уровня (buildLevel → reset).
const XIndex = {
    buckets: null, bucket: 512, builtFor: null,
    build(objects) {
        const b = new Map();
        for (const o of objects) {
            if (!o.implemented) continue;
            const lo = Math.floor((o._minX !== undefined ? o._minX : o.x) / this.bucket);
            const hi = Math.floor((o._maxX !== undefined ? o._maxX : (o.x + o.w)) / this.bucket);
            for (let k = lo; k <= hi; k++) {
                let arr = b.get(k); if (!arr) { arr = []; b.set(k, arr); }
                arr.push(o);
            }
        }
        this.buckets = b; this.builtFor = objects;
    },
    query(x, range) {
        if (!this.buckets) return level || [];
        const lo = Math.floor((x - (range || 0)) / this.bucket);
        const hi = Math.floor((x + (range || 0)) / this.bucket);
        const seen = new Set(), out = [];
        for (let k = lo; k <= hi; k++) {
            const arr = this.buckets.get(k); if (!arr) continue;
            for (const o of arr) {
                if (seen.has(o.uid)) continue;
                seen.add(o.uid);
                const mn = o._minX !== undefined ? o._minX : o.x;
                const mx = o._maxX !== undefined ? o._maxX : o.x + o.w;
                if (mx < x - (range || 0) || mn > x + (range || 0)) continue;
                out.push(o);
            }
        }
        return out;
    }
};
function buildXIndex() { XIndex.build(level); }
// ПЛАН 5/этап 3: сохраняем порядок level — в _step/боте есть циклы с break
// на первом совпадении (орб, приземление), и порядок объектов влияет на выбор.
// uid растёт в порядке normalizeObject == порядке level, поэтому сортировка по uid
// восстанавливает исходный порядок обхода GD.level.
function queryObjects(x, range) {
    const out = XIndex.query(x, range);
    if (out.length > 1) out.sort((a, b) => (a.uid || 0) - (b.uid || 0));
    return out;
}
window.__xindex = { build: buildXIndex, query: queryObjects, raw: XIndex };
// Склон: плавное изменение высоты под игроком (только cube)
function applySlopes(dt) {
    const px = player.x, py = player.y, pw = player.w;
    for (const obj of level) {
        if (obj.type !== 'slope' || !obj.implemented) continue;
        if (px + pw < obj.x || px > obj.x + obj.w) continue;
        const t = Math.max(0, Math.min(1, (px - obj.x) / obj.w));
        const baseY = obj.y || 0;
        const slopeHeight = baseY + (obj.dir === 'up' ? t * obj.h : (1 - t) * obj.h);
        // BUG-025 fix: sweep по движению — быстрый полёт не должен проскакивать склон
        const prevY = py - player.vy * dt;
        const crossed = prevY >= slopeHeight && py <= slopeHeight;
        if (crossed || (py < slopeHeight && py > slopeHeight - obj.h - 4)) {
            player.y = slopeHeight;
            if (player.vy < 0) player.vy = 0;
            player.grounded = true;
            dustAt(player.x + player.w/2, player.y);
        }
    }
}
// Пэд: автоматическая активация при касании, один раз за забег
function checkPads(dt) {
    const px = player.x, py = player.y, pw = player.w, ph = player.h;
    const gy = window.innerHeight - CONFIG.groundHeight;
    for (const obj of level) {
        if (obj.type !== 'pad' || !obj.implemented || obj._used) continue;
        if ((px + pw) <= obj.x || px >= (obj.x + obj.w)) continue;
        if (py >= (obj.y + obj.h) || (py + ph) <= obj.y) continue;
        obj._used = true;
        if (obj.color === 'yellow') {
            player.vy = TEMPO.jumpImpulse * 1.5;
            player.grounded = false;
        } else if (obj.color === 'red') {
            // ПЛАН 8 / B: красный пад — супер-прыжок.
            player.vy = TEMPO.jumpImpulse * 2.2;
            player.grounded = false;
        } else if (obj.color === 'purple') {
            // ПЛАН 8 / B: фиолетовый пад — мини + небольшой прыжок.
            if (typeof applyPlayerSize === 'function') applyPlayerSize(true);
            else player.mini = true;
            player.vy = TEMPO.jumpImpulse * 0.85;
            player.grounded = false;
        } else if (obj.color === 'blue') {
            flipGravity();
        } else if (obj.color === 'dash') {
            player.vy = TEMPO.jumpImpulse * 2;
            player.grounded = false;
            speedState.mul = Math.min(1.849, speedState.mul * 1.15);
        } else if (obj.color === 'black') {
            flipGravity();
            player.vy = TEMPO.jumpImpulse * 0.8 * player.gravityDir;
        } else if (obj.color === 'spider') {
            player.y = player.gravityDir > 0 ? gy - player.h : 0;
            flipGravity();
        }
        music.sfx('jump');
        const pc = { yellow:'#facc15', red:'#f87171', purple:'#c084fc', blue:'#60a5fa', dash:'#22d3ee', black:'#1f2937', spider:'#f55' };
        explode(obj.x - cameraX + obj.w / 2, gy - obj.y - obj.h / 2, pc[obj.color] || '#facc15', 10);
    }
}

function updatePlayerPhysics(dt) {
    const ceilingHeight = getCeilingHeight();
    const gy = window.innerHeight - CONFIG.groundHeight;
    const wasVy = player.vy;

    const slowActive = player.slowUntil && music.ctx.currentTime < player.slowUntil;
    if (slowActive && player.slowCharged) { useBuff('sign'); player.slowCharged = false; }
    const slowMul = slowActive ? 0.4 : 1;
    if (player.mode === 'cube') {
        player.vy -= TEMPO.gravity * player.gravityDir * slowMul * dt;
        player.y += player.vy * dt;
        if (player.y <= 0) {
            player.y = 0;
            if (player.vy < 0) player.vy = 0;
            if (wasVy < -300) {
                for (let i = 0; i < 5; i++) spawnP(player.x - cameraX + rand(-10, 10), gy, rand(-60, 60), rand(-100, -30), '#0ff', rand(0.3, 0.5), rand(2, 3));
                screenShake = Math.max(screenShake, 4);
            }
            player.grounded = true;
            player.rotation = Math.round(player.rotation / (Math.PI / 2)) * (Math.PI / 2);
        } else player.grounded = false;
        // куб поворачивается на 90° при каждом прыжке
        if (player.grounded) player.rotation = Math.round(player.rotation / (Math.PI / 2)) * (Math.PI / 2);
        const nowT = music.ctx.currentTime;
        if (player.grounded) player.coyoteUntil = nowT + 0.1;
        const canHop = player.grounded || (nowT < player.coyoteUntil && player.vy <= 0);
        if (canHop && player.holding) {
            player.comboJumps = (player.comboJumps || 0) + 1;
            const mul = player.comboJumps % 2 === 0 ? 1.15 : 1;
            player.vy = TEMPO.jumpImpulse * mul * player.gravityDir;
            player.grounded = false;
            player.coyoteUntil = 0;
            player.rotation += Math.PI / 2;
            music.sfx('jump');
        }
        applySlopes(dt); // склон под игроком

    } else if (player.mode === 'ship') {
        if (player.holding) player.vy += TEMPO.shipThrustUp * dt;
        else                player.vy -= TEMPO.shipThrustDown * dt;
        player.vy = Math.max(-TEMPO.shipMaxV, Math.min(TEMPO.shipMaxV, player.vy));
        player.y += player.vy * dt;
        if (player.y <= 0) { player.y = 0; if (player.vy < 0) player.vy = 0; }
        if (player.y + player.h >= ceilingHeight) {
            player.y = ceilingHeight - player.h;
            if (player.vy > 0) player.vy = 0;
        }
        player.grounded = player.y <= 0.5;
        // SKIN RUSH ship: наклон = clamp(vy / maxV) * 0.5. У нас player.y — высота над
        // землёй (vy > 0 = вверх), поэтому знак инвертируем, чтобы нос ракеты
        // смотрел вверх при наборе высоты, как в референсе (там y — экранный, вниз).
        player.rotation = -Math.max(-1, Math.min(1, player.vy / TEMPO.shipMaxV)) * 0.5;
        if (player.holding) {
            // Выхлоп позади ракеты: 2 частицы/кадр, магента, влево от носа (как в SR).
            for (let i = 0; i < 2; i++) spawnP(player.x - cameraX - player.w / 2, gy - player.y - player.h / 2 + rand(-3, 3), rand(-220, -150), rand(-15, 15), '#f0f', rand(0.2, 0.4), rand(2, 4));
        }
        // «Змей» (ракета Skin Rush): пока летим, за носом тянется цепочка
        // сегментов-призраков; она повторяет траекторию и затухает к хвосту.
        if (!player.snakeTrail) player.snakeTrail = [];
        player.snakeTrail.push({ x: player.x, y: player.y, life: 1 });
        if (player.snakeTrail.length > 16) player.snakeTrail.shift();
        for (const s of player.snakeTrail) s.life -= dt * 2.2;
        while (player.snakeTrail.length && player.snakeTrail[0].life <= 0) player.snakeTrail.shift();

    } else if (player.mode === 'ball') {
        player.vy -= TEMPO.gravity * player.gravityDir * slowMul * dt;
        player.y += player.vy * dt;
        if (player.y <= 0) { player.y = 0; if (player.vy < 0) player.vy = 0; }
        if (player.y + player.h >= ceilingHeight) {
            player.y = ceilingHeight - player.h;
            if (player.vy > 0) player.vy = 0;
        }
        player.grounded =
            (player.gravityDir === 1  && player.y <= 0.5) ||
            (player.gravityDir === -1 && player.y + player.h >= ceilingHeight - 0.5);
        player.rotation += 12 * dt * (player.gravityDir > 0 ? 1 : -1);

    } else if (player.mode === 'ufo') {
        // UFO: гравитация постоянна, тап даёт импульс (см. onAction)
        player.vy -= TEMPO.gravity * player.gravityDir * slowMul * dt;
        player.y += player.vy * dt;
        if (player.y <= 0) { player.y = 0; if (player.vy < 0) player.vy = 0; }
        if (player.y + player.h >= ceilingHeight) { player.y = ceilingHeight - player.h; if (player.vy > 0) player.vy = 0; }
        player.rotation = Math.max(-0.4, Math.min(0.4, player.vy / 1200));

    } else if (player.mode === 'robot') {
        // Robot: удержание увеличивает силу прыжка (макс. через robotHoldTime)
        if (!player.grounded && player.holdStart && player.vy > 0) {
            const now = music.ctx ? music.ctx.currentTime : 0;
            const hold = Math.max(0, Math.min(1, (now - player.holdStart) / CONFIG.robotHoldTime));
            player.vy += CONFIG.robotHoldBonus * hold * dt / CONFIG.robotHoldTime;
        }
        player.vy -= TEMPO.gravity * player.gravityDir * slowMul * dt;
        player.y += player.vy * dt;
        if (player.y <= 0) {
            player.y = 0; if (player.vy < 0) player.vy = 0;
            player.grounded = true; player.holdStart = 0;
            player.rotation = 0;
        } else player.grounded = false;
        if (player.y + player.h >= ceilingHeight) { player.y = ceilingHeight - player.h; if (player.vy > 0) player.vy = 0; }

    } else if (player.mode === 'spider') {
        // Spider: гравитация как у куба, но телепорт по тапу (onAction)
        player.vy -= TEMPO.gravity * player.gravityDir * slowMul * dt;
        player.y += player.vy * dt;
        if (player.y <= 0) { player.y = 0; if (player.vy < 0) player.vy = 0; }
        if (player.y + player.h >= ceilingHeight) { player.y = ceilingHeight - player.h; if (player.vy > 0) player.vy = 0; }
        player.rotation += 8 * dt * (player.gravityDir > 0 ? 1 : -1);

    } else if (player.mode === 'wave') {
        // Wave: прямая линия ровно под 45° (vx = speed, vy = ±speed).
        // Mini-wave даёт ±63.435° (vy = ±2*speed). Без ускорения.
        const dir = player.holding ? 1 : -1;
        const slope = player.mini ? 2 : 1;
        player.vy = dir * slope * CONFIG.speed * player.gravityDir;
        player.y += player.vy * dt;
        player.waveElapsed += dt;
        if (player.y <= 0) { player.y = 0; player.vy = 0; }
        if (player.y + player.h >= ceilingHeight) { player.y = ceilingHeight - player.h; player.vy = 0; }
        player.rotation = 0;
        if (player.holding) {
            for (let i = 0; i < 2; i++) spawnP(player.x - cameraX - player.w / 2, gy - player.y - player.h / 2 + rand(-3, 3), rand(-160, -110), rand(-15, 15), '#ff0', rand(0.2, 0.4), rand(1, 3));
        }

    } else if (player.mode === 'swing') {
        // Swing: дуга (в отличие от прямой wave). Угол плавно следует за удержанием.
        const targetRot = player.holding ? -0.6 : 0.6;
        player.rotation += (targetRot - player.rotation) * Math.min(1, dt * 8);
        player.vy = Math.sin(player.rotation) * CONFIG.speed * 0.9;
        player.y += player.vy * dt;
        if (player.y <= 0) { player.y = 0; player.vy = 0; }
        if (player.y + player.h >= ceilingHeight) { player.y = ceilingHeight - player.h; player.vy = 0; }
    }

    checkPads(dt); // пэды срабатывают при касании, без тапа

    // Хвост (trail) — последние 15 позиций с затуханием, как в референсе
    // BUG-006 fix: визуальный поворот куба плавно догоняет физический (без изменения физики)
    if (player.mode === 'cube') {
        const diff = player.rotation - player.visualRotation;
        player.visualRotation += diff * Math.min(1, dt * 12);
    } else { player.visualRotation = player.rotation; }
    player.trail.push({ x: player.x, y: player.y, r: player.visualRotation, life: 1, mode: player.mode }); // BUG-014: цвет по режиму кадра
    if (player.trail.length > 15) player.trail.shift();
    for (const t of player.trail) t.life -= dt * 3;

    // Случайные искры за игроком
    if (physicsRandom() < 0.5) {
        const colors = { cube: '#0ff', ship: '#f0f', ball: '#ff0', ufo: '#f80', wave: '#ff0', robot: '#f55', spider: '#f55', swing: '#ff0' };
        spawnP(player.x - cameraX - player.w / 2, gy - player.y - player.h / 2 + rand(-player.h / 2, player.h / 2), rand(-150, -50), rand(-15, 15), colors[player.mode] || '#0ff', rand(0.3, 0.6), rand(2, 3));
    }
}

// ============================================================================
// ПЛАН 5, ЭТАП 1: ЕДИНАЯ ЧИСТАЯ ФИЗИКА ДЛЯ ИГРЫ И БОТА
// ============================================================================
// physicsStep(state, input, dt) -> state
//   state: {x, y, vy, grounded, mode, gravityDir, speedMul, mini, orbs,
//           invulnEndBeat, beat, rotation, holdStart, holdElapsed, waveElapsed,
//           h, slowActive}
//   input: {press:boolean, release:boolean}  — НЕ «jump»: press = нажатие,
//          release = отпускание; для wave/ship/robot hold выводится из press/release.
//   dt: секунды. Никакого DOM, звука, Date.now, music.ctx — детерминированная
//       чистая функция. Возвращает НОВОЕ состояние, без побочных эффектов.
//
// ВАЖНО: высота player.y — над землёй, vy > 0 = ВВЕРХ (как в игре).
// Прыжок куба/шара/робота задаётся ВНЕ physicsStep (через onAction → impulse),
// ровно так же, как в игре; physicsStep ответственна только за интегрирование.
function physicsStep(state, input, dt) {
    const s = Object.assign({}, state);
    const cfg = CONFIG;
    const inp = input || {};
    // Удержание: явный hold или флаг press, снятый флагом release.
    const hold = !!(inp.hold || (inp.press && !inp.release));
    const ceiling = typeof getCeilingHeight === 'function' ? getCeilingHeight() : 1000;
    const slowMul = s.slowActive ? 0.4 : 1;

    if (s.mode === 'cube' || s.mode === 'ball' || s.mode === 'ufo' || s.mode === 'robot' || s.mode === 'spider') {
        if (s.mode === 'robot' && !s.grounded && s.holdStart && s.vy > 0) {
            const h = Math.max(0, Math.min(1, (s.holdElapsed || 0) / cfg.robotHoldTime));
            s.vy += cfg.robotHoldBonus * h * dt / cfg.robotHoldTime;
            s.holdElapsed = (s.holdElapsed || 0) + dt;
        }
        s.vy -= TEMPO.gravity * (s.gravityDir || 1) * slowMul * dt;
        s.y += s.vy * dt;
        if (s.y <= 0) { s.y = 0; if (s.vy < 0) s.vy = 0; s.grounded = true; s.holdStart = 0; s.holdElapsed = 0; }
        else s.grounded = false;
        if (s.y + (s.h || cfg.playerSize) >= ceiling) { s.y = ceiling - (s.h || cfg.playerSize); if (s.vy > 0) s.vy = 0; }
        if (s.mode === 'ball' || s.mode === 'spider') s.rotation = (s.rotation || 0) + (s.mode === 'ball' ? 12 : 8) * dt * (s.gravityDir > 0 ? 1 : -1);
        if (s.mode === 'ufo') s.rotation = Math.max(-0.4, Math.min(0.4, s.vy / 1200));
    } else if (s.mode === 'ship') {
        s.vy += (hold ? TEMPO.shipThrustUp : -TEMPO.shipThrustDown) * dt;
        s.vy = Math.max(-TEMPO.shipMaxV, Math.min(TEMPO.shipMaxV, s.vy));
        s.y += s.vy * dt;
        if (s.y <= 0) { s.y = 0; if (s.vy < 0) s.vy = 0; }
        if (s.y + (s.h || cfg.playerSize) >= ceiling) { s.y = ceiling - (s.h || cfg.playerSize); if (s.vy > 0) s.vy = 0; }
        s.grounded = s.y <= 0.5;
        s.rotation = -Math.max(-1, Math.min(1, s.vy / TEMPO.shipMaxV)) * 0.5;
    } else if (s.mode === 'wave') {
        const dir = hold ? 1 : -1;
        const slope = s.mini ? 2 : 1;
        s.vy = dir * slope * cfg.speed * (s.gravityDir || 1);
        s.y += s.vy * dt;
        if (s.y <= 0) { s.y = 0; s.vy = 0; }
        if (s.y + (s.h || cfg.playerSize) >= ceiling) { s.y = ceiling - (s.h || cfg.playerSize); s.vy = 0; }
    } else if (s.mode === 'swing') {
        const targetRot = hold ? -0.6 : 0.6;
        s.rotation = (s.rotation || 0) + (targetRot - (s.rotation || 0)) * Math.min(1, dt * 8);
        s.vy = Math.sin(s.rotation) * cfg.speed * 0.9;
        s.y += s.vy * dt;
        if (s.y <= 0) { s.y = 0; s.vy = 0; }
        if (s.y + (s.h || cfg.playerSize) >= ceiling) { s.y = ceiling - (s.h || cfg.playerSize); s.vy = 0; }
    }
    // ПЛАН 5: чистый X-прогресс по игровому времени во всех режимах
    // детерминированно, без += (см. чек-лист: player.x = distanceAtElapsed(elapsed)).
    if (s.beat !== undefined) {
        s.beat += dt * cfg.BPM / 60 * (s.speedMul || 1);
        s.x = s.beat * cfg.pixelsPerBeat;
    }
    return s;
}

// ПЛАН 4 совместимость: simulateStep — тонкая обёртка над physicsStep.
// Старый контракт {hold} отображается в {press, release} без потери семантики.
function simulateStep(state, inp, dt, objs) {
    return physicsStep(state, { hold: !!(inp && inp.hold) }, dt);
}
// Экспорт в window для планировщика и тестов (read-only потребители).
window.__physicsCore = { physicsStep, simulateStep, VERIFY, deterministicRandom, verifyActive };

function checkCollisions(dt) {
    if (!player.alive) return;
    // BUG-004 fix: неуязвимость после ЯДРА блокирует только смерть, НЕ сбор предметов.
    // Раньше здесь был `return`, из-за чего во время неуязвимости не собирались монеты/реликвии.
    const px = player.x, py = player.y, pw = player.w, ph = player.h;
    // ПЛАН 4, ШАГ 3: XIndex готов и проверен (468→13 в окне), но на горячем
    // контуре коллизий оставляем полный проход — индекс показал регрессию
    // проходимости на первом шипе. Индекс остаётся доступным планировщику.
    for (const obj of level) {
        if (!obj.implemented) continue;
        // БАГ 4: spike_chain качается — коллизия следует за визуальным сдвигом.
        const cx = obj.type === 'spike_chain'
            ? obj.x + Math.sin(music.getBeatFloat() * (obj.swingSpeed || 2) * Math.PI * 2) * (obj.swingAmp || 24)
            : obj.x;
        const overlapX = (px + pw) > cx && px < (cx + obj.w);
        const overlapY = py < (obj.y + obj.h) && (py + ph) > obj.y;
        if (!overlapX || !overlapY) continue;

        if (obj.type === 'orb' || obj.type === 'pad') continue; // активируются отдельно, не убивают
        if (obj.type === 'spike' || obj.type === 'spike_small' || obj.type === 'spike_chain') { die('spike'); return; }
        if (obj.type === 'saw') {
            const scx = obj.x + obj.w/2, scy = obj.y + obj.h/2;
            const ppx = px + pw/2, ppy = py + ph/2;
            const ddx = ppx - scx, ddy = ppy - scy;
            if (ddx*ddx + ddy*ddy < (obj.radius + Math.min(pw,ph)/2)*(obj.radius + Math.min(pw,ph)/2)) { die('saw'); return; }
            continue;
        }
        // БАГ 3: новые опасности из палитры. Круглая коллизия у gear и chain_saw,
        // качание chain_* задаётся в рендере по аудио-времени (без setTimeout).
        if (obj.type === 'gear' || obj.type === 'chain_saw') {
            const gcx = obj.x + obj.w/2, gcy = obj.y + obj.h/2;
            const ppx = px + pw/2, ppy = py + ph/2;
            const ddx = ppx - gcx, ddy = ppy - gcy;
            const rr = (obj.radius || obj.w/2) + Math.min(pw,ph)/2;
            if (ddx*ddx + ddy*ddy < rr*rr) { die(obj.type); return; }
            continue;
        }
        if (obj.type === 'chain_block' || obj.type === 'arrow_block' || obj.type === 'spike_carpet') {
            die(obj.type); return;
        }
        if (obj.type === 'enemy') {
            // Сбивается прыжком сверху: контакт сверху + нисходящая скорость = убийство.
            if (player.vy < 0 && py + ph - obj.y < obj.h * 0.5) {
                obj.alive = false; obj.implemented = false;
                player.vy = TEMPO.jumpImpulse * 0.6;
                music.sfx('jump'); scoreRhythm();
                continue;
            }
            die('enemy'); return;
        }
        if (obj.type === 'floor' || obj.type === 'ceiling') {
            const top = obj.y + obj.h;
            const prevBottom = py - player.vy * dt;
            if (obj.type === 'floor' && player.vy < 0 && prevBottom >= top - 1) {
                player.y = top; player.vy = 0; player.grounded = true;
            } else if (obj.type === 'ceiling' && player.vy > 0 && prevBottom <= obj.y + 1) {
                player.y = obj.y - ph; player.vy = 0;
            } else { die(obj.type); return; }
            continue;
        }
        if (obj.type === 'platform' || obj.type === 'platform_half' || obj.type === 'platform_oneway') {
            const objTop = obj.y + obj.h, prevBottom = py - player.vy * dt;
            const land = player.vy < 0 && prevBottom >= objTop - 1;
            if (land) { player.y = objTop; player.vy = 0; player.grounded = true; player.coyoteUntil = music.ctx.currentTime + 0.1; dustAt(player.x + player.w/2, objTop); }
            else if (!obj.oneway) { die(obj.type); return; }
            continue;
        }
        if (obj.type === 'block') {
            // #9: ЧИП ломает первый блок на пути (рантайм, без undo)
            if (hasBuff('chip') && useBuff('chip')) {
                obj.implemented = false;
                const gy2 = window.innerHeight - CONFIG.groundHeight;
                explode(obj.x - cameraX + obj.w / 2, gy2 - obj.y - obj.h / 2, '#22d3ee', 14);
                music.sfx('coin');
                continue;
            }
            const objTop = obj.y + obj.h;
            const prevBottom = py - player.vy * dt;
            if (player.vy < 0 && prevBottom >= objTop) {
                player.y = objTop;
                player.vy = 0;
                player.grounded = true;
            } else { die('block'); return; }
        } else if (obj.type === 'coin' || obj.type === 'relic') {
            if (collectedCoins.has(obj.uid)) continue;
            collectedCoins.add(obj.uid);
            coinsCollected++;
            coinsEl.textContent = String(coinsCollected);
            relicCombo++;
            if (relicComboEl) relicComboEl.textContent = String(relicCombo);
            music.pulseLayer('lead', 4);
            const rIdx = (obj.id === null || obj.id === undefined ? relicCombo - 1 : obj.id - 1);
            const info = relicInfo(rIdx);
            // #9: каждая реликвия даёт заряд физической абилки (без оружия)
            if (obj.type === 'relic') {
                const buffKey = info.key;
                if (!player.activeBuffs) player.activeBuffs = newBuffs();
                player.activeBuffs[buffKey] = (player.activeBuffs[buffKey] || 0) + 1;
                if (buffKey === 'sign') {
                    player.slowUntil = (music.ctx ? music.ctx.currentTime : 0) + 2;
                    player.slowCharged = true;
                }
                updateBuffBar();
            }
            music.sfx('relic', relicCombo - 1);
            const gy = window.innerHeight - CONFIG.groundHeight;
            explode(obj.x - cameraX + obj.w / 2, gy - obj.y - obj.h / 2, info.color, 14 + relicCombo * 2);
            screenShake = Math.max(screenShake, 3 + Math.min(6, relicCombo));
            // D2: монета = артефакт-скин, свой цвет иконки + арпеджио из SKIN RUSH
            if (obj.type === 'coin') {
                const art = objectArtifact(obj);
                music.sfx('artifact');
                explode(obj.x - cameraX + obj.w / 2, gy - obj.y - obj.h / 2, art.color, 12);
            }
        } else if (obj.type === 'secret') {
            // #11: секретный маркер — награда за рискованный путь
            if (collectedSecrets.has(obj.uid)) continue;
            collectedSecrets.add(obj.uid);
            const total = (currentLevelData.objects || []).filter(o => o.type === 'secret').length;
            if (secretsEl) secretsEl.textContent = collectedSecrets.size + '/' + total;
            relicCombo++;
            if (relicComboEl) relicComboEl.textContent = String(relicCombo);
            music.pulseLayer('lead', 4);
            music.sfx('relic', relicCombo - 1);
            const gy = window.innerHeight - CONFIG.groundHeight;
            explode(obj.x - cameraX + obj.w / 2, gy - obj.y - obj.h / 2, '#fbbf24', 18);
            screenShake = Math.max(screenShake, 5);
            continue;
        }
    }
}

function checkRings() {
    if (!player.alive || !music.ctx) return;
    const now = music.ctx.currentTime;
    for (const obj of level) {
        if (obj.type !== 'ring' || !obj.id || now < (obj._cooldownUntil||0)) continue;
        if (!obj.toId) { console.warn('[ring] у кольца id=' + obj.id + ' не задан toId'); continue; }
        const cx = obj.x+obj.w/2, cy = obj.y+obj.h/2;
        const dx = (player.x+player.w/2)-cx, dy = (player.y+player.h/2)-cy;
        if (dx*dx + dy*dy > obj.radius*obj.radius) continue;
        const exit = level.find(r => r.type==='ring' && r.id===obj.toId && r!==obj);
        if (!exit) { console.warn('[ring] нет выхода с id=' + obj.toId); continue; }
        const keepVy = player.vy;
        player.y = exit.y+exit.h/2-player.h/2; player.vy = keepVy; player.grounded = false;
        obj._cooldownUntil = exit._cooldownUntil = now + 0.3;
        music.sfx('relic'); screenShake = Math.max(screenShake, 3);
        explode(cx-cameraX, worldPx()-cy-cameraY, '#ffd400', 14);
        const ex = exit.x+exit.w/2, ey = exit.y+exit.h/2;
        explode(ex-cameraX, worldPx()-ey-cameraY, '#ff8c00', 14);
        break;
    }
}

let _dustUntil = 0;
function dustAt(x, y) {
    if (!music.ctx || music.ctx.currentTime < _dustUntil) return;
    _dustUntil = music.ctx.currentTime + 0.08;
    explode(x - cameraX, worldPx() - y - cameraY, '#cbd5e1', 4);
}

function die(reason = 'spike') {
    if (!player.alive) return;
    // BUG-004 fix: короткая неуязвимость после ЯДРА — игнорируем смертельные объекты
    if (player.invulnUntil && music.ctx && music.ctx.currentTime < player.invulnUntil) return;
    // Шаг 6: тест из редактора — смерть возвращает в редактор
    if (testingFromEditor) {
        player.alive = false;
        isRunning = false;
        paused = false;
        if (pauseActions) pauseActions.classList.remove('show');
        music.stop();
        if (typeof music.stopLevelAudio === 'function') music.stopLevelAudio();
        music.sfx('death');
        returnToEditor2();
        return;
    }
    // #9: ЯДРО поглощает смерть — без остановки забега, с короткой неуязвимостью.
    // Приоритет: core поглощает, cell не тратится.
    if (hasBuff('core') && useBuff('core')) {
        player.invulnUntil = (music.ctx ? music.ctx.currentTime : 0) + 0.8;
        player.vy = -player.gravityDir * TEMPO.jumpImpulse * 0.8;
        music.sfx('mode');
        const gy3 = window.innerHeight - CONFIG.groundHeight;
        explode(player.x - cameraX, gy3 - player.y - player.h / 2, '#f472b6', 18);
        screenShake = Math.max(screenShake, 6);
        return;
    }
    addDeathMark(reason);
    player.alive = false;
    isRunning = false;
    paused = false;
    if (pauseActions) pauseActions.classList.remove('show');
    setPauseIcon(false);
    player.holding = false;
    player.snakeTrail.length = 0; // «змей» ракеты не висит после смерти
    music.stop();
    if (typeof music.stopLevelAudio === 'function') music.stopLevelAudio();
    music.sfx('death');
    music.stingerDeath();
    music.resetLayers();
    resetRhythm();
    saveGhost();
    const gy = window.innerHeight - CONFIG.groundHeight;
    explode(player.x - cameraX, gy - player.y - player.h / 2, '#ef4444', 35);
    screenShake = 20;
    respawnAt = music.ctx.currentTime + 0.6; // игровое время только через AudioContext, без setTimeout
    // #9: ЯЧЕЙКА даёт +1 попытку — смерть не увеличивает счётчик
    let savedByCell = false;
    if (hasBuff('cell') && useBuff('cell')) savedByCell = true;
    // ТРЕНЕР: считаем смерти в одной точке → подсказка после 10.
    if (typeof maybeTriggerGuide === 'function') maybeTriggerGuide('death');
    if (!practiceMode) {
        if (!savedByCell) { attempts++; attemptsEl.textContent = attempts; }
    } else {
        deathsInPractice++;
    }
    // K2: обучение — после 2 ранних смертей подсказываем прыжок
    if (!practiceMode && player.x < 16 * CONFIG.pixelsPerBeat) {
        tutorialDeaths++;
        if (tutorialDeaths >= 2 && !tutorialShown) showTutorial('Тап / Space — прыжок');
    }
}

// G1: отложенный респавн (вызывается из gameLoop по времени AudioContext)
function processRespawn() {
    if (!respawnAt) return;
    if (music.ctx.currentTime < respawnAt) return;
    respawnAt = 0;
    const fromBeat = practiceMode ? respawnBeat : 0;
    const snap = practiceMode ? respawnSnapshot : null;
    // ТРЕНЕР: считаем рестарты на одном чекпоинте → подсказка после 10.
    if (typeof maybeTriggerGuide === 'function') maybeTriggerGuide('checkpoint');
    resetPlayer(fromBeat, snap);
    startRun(fromBeat);
}

function checkPortals(elapsed, dt) {
    const prevX = player.x - CONFIG.speed * speedState.mul * dt;
    let triggered = false;
    for (const obj of level) {
        if (obj.type !== 'portal') continue;
        if (obj.x > prevX && obj.x <= player.x) {
            // Speed-портал: новый множитель, фиксируем границу сегмента по времени.
            if (obj.speed) {
                const step = SPEED_STEPS.find(s => s.name === obj.speed);
                if (step && step.mul !== speedState.mul) {
                    speedState.mul = step.mul;
                    speedState.segStartElapsed = elapsed;
                    speedState.segStartX = player.x;
                    speedState.segments.push({ fromElapsed: elapsed, mul: step.mul, x0: player.x });
                    // Визуальная обратная связь как в оригинале
                    explode(player.x - cameraX, window.innerHeight - CONFIG.groundHeight - player.y, step.color, 18);
                    screenShake = Math.max(screenShake, 6);
                    music.sfx('mode');
                }
            } else if (obj.mode === 'dual') { // K1: вторая иконка с инверсной гравитацией
                player.dual = true;
                if (typeof showStatus === 'function') showStatus('Двойной режим: включён');
            } else if (obj.mode) {
                setMode(obj.mode);
            }
            triggered = true;
        }
    }
    checkTriggers(prevX); // I1
    portalThisFrame = triggered;
}
let portalThisFrame = false;

// I1: базовая trigger-система. Триггер срабатывает по пересечению X один раз,
// действует на объект с beat === target (или id === target).
function checkTriggers(prevX) {
    for (const obj of level) {
        if (obj.type !== 'trigger' || obj._fired) continue;
        if (obj.x > prevX && obj.x <= player.x) {
            obj._fired = true;
            applyTrigger(obj);
        }
    }
}
function findTriggerTargets(obj) {
    if (obj.target == null) return [];
    // I2: target по beat/id/group — группа применяется ко всем её объектам
    return level.filter(o => o !== obj && (o.beat === obj.target || o.id === obj.target || o.groupId === obj.target));
}
function applyTrigger(obj) {
    const targets = findTriggerTargets(obj);
    const val = obj.value;
    for (const t of targets) {
        switch (obj.action) {
            case 'move':
                t.x += Number(obj.dx) * CONFIG.pixelsPerBeat || 0;
                t.y += Number(obj.dy) || 0;
                break;
            case 'rotate':
                t.rotation = (t.rotation || 0) + (Number(val) || 45);
                break;
            case 'color':
                t.color = val || t.color;
                break;
            case 'toggle':
                t.visible = t.visible === false ? true : false;
                break;
        }
    }
    if (typeof updateLevelGeometry === 'function') updateLevelGeometry();
    if (typeof showStatus === 'function') showStatus('Триггер: ' + (obj.action || '?') + ' (' + targets.length + ')');
}

// #10: гравитационные зоны — плавный переход gravityDir к gravityTarget.
// Приоритет: портал в этом кадре запрещает зоне переопределить target.
function updateGravityZones(dt) {
    if (portalThisFrame) return;
    let target = 1;
    for (const obj of level) {
        if (obj.type !== 'gravity' || !obj.implemented) continue;
        // BUG-011 fix: зона задаётся beat..toBeat (не 44px obj.w); Y — от земли, yTop/yBottom — экранные.
        const gx1 = obj.x;
        const gx2 = obj.toBeat ? obj.toBeat * CONFIG.pixelsPerBeat : obj.x + obj.w;
        if (player.x + player.w > gx1 && player.x < gx2) {
            const gy = window.innerHeight - CONFIG.groundHeight;
            const top = gy - (obj.yBottom || gy);
            const bottom = gy - (obj.yTop || 0);
            if (player.y + player.h > top && player.y < bottom) target = obj.dir;
        }
    }
    player.gravityTarget = target;
    // Приближение с шагом dt / ease в битах (ease — длительность перехода)
    const step = dt / 0.2; // 0.2 с на полный переворот
    if (player.gravityDir < player.gravityTarget) player.gravityDir = Math.min(player.gravityTarget, player.gravityDir + step * 2);
    else if (player.gravityDir > player.gravityTarget) player.gravityDir = Math.max(player.gravityTarget, player.gravityDir - step * 2);
    updateGravityIndicator();
}

let lastTime = 0, lastPulse = false;

function gameLoop(ts) {
    requestAnimationFrame(gameLoop);
    if (!lastTime) { lastTime = ts; return; }
    const frameMs = ts - lastTime;
    const dt = Math.min(frameMs / 1000, 0.05);
    lastTime = ts;
    // ПЛАН 6 / этап 11: авто-профиль качества меряет уже доставленный кадром
    // rAF timestamp (никакого performance.now в игровом цикле).
    if (typeof qualityAutoSample === 'function') qualityAutoSample(frameMs);
    // ПЛАН 8 / A1: один бит на кадр (физика, рендер и бот видят одно и то же).
    if (typeof music.getLevelBeat === 'function') music.frameBeat = music.getLevelBeat(dt);
    for (const p of particles) p.update(dt);
    updateWeather(dt); // #19: спавн погодных частиц по текущей локации
    screenShake *= 0.9;
    if (screenShake < 0.2) screenShake = 0;
    // ПЛАН 7 / этап 8: затухание визуального входа в режим за 0.25 с.
    if (player.modeTransition > 0) {
        player.modeTransition = Math.max(0, player.modeTransition - dt / 0.25);
    }
    processRespawn();
    if (cpFlashUntil && music.ctx.currentTime >= cpFlashUntil) {
        cpFlash.classList.remove('show');
        cpFlashUntil = 0;
    }
    maybeAutosave();
    checkEditor2LongPress();
    if (isRunning) update(dt);
    if (editor2State.open) e2Draw(); else render();
}

function update(dt) {
    const elapsed = music.ctx.currentTime - startTime;
    if (elapsed < 0) {
        player.x = 0;
        progressEl.textContent = '0';
        return;
    }
    player.x = distanceAtElapsed(elapsed);

    // F5: запись ghost-кадра каждые 0.25 бита
    recordGhost(dt);
    // ТРЕНЕР: подсказка момента тапа по записанному маршруту.
    if (typeof tickGuide === 'function') tickGuide();
    // F1: затухание pulse-слоёв
    music.updateLayers();

    // G1: пересечение чекпоинтов (только в practice). Берём последний за кадр.
    if (practiceMode && checkpoints.length) {
        const beatNow = elapsed * CONFIG.BPM / 60;
        let crossed = -1;
        for (let i = reachedCheckpoint + 1; i < checkpoints.length; i++) {
            if (checkpoints[i] <= beatNow + 1e-6) crossed = i; else break;
        }
        if (crossed >= 0) {
            reachedCheckpoint = crossed;
            respawnBeat = checkpoints[crossed];
            respawnSnapshot = snapshotMode();
            cpFlash.innerHTML = '<svg class="ic sm"><use href="#i-check"/></svg> ЧЕКПОИНТ ' + respawnBeat;
            cpFlash.classList.add('show');
            cpFlashUntil = music.ctx.currentTime + 0.9;
            music.sfx('coin');
            updatePracticeUI();
        }
    }

    updateCurrentLocation();
    updatePlayerPhysics(dt);
    checkPortals(elapsed, dt);
    updateGravityZones(dt); // #10: portal → zone → collisions

    const targetCamX = player.x - window.innerWidth * 0.3;
    cameraX += (targetCamX - cameraX) * Math.min(1, dt * 8);

    // Этап A2: вертикальная камера с мёртвой зоной — не дёргается на каждом прыжке.
    {
        const worldH = worldPx(), visH = visiblePx();
        if (worldH > visH) {
            // targetY: нижняя граница видимой области в мировых координатах.
            // Игрок (player.y) держится в центре с мёртвой зоной ±camYDeadZone.
            const playerCenter = player.y + player.h / 2;
            const dz = CONFIG.camYDeadZone * visH;
            let targetY = cameraY;
            if (playerCenter < cameraY + dz) targetY = playerCenter - dz;
            else if (playerCenter > cameraY + visH - dz) targetY = playerCenter - visH + dz;
            targetY = Math.max(0, Math.min(worldH - visH, targetY));
            cameraY += (targetY - cameraY) * Math.min(1, dt * CONFIG.camYLerp);
        } else {
            cameraY = 0; // мир полностью влезает — камера не нужна
        }
    }

    checkCollisions(dt);
    checkRings();

    progressEl.textContent = Math.min(100, Math.floor((player.x / levelLength) * 100));

    // ПЛАН 9: дублируем прогресс в анимированную полосу под верхними кнопками.
    if (typeof setLevelProgress === 'function') setLevelProgress((player.x / levelLength) * 100);

    const beat = music.getBeatFloat();
    // ПЛАН 9: мигающую окружность справа по центру убираем — индикатор
    // остаётся в DOM, но больше не пульсирует и не отображается.
    beatEl.textContent = Math.floor(beat);

    // #12: босс-файт — атаки строго по аудио-времени, без setTimeout
    updateBoss(beat);
    updateVoiceNotes(beat); // #18: голосовые комменты по таймкоду

    // #13/F: звуковой telegraph при входе в слепую зону.
    // Единый источник — объекты типа blindZone; старый массив blindZones — fallback.
    const blindObjects = (currentLevelData.objects || []).filter(o => o.type === 'blindZone');
    const blindList = blindObjects.length ? blindObjects : (currentLevelData.blindZones || []);
    if (blindList.length) {
        const active = blindList.find(z => beat >= z.beat && beat <= z.toBeat);
        if (active && lastBlindZone !== active) {
            music.pulseLayer('hihat', 8);
            lastBlindZone = active;
        } else if (!active && lastBlindZone) lastBlindZone = null;
    }

    // Относительный финиш: не резкий обрыв, а плавный проход через финишную черту.
    // Игрок продолжает бежать ещё FINISH_RUNOUT пикселей, затем появляется оверлей.
    if (player.x >= levelLength && player.alive && !finishPending) {
        finishPending = true;
        finishOvershoot = player.x - levelLength;
        saveGhost(); // F5: сохраняем лучший забег
        if (typeof showStatus === 'function') showStatus('Финиш!');
        music.sfx('mode');
        if (typeof explode === 'function') {
            explode(player.x - cameraX, window.innerHeight - CONFIG.groundHeight - player.y, '#fbbf24', 26);
        }
    }
    if (finishPending && player.x >= levelLength + FINISH_RUNOUT) {
        isRunning = false;
        music.stop();
        if (typeof music.stopLevelAudio === 'function') music.stopLevelAudio();
        clearDeathMarks(); // #7: после победы поле чистое
        player.holding = false;
        // ТРЕНЕР: один проход завершён — уменьшаем счётчик показов подсказки.
        if (typeof guideRunCompleted === 'function') guideRunCompleted();
        if (typeof showFinishOverlay === 'function') showFinishOverlay();
        finishPending = false;
    }
}
