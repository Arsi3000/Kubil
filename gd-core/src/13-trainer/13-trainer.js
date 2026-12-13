// ---------- Шаг 1. Публичный API для тренера ----------
// Всё, что нужно боту — читать состояние и уметь делать тап.
window.GD = {
    get player()    { return player; },
    get level()     { return level; },
    get CONFIG()    { return CONFIG; },
    get music()     { return music; },
    get isRunning() { return isRunning; },
    get isPaused()  { return paused; },
    levelHash() { return levelHash(); },
    // Тап извне вызывает тот же код, что и тап игрока (звук, scoreRhythm, combo).
    jump() {
        if (typeof onAction === 'function') onAction('down');
        // ПЛАН 5/этап 6: атрибуция ошибки игрока относительно маршрута.
        if (typeof window.__trainerStage6 !== 'undefined' && !routeBot.active) {
            try { window.__trainerStage6.attributeTap(GD.music.getBeatFloat()); } catch (e) {}
        }
    },
    release() {
        if (typeof onAction === 'function') onAction('up');
    }
};

// ---------- РЕЖИМЫ И КОНСТАНТЫ ПОДСКАЗКИ ----------
const TRAIN_GUIDE_KEY   = 'gd_guide_';       // + levelHash()
const TRAIN_STREAK_KEY  = 'gd_guide_streak_'; // + levelHash(): {key, n}
const TRAIN_HINT_RUNS   = 5;                 // показывать подсказку 5 проходов
const TRAIN_DEATH_TRIGGER = 10;              // 10 смертей в одной точке
const TRAIN_CP_TRIGGER    = 10;              // 10 рестартов на одном чекпоинте

// ---------- Шаг 2. Класс RouteBot ----------
class RouteBot {
    constructor() {
        this.active = false;
        this.plan = [];            // [{beat, jump, orb}] — что жать в ближайшие 2 бита
        this.samples = [];         // плоский [b,y,modeCode,dead, ...] для ghost
        this.actions = [];         // [{beat}] — все тапы за проход
        this.stepDt = 1 / 240;     // шаг симуляции
        this.beamWidth = 64;
        this.beamWidthMax = 1024;   // предел расширения на провале
        this.solveBudgetMs = 1200;  // сколько можно потратить на один поиск
        this.chunkBeats = 4;       // длинный горизонт для ковров шипов/лестниц платформ
        this.sampleStep = 0.25;
        this._lastSampleBeat = -1;
        this._lastPlanBeat = -1;
        this._saved = false;
        this._failLogged = false;
        // ПЛАН 5/этапы 3–5: метрики решателя. Время — из игрового
        // AudioContext.currentTime (единый источник времени игрового цикла).
        this._timing = [];
        this._jitterStats = { checked: 0, fragile: 0 };
    }

    start() {
        if (!GD.isRunning || !player.alive) return false;
        // Включаем практику через реальный путь UI: респавн на чекпоинте, а не в начало.
        // Так бот мой iteratively проходит уровень и в итоге финиширует → сохранит маршрут.
        if (typeof practiceToggle !== 'undefined' && !practiceToggle.checked) {
            practiceToggle.checked = true;
            practiceToggle.dispatchEvent(new Event('change'));
        }
        // Чекпоинты каждые 16 битов: с 8-битовыми бот респавнится прямо перед
        // непреодолимым с места ковром шипов и застревает. 16 битов дают разгон.
        try {
            if (typeof levelLength !== 'undefined' && typeof checkpoints !== 'undefined') {
                const lastBeat = Math.floor(levelLength / GD.CONFIG.pixelsPerBeat);
                const cps = [];
                for (let b = 16; b < lastBeat; b += 16) cps.push(b);
                checkpoints = cps;
                reachedCheckpoint = -1; respawnBeat = 0; respawnSnapshot = null;
            }
        } catch (e) {}
        this.active = true;
        this.plan = []; this.samples = []; this.actions = [];
        this._lastSampleBeat = -1; this._lastPlanBeat = -1;
        this._saved = false; this._failLogged = false;
        this._bestSavedBeat = 0;
        this._replan();
        return true;
    }

    stop() { this.active = false; GD.release(); }

    // вызывать каждый кадр из отдельного rAF-цикла
    // Две шкалы времени, и их нельзя путать:
    //   xBeat  — положение игрока в битах (player.x / pixelsPerBeat). Настоящий
    //            «где я на уровне»: объекты расставлены в пикселях, и планировщик
    //            обязан считать от него, иначе план строится не для того игрока.
    //   mBeat  — музыка. Нужна только для записи действий и призрака (подсказка
    //            сравнивает их со временем музыки).
    // Замер 13.12: xBeat отстаёт от музыки на 0,20–0,23 бита (~45 px), а после
    // респавна расходится на 585 px. Отсюда 33–58% провалов _beam.
    xBeat() { return GD.player.x / GD.CONFIG.pixelsPerBeat; }

    tick() {
        if (!this.active || !GD.isRunning || !GD.player.alive) return;
        const beat = this.xBeat();      // шкала планирования и исполнения
        const mBeat = GD.music.getBeatFloat();  // шкала записи

        // Респавн/чекпоинт: бит откатился назад — старый план недействителен.
        if (this._lastPlanBeat !== undefined && beat < this._lastPlanBeat - 0.15) {
            this.plan = [];
            this._failLogged = false;
            this._lastPlanBeat = beat;
            this._lastSampleBeat = -1; // заново ведём ghost-запись с чекпоинта
            // Урезаем actions/samples до текущего бита — иначе маршрут будет немонотонный.
            while (this.actions.length && this.actions[this.actions.length - 1].beat > beat) this.actions.pop();
            const g = this.samples;
            this.samples = [];
            for (let i = 0; i < g.length; i += 4) if (g[i] <= beat) this.samples.push(g[i], g[i+1], g[i+2], g[i+3]);
        }
        this._sample(mBeat);

        // Перепланируем, когда план исчерпан или мы ушли далеко от его начала.
        if (!this.plan.length || beat - this._lastPlanBeat >= this.chunkBeats - 0.25) {
            this._replan();
            if (!this.plan.length) return;
        }

        // Выполняем ближайшее действие строго по биту.
        const next = this.plan[0];
        if (beat >= next.beat - 0.008) {
            if (player.mode === 'ship') {
                // Ракета: держим тягу, пока план говорит «прыжок»; отпускаем иначе.
                GD.jump();
            } else {
                // Куб/шар/робот: тап = down + сразу up, иначе holding залипнет
                // и даст бесконечные прыжки (кузнечик) после приземления.
                if (next.orb) this._tapOrb(); else GD.jump();
                GD.release();
            }
            this.actions.push({ beat: +mBeat.toFixed(3) });
            this.plan.shift();
        } else if (player.mode === 'ship') {
            GD.release(); // план сказал «не тянуть» — отпускаем
        }

        // Автосохранение: финиш ИЛИ новый рекорд прогресса (хоть и не до 100%).
        const prog = (GD.player.x / (levelLength || 1)) * 100;
        if (prog >= 100) this.finish();
        else if (beat > (this._bestSavedBeat || 0) + 2 && this.actions.length) {
            this._bestSavedBeat = beat;
            this._persist(false);
        }
    }

    _tapOrb() {
        // Орб съедает тап — дергаем тот же путь, что и игрок.
        if (typeof tryActivateOrb === 'function') tryActivateOrb();
        else GD.jump();
    }

    _sample(beat) {
        if (beat - this._lastSampleBeat < this.sampleStep) return;
        this._lastSampleBeat = beat;
        const p = GD.player;
        this.samples.push(
            +beat.toFixed(3), +p.y.toFixed(1),
            p.mode === 'cube' ? 0 : p.mode === 'ship' ? 1 : p.mode === 'ball' ? 2 : 3,
            p.alive ? 0 : 1
        );
    }

    _replan() {
        const p = GD.player;
        // Practice-респавн даёт 2 с неуязвимости — симуляция должна это учитывать,
        // иначе beam считает spike/gear сразу после чекпоинта смертельными.
        let invulnEndBeat = 0;
        if (p.invulnUntil && GD.music.ctx && GD.music.ctx.currentTime < p.invulnUntil) {
            const sec = p.invulnUntil - GD.music.ctx.currentTime;
            invulnEndBeat = this.xBeat() + sec * GD.CONFIG.BPM / 60;
        }
        const start = {
            beat: this.xBeat(),
            y: p.y, vy: p.vy || 0,
            grounded: !!p.grounded,
            mode: p.mode || 'cube',
            gravityDir: p.gravityDir || 1,
            orbs: (typeof collectedOrbs !== 'undefined') ? new Set(collectedOrbs) : new Set(),
            invulnEndBeat,
        };
        // ПЛАН 5/этап 3: время решателя меряем игровым временем (AudioContext),
        // без performance.now/Date.now в игровом цикле.
        const solveT0 = GD.music.ctx ? GD.music.ctx.currentTime : 0;
        const plan = this._beam(start, this.chunkBeats);
        const solveMs = (GD.music.ctx ? GD.music.ctx.currentTime : 0) * 1000 - solveT0 * 1000;
        this._timing.push(solveMs);
        if (this._timing.length > 200) this._timing.shift();
        this.plan = plan || [];
        this._lastPlanBeat = start.beat;
        if (!plan && !this._failLogged) {
            this._failLogged = true;
            // Retry с удвоенным горизонтом, если чанк не нашёл путь.
            const wider = this._beam(start, this.chunkBeats * 2);
            if (wider) { this.plan = wider; this.chunkBeats *= 2; }
        }
    }

    // Адаптивная ширина луча: узкие места требуют точности тайминга, и на 64
    // состояниях решение просто не доживает. Но широкий луч дорог, поэтому
    // расширяемся только после провала и только пока не вышли из бюджета.
    _beam(start, beats) {
        const budget = this.solveBudgetMs || 1200;
        const t0 = performance.now();
        let w = this.beamWidth;
        while (true) {
            const plan = this._beamOnce(start, beats, w);
            if (plan) return plan;
            if (w >= this.beamWidthMax || performance.now() - t0 > budget) return null;
            w = Math.min(w * 2, this.beamWidthMax);
        }
    }

    _beamOnce(start, beats, width) {
        const cfg = GD.CONFIG;
        const stepBeats = this.stepDt * cfg.BPM / 60;
        const steps = Math.ceil(beats / stepBeats);

        // held — держим ли кнопку прямо сейчас. Нужен, чтобы считать НАЖАТИЯ,
        // а не кадры: удержание это одно действие, а не 240 в секунду.
        let beam = [{ s: start, actions: [], held: false }];
        for (let i = 0; i < steps; i++) {
            const next = [];
            for (const node of beam) {
                for (const jump of [false, true]) {
                    const ns = this._step(node.s, jump);
                    if (this._collides(ns)) continue;
                    // Событие ввода, а не кадр. Раньше здесь копилось по действию
                    // на КАЖДЫЙ шаг удержания: штраф -0.05×240 за секунду, и все
                    // прыгающие ветки вылетали из луча. Итог — бот не мог прыгнуть
                    // (33% успеха _beam, смерть на первом же шипе).
                    const press = jump && !node.held;
                    const acts = press
                        ? [...node.actions, { beat: +(start.beat + i * stepBeats).toFixed(3) }]
                        : node.actions;
                    next.push({ s: ns, actions: acts, held: jump, score: this._score(ns, acts) });
                }
            }
            if (!next.length) return null;              // все умерли в этом чанке
            // Дедупликация: без неё луч вырождается в 64 копии ОДНОЙ траектории
            // (x от прыжка не зависит, а отличие по y быстро схлопывается), и
            // решение «когда прыгнуть» просто не доживает до нужного места.
            // Ключ — состояние, а не путь: из одинаковых состояний берём лучшее.
            const seen = new Map();
            for (const n of next) {
                const k = (n.s.beat * 2 | 0) + '|' + (n.s.y | 0) + '|' +
                          (n.s.vy / 10 | 0) + '|' + (n.held ? 1 : 0);
                const prev = seen.get(k);
                if (!prev || n.score > prev.score) seen.set(k, n);
            }
            const uniq = [...seen.values()];
            uniq.sort((a, b) => b.score - a.score);
            // Ещё одна страховка от вырождения: не даём лучу заполниться
            // состояниями одной высоты. Иначе исчезает сама возможность
            // «прыгнуть на полтакта раньше» — а именно она и нужна у шипов.
            const perBand = Math.max(2, Math.ceil(width / 8));
            const bands = new Map();
            const kept = [];
            for (const n of uniq) {
                const band = Math.round(n.s.y / (cfg.blockUnit * 0.5));
                const c = bands.get(band) || 0;
                if (c >= perBand) continue;
                bands.set(band, c + 1);
                kept.push(n);
                if (kept.length >= width) break;
            }
            beam = kept.length ? kept : uniq.slice(0, width);
        }
        return beam[0].actions;
    }

    // Симуляция физики через ЕДИНУЮ чистую physicsStep (ПЛАН 5, этап 1).
    // Больше нет отдельной «почти копии» updatePlayerPhysics: и игра, и бот
    // считают интеграцию одним и тем же кодом. Здесь остаётся только то,
    // чего нет в чистой физике: орбы, порталы и приземление на платформы.
    _step(s, jump) {
        const cfg = GD.CONFIG, dt = this.stepDt;
        const core = window.__physicsCore;
        const speedMul = s.speedMul || 1, gravityDir0 = s.gravityDir || 1;
        // Прогноз X на конец шага — орбы и порталы проверяются по этой позиции,
        // как в игре (сначала beat, потом интеграция Y).
        const nextBeat = s.beat + dt * cfg.BPM / 60 * speedMul;
        const px = nextBeat * cfg.pixelsPerBeat;

        // Копируем Set орбов один раз — ветви beam не должны делить использованные.
        const orbs = s.orbs ? new Set(s.orbs) : new Set();
        let vy = s.vy, grounded = s.grounded, gravityDir = gravityDir0;
        let mode = s.mode, mini = !!s.mini, sm = speedMul, orbConsumed = false;

        // Орб съедает тап и даёт импульс (как tryActivateOrb в 05-input).
        if (jump) {
            // ПЛАН 5/этап 3: пространственный индекс вместо полного перебора level.
            for (const o of queryObjects(px, cfg.playerSize)) {
                if (!o.implemented || o.type !== 'orb') continue;
                if (orbs.has(o.uid)) continue;
                if (!((px + cfg.playerSize) > o.x && px < (o.x + o.w) &&
                      s.y < (o.y + o.h) && (s.y + cfg.playerSize) > o.y)) continue;
                orbs.add(o.uid);
                if (o.color === 'yellow') { vy = TEMPO.jumpImpulse; grounded = false; }
                else if (o.color === 'red') { vy = TEMPO.jumpImpulse * 1.5; grounded = false; }
                else if (o.color === 'green') { // ПЛАН 8 / B: реверс + откат
                    gravityDir = -gravityDir;
                    vy = TEMPO.jumpImpulse * 0.9 * gravityDir; grounded = false;
                }
                else if (o.color === 'dash') { vy = TEMPO.jumpImpulse * 0.5; grounded = false; }
                else if (o.color === 'blue' || o.color === 'black') {
                    gravityDir = -gravityDir;
                    if (o.color === 'black') vy = TEMPO.jumpImpulse * 0.6 * gravityDir;
                }
                orbConsumed = true;
                break;
            }
        }

        // Прыжок ДО интеграции — в игре onAction ставит player.vy, затем идёт
        // updatePlayerPhysics. Это критично для тайминга; после интеграции даёт дрейф.
        if (!orbConsumed && jump && grounded) {
            const impulse = mode === 'ball' ? TEMPO.ballImpulse
                          : mode === 'robot' ? TEMPO.robotJump
                          : mode === 'ufo' ? TEMPO.ufoImpulse
                          : TEMPO.jumpImpulse;
            if (mode === 'cube' || mode === 'ball' || mode === 'robot' || mode === 'ufo') {
                vy = impulse * gravityDir;
                grounded = false;
            }
        }

        // ПЛАН 8 / B: пады красный (супер-прыжок) и фиолетовый (мини).
        // Активируются при касании, без тапа; uid в orbs — защита от повтора.
        for (const o of queryObjects(px, cfg.playerSize)) {
            if (!o.implemented || o.type !== 'pad' || orbs.has(o.uid)) continue;
            if (!((px + cfg.playerSize) > o.x && px < (o.x + o.w) &&
                  s.y < (o.y + o.h) && (s.y + cfg.playerSize) > o.y)) continue;
            orbs.add(o.uid);
            if (o.color === 'red') { vy = TEMPO.jumpImpulse * 2.2; grounded = false; }
            else if (o.color === 'purple') { mini = true; vy = TEMPO.jumpImpulse * 0.85; grounded = false; }
        }

        // Порталы: mode, speed (speedState.mul), gravity, mini.
        for (const o of queryObjects(px, cfg.playerSize)) {
            if (!o.implemented || o.type !== 'portal') continue;
            if (!((px + cfg.playerSize) > o.x && px < (o.x + o.w))) continue;
            if (o.mode) mode = o.mode;
            if (o.speed) {
                const step = (typeof SPEED_STEPS !== 'undefined')
                    ? SPEED_STEPS.find(sp => sp.name === o.speed) : null;
                sm = step ? step.mul : 1;
            }
            if (o.gravity) gravityDir = o.gravity === -1 ? -1 : 1;
            if (o.mini !== undefined) mini = !!o.mini;
        }

        // ЕДИНАЯ физика: accelerating + интеграция Y + детерминированный X.
        const ns = core.physicsStep({
            beat: s.beat, x: s.beat * cfg.pixelsPerBeat,
            y: s.y, vy, grounded,
            mode, gravityDir, speedMul: sm, mini,
            h: s.h || cfg.playerSize, slowActive: !!s.slowActive,
            rotation: s.rotation || 0, holdStart: s.holdStart || 0,
            holdElapsed: s.holdElapsed || 0, waveElapsed: s.waveElapsed || 0,
            orbs, invulnEndBeat: s.invulnEndBeat || 0,
        }, { hold: !!jump }, dt);
        ns.orbs = orbs;
        ns.invulnEndBeat = s.invulnEndBeat || 0;

        // Приземление на платформу/блок: сверху + нисходящая скорость → стать на крышку.
        if (ns.vy <= 0) {
            const prevBottom = s.y - s.vy * dt;
            for (const o of queryObjects(ns.x, cfg.playerSize)) {
                if (!o.implemented) continue;
                if (o.type !== 'platform' && o.type !== 'platform_half' &&
                    o.type !== 'platform_oneway' && o.type !== 'block' && o.type !== 'floor') continue;
                const objTop = (o.y || 0) + (o.h || cfg.blockUnit);
                if (prevBottom < objTop - 1 || ns.y > objTop) continue;
                if (!((ns.x + cfg.playerSize) > o.x && ns.x < (o.x + o.w))) continue;
                ns.y = objTop; ns.vy = 0; ns.grounded = true;
                break;
            }
        }
        return ns;
    }

    _collides(s) {
        const cfg = GD.CONFIG;
        if (s.invulnEndBeat && s.beat < s.invulnEndBeat) return false; // practice-неуязвимость
        const px = s.beat * cfg.pixelsPerBeat;   // левый край игрока
        const py = s.y;                           // низ игрока
        const ps = cfg.playerSize;
        for (const o of GD.level) {
            if (!o.implemented || o.deco) continue;
            const ob = o.beat !== undefined ? o.beat : (o.x || 0) / cfg.pixelsPerBeat;
            if (Math.abs(s.beat - ob) > 2) continue;   // быстрый фильтр по X
            const ox = o.x, oy = o.y || 0, ow = o.w || cfg.blockUnit, oh = o.h || cfg.blockUnit;
            const overlapX = px + ps > ox && px < ox + ow;
            const overlapY = py + ps > oy && py < oy + oh;
            if (!overlapX || !overlapY) continue;

            // Не смертельные / активируются отдельно.
            if (o.type === 'orb' || o.type === 'pad' || o.type === 'portal' ||
                o.type === 'coin' || o.type === 'relic' || o.type === 'trigger' ||
                o.type === 'blindZone') continue;

            if (o.type === 'platform' || o.type === 'platform_half' || o.type === 'platform_oneway' ||
                o.type === 'block' || o.type === 'floor' || o.type === 'ceiling') {
                // В игре приземление — это контакт сверху с нисходящей скоростью.
                // В симуляции это эквивалентно «низ игрока у верхней грани и не летим вверх».
                const objTop = oy + oh;
                const standing = Math.abs(py - objTop) < 6 && s.vy <= 0.01;
                if (!standing) return true;
            } else if (o.type === 'spike' || o.type === 'spike_small' || o.type === 'spike_chain') {
                // В реальной игре hitbox шипа НЕ сужается — полный AABB-overlap.
                // (рецепт из инструкции ошибался; повторяем checkCollisions один-в-один)
                return true;
            } else if (o.type === 'saw' || o.type === 'gear' || o.type === 'chain_saw') {
                const scx = ox + ow / 2, scy = oy + oh / 2;
                const ppx = px + ps / 2, ppy = py + ps / 2;
                const rr = (o.radius || ow / 2) + Math.min(ps, ps) / 2;
                if ((ppx - scx) ** 2 + (ppy - scy) ** 2 < rr * rr) return true;
            } else {
                // spike_carpet / enemy / arrow_block / chain_block / прочие смертельные.
                return true;
            }
        }
        return false;
    }

    _score(s, acts) {
        const cfg = GD.CONFIG;
        let sc = s.beat;
        // ПЛАН 5/этап 6: веса зависят от выбранного профиля маршрута.
        const w = this._styleWeights || { corridor: 0.3, taps: -0.05, floor: -0.2 };
        // Высота — линейно, а не «полкой»: при равном бите все состояния в воздухе
        // получали одинаковый бонус, и луч держал СЛУЧАЙНЫЕ из них. Из-за этого
        // пропадала нужная высота прыжка (смерть на spike@3.0 при y=43.8 из 44).
        sc += w.corridor * Math.min(s.y / (cfg.blockUnit * 3), 1);
        if (s.y < 5) sc += w.floor;
        sc += acts.length * w.taps;
        return sc;
    }

    finish() {
        if (!this.active) return;
        this.active = false;
        GD.release();
        this._persist(true);
    }

    // Сохраняем лучший найденный маршрут. Вызывается и на финише, и по мере
    // роста рекорда — бот не обязан проходить уровень до 100%, чтобы подсказка
    // была полезной: игроку показывается траектория до самого сложного места.
    _persist(force) {
        if (!this.actions.length && !force) return;
        const key = TRAIN_GUIDE_KEY + GD.levelHash();
        const data = { v: 1, bpm: GD.CONFIG.BPM, actions: this.actions, samples: this.samples,
                       bestBeat: +(GD.music.getBeatFloat()).toFixed(2) };
        try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) {}
        // Призрак читает тот же ключ, что и тренер.
        try {
            const g = { v: 1, bpm: GD.CONFIG.BPM, frames: this.samples };
            // ПЛАН 5/этап 6: призрак бота лежит в ОТДЕЛЬНОМ слоте, чтобы не
            // затирать личный лучший забег игрока (gd_ghost_).
            localStorage.setItem('gd_bot_ghost_' + GD.levelHash(), JSON.stringify(g));
        } catch (e) {}
        if (force) {
            this._saved = true;
            try { localStorage.removeItem(TRAIN_STREAK_KEY + GD.levelHash()); } catch (e) {}
            showTutorial('✓ Маршрут сохранён — жми R, чтобы повторить');
            setTimeout(() => { if (!this.active) hideTutorial(); }, 2500);
        }
    }

    _lastLevelBeat() {
        return GD.level.reduce((m, o) =>
            Math.max(m, o.beat !== undefined ? o.beat : (o.x || 0) / GD.CONFIG.pixelsPerBeat), 0);
    }
}

const routeBot = new RouteBot();

// ---------- Шаг 3. UI: кнопка «Тренер» + вспышка TAP ----------
(function installTrainerUI() {
    const frame = document.getElementById('hud-frame');
    if (frame && !document.getElementById('trainer-btn')) {
        const btn = document.createElement('button');
        btn.id = 'trainer-btn';
        btn.className = 'hud-btn';
        btn.title = 'Тренер (автобот) — записать маршрут';
        btn.innerHTML = '<svg class="ic"><use href="#i-hand"/></svg>';
        // Вставляем перед индикатором режима.
        const mode = document.getElementById('mode-indicator');
        frame.insertBefore(btn, mode || null);
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (routeBot.active) {
                routeBot.stop();
                btn.classList.remove('muted');
                showTutorial('Тренер выключен');
            } else {
                if (routeBot.start()) {
                    btn.classList.add('muted'); // muted = тренер активен
                    showTutorial('Тренер ведёт — смотри и запоминай');
                } else {
                    showTutorial('Сначала запусти уровень');
                }
            }
        });
    }

    const tapHint = document.createElement('div');
    tapHint.id = 'tap-hint';
    tapHint.style.cssText = `
        position:fixed;top:46%;left:50%;transform:translate(-50%,-50%) scale(.9);
        font:900 44px/1 system-ui;color:#22d3ee;letter-spacing:6px;
        text-shadow:0 0 20px #22d3ee,0 4px 12px #000;opacity:0;
        pointer-events:none;z-index:55;transition:opacity .08s, transform .08s;`;
    tapHint.textContent = '▼ TAP ▼';
    if (!document.getElementById('tap-hint')) document.body.appendChild(tapHint);
    window.__tapHint = tapHint;

    // Свой rAF-цикл — не трогаем игровой.
    (function botLoop() {
        routeBot.tick();
        requestAnimationFrame(botLoop);
    })();
})();

// ---------- Шаг 4. Guide-режим: подсказки во время игры ----------
let guideActions = [];
let guideIdx = 0;
let guideRunsLeft = 0;   // сколько проходов ещё показывать подсказку

function reloadGuide() {
    guideActions = [];
    guideIdx = 0;
    try {
        const raw = localStorage.getItem(TRAIN_GUIDE_KEY + levelHash());
        if (raw) guideActions = (JSON.parse(raw).actions || []).slice().sort((a, b) => a.beat - b.beat);
    } catch (e) {}
    // Сколько проходов осталось — из счётчика, выставленного при триггере.
    try {
        const raw = localStorage.getItem(TRAIN_STREAK_KEY + levelHash());
        const st = raw ? JSON.parse(raw) : null;
        guideRunsLeft = (st && st.key === 'hint') ? Math.max(0, st.n) : 0;
    } catch (e) { guideRunsLeft = 0; }
}
reloadGuide();

// Вызывать каждый кадр рядом с recordGhost(dt) — вставка делается в 04-loop.js.
function tickGuide() {
    const hint = window.__tapHint;
    if (!hint) return;
    if (!isRunning || !guideActions.length || routeBot.active || guideRunsLeft <= 0) {
        hint.style.opacity = '0';
        return;
    }
    const beat = GD.music.getBeatFloat();
    while (guideIdx < guideActions.length && guideActions[guideIdx].beat < beat - 0.25) guideIdx++;
    if (guideIdx >= guideActions.length) { hint.style.opacity = '0'; return; }

    const next = guideActions[guideIdx];
    const remain = next.beat - beat;
    if (remain >= 0 && remain < 0.15) {
        hint.style.opacity = '1';
        hint.style.transform = `translate(-50%,-50%) scale(${1 + (0.15 - remain) * 2})`;
    } else {
        hint.style.opacity = '0';
        hint.style.transform = 'translate(-50%,-50%) scale(.9)';
    }
}

// ---------- Авто-триггер: 10 смертей в одной точке / 10 рестартов на чекпоинте ----------
// Вызывать из die() и processRespawn() (точечные вставки).
function maybeTriggerGuide(reason) {
    const hash = GD.levelHash();
    let key = null;
    if (reason === 'checkpoint') {
        // Считаем рестарты на одном чекпоинте.
        key = 'cp:' + (reachedCheckpoint >= 0 ? reachedCheckpoint : 0);
    } else {
        // Считаем смерти в одном месте (бит с точностью 0.5).
        const b = Math.round((GD.music ? GD.music.getBeatFloat() : 0) * 2) / 2;
        key = 'death:' + b;
    }
    let st = null;
    try {
        const raw = localStorage.getItem(TRAIN_STREAK_KEY + hash);
        st = raw ? JSON.parse(raw) : null;
    } catch (e) {}
    if (!st || st.key !== key) st = { key, n: 0 };
    st.n = (st.n || 0) + 1;

    const threshold = reason === 'checkpoint' ? TRAIN_CP_TRIGGER : TRAIN_DEATH_TRIGGER;
    if (st.n >= threshold && guideActions.length) {
        // Показывать идеальную траекторию на 5 следующих проходов.
        st.key = 'hint';
        st.n = TRAIN_HINT_RUNS;
        guideRunsLeft = TRAIN_HINT_RUNS;
        guideIdx = 0;
        showTutorial('Подсказка: идеальная траектория на 5 проходов');
    }
    try { localStorage.setItem(TRAIN_STREAK_KEY + hash, JSON.stringify(st)); } catch (e) {}
}

// Один проход закончился (финиш) — уменьшаем счётчик показов.
function guideRunCompleted() {
    if (guideRunsLeft <= 0) return;
    guideRunsLeft--;
    const hash = GD.levelHash();
    try {
        const raw = localStorage.getItem(TRAIN_STREAK_KEY + hash);
        const st = raw ? JSON.parse(raw) : { key: 'hint', n: guideRunsLeft };
        if (st.key === 'hint') {
            st.n = guideRunsLeft;
            if (st.n <= 0) localStorage.removeItem(TRAIN_STREAK_KEY + hash);
            else localStorage.setItem(TRAIN_STREAK_KEY + hash, JSON.stringify(st));
        }
    } catch (e) {}
    guideIdx = 0;
}

// Публичный API для диагностики/тестов.
window.__trainer = {
    bot: routeBot,
    get guideActions() { return guideActions; },
    get guideRunsLeft() { return guideRunsLeft; },
    get guideIdx() { return guideIdx; },
    reloadGuide, tickGuide, maybeTriggerGuide, guideRunCompleted,
    debugState() {
        return {
            active: routeBot.active,
            actions: routeBot.actions.length,
            samples: routeBot.samples.length / 4,
            guideActions: guideActions.length,
            guideRunsLeft,
            tapOpacity: window.__tapHint ? window.__tapHint.style.opacity : null,
        };
    },
    // ПЛАН 5, этапы 3–5: метрики решателя и устойчивости планов.
    stats() {
        const t = routeBot._timing.slice().sort((a, b) => a - b);
        const median = t.length ? t[Math.floor(t.length / 2)] : 0;
        return {
            solveCount: t.length,
            solveMedianMs: +median.toFixed(1),
            solveMaxMs: +(t[t.length - 1] || 0).toFixed(1),
            beamWidth: routeBot.beamWidth,
            chunkBeats: routeBot.chunkBeats,
            jitterChecked: routeBot._jitterStats.checked,
            jitterFragile: routeBot._jitterStats.fragile,
        };
    }
};

// =====================================================================
// ПЛАН 5 / ЭТАП 6 — тренерская часть.
// Всё здесь добавочное: не меняет физику, поиск маршрута и игровой цикл.
// =====================================================================
(function installStage6() {
    const panel = document.getElementById('trainer-panel');
    const btn = document.getElementById('trainer-btn');
    const statusEl = document.getElementById('trainer-status');
    const beatInput = document.getElementById('trainer-beat');
    const styleSel = document.getElementById('trainer-style');
    const metroChk = document.getElementById('trainer-metro');
    const slowSel = document.getElementById('trainer-slow');
    function status(msg) { if (statusEl) statusEl.textContent = msg; }

    // Показать/скрыть панель по кнопке тренера (правый клик не используем —
    // чек-лист A8: только Pointer Events / левый клик).
    if (btn) btn.addEventListener('contextmenu', e => {
        e.preventDefault();
        if (panel) panel.hidden = !panel.hidden;
    });
    if (document.getElementById('trainer-close')) {
        document.getElementById('trainer-close').addEventListener('click', () => {
            if (panel) panel.hidden = true;
        });
    }

    // --- 1. Старт с любого бита -----------------------------------------
    // Переиспользуем проверенный путь: music.stop → resetPlayer → startRun.
    function startFromBeat(b) {
        if (!Number.isFinite(b) || b < 0) { status('Бит должен быть ≥ 0'); return false; }
        if (typeof startRun !== 'function' || typeof resetPlayer !== 'function') return false;
        try {
            music.stop();
            resetPlayer(b, null);
            startRun(b);
            status('Старт с бита ' + b);
            if (panel) panel.hidden = true;
            return true;
        } catch (e) { status('Не удалось стартовать: ' + e.message); return false; }
    }
    if (document.getElementById('trainer-start')) {
        document.getElementById('trainer-start').addEventListener('click', () => {
            startFromBeat(parseFloat(beatInput && beatInput.value) || 0);
        });
    }

    // --- 2. Профили маршрута (safe / balanced / speed) --------------------
    // Меняем только веса скоринга — сам поиск и физика не трогаются.
    const STYLE_W = {
        safe:     { corridor: 0.9, taps: -0.12, floor: -0.5 },
        balanced: { corridor: 0.3, taps: -0.05, floor: -0.2 },
        speed:    { corridor: 0.0, taps: -0.01, floor: 0.0 },
    };
    function applyStyle(name) {
        const w = STYLE_W[name] || STYLE_W.balanced;
        routeBot._styleWeights = w;
        status('Маршрут: ' + (styleSel ? styleSel.options[styleSel.selectedIndex].text : name));
    }
    if (styleSel) styleSel.addEventListener('change', () => applyStyle(styleSel.value));
    applyStyle(styleSel ? styleSel.value : 'balanced');

    // --- 3. Метроном на тапах бота ---------------------------------------
    // Клик в момент каждого запланированного действия; playing checks beat.
    let metroLastBeat = -1;
    function tickMetronome() {
        if (!metroChk || !metroChk.checked || !routeBot.active) return;
        const beat = GD.music.getBeatFloat();
        for (const a of guideActions) {
            if (a.beat > beat - 0.02 && a.beat <= beat + 0.02 && a.beat !== metroLastBeat) {
                metroLastBeat = a.beat;
                try { music.sfx('coin'); } catch (e) {}
                break;
            }
        }
    }

    // --- 4. Атрибуция ошибки: «поздно/рано на X бита» ---------------------
    // Сравниваем тап игрока с ближайшим тапом маршрута.
    let lastAttribBeat = -1;
    function attributeTap(playerBeat) {
        if (!guideActions.length || routeBot.active) return;
        let nearest = null, best = Infinity;
        for (const a of guideActions) {
            const d = playerBeat - a.beat;
            if (Math.abs(d) < Math.abs(best)) { best = d; nearest = a; }
        }
        if (!nearest || Math.abs(best) > 1.5 || nearest.beat === lastAttribBeat) return;
        lastAttribBeat = nearest.beat;
        const dx = Math.abs(best).toFixed(2);
        status(best > 0 ? 'Поздно на ' + dx + ' бита' : 'Рано на ' + dx + ' бита');
    }

    // --- 5. Экспорт маршрута в GR1 ---------------------------------------
    // Переиспользуем формат GR1 из модуля 10: {version, levelHash, bpm,
    // duration, frames:[[beat,y,mode,dead],...]},}kодируется btoa.
    function exportRoute() {
        const frames = [];
        const s = routeBot.samples;
        for (let i = 0; i < s.length; i += 4) {
            frames.push([+s[i].toFixed(3), +s[i+1].toFixed(1), s[i+2], s[i+3]]);
        }
        if (!frames.length) { status('Нет маршрута — включите тренера'); return null; }
        const obj = {
            version: 1, levelHash: GD.levelHash(), bpm: GD.CONFIG.BPM,
            duration: frames[frames.length - 1][0], frames,
            taps: routeBot.actions.map(a => a.beat),
        };
        let str;
        try { str = 'GR1:' + btoa(unescape(encodeURIComponent(JSON.stringify(obj)))); }
        catch (e) { status('Ошибка кодирования: ' + e.message); return null; }
        const inp = document.getElementById('replay-input');
        if (inp) inp.value = str;
        status('✓ Маршрут GR1 готов (' + str.length + ' симв.)');
        return str;
    }
    if (document.getElementById('trainer-export')) {
        document.getElementById('trainer-export').addEventListener('click', exportRoute);
    }
    if (document.getElementById('trainer-preview')) {
        document.getElementById('trainer-preview').addEventListener('click', previewRoute);
    }

    // --- 6. Замедлённый просмотр тапов бота -------------------------------
    // Не трогаем игровое время: показываем подсказку в замедленном темпе,
    // перематывая индекс guideIdx по масштабированному биту.
    let slowStartBeat = 0, slowStartAt = 0;
    function tickSlowGuide() {
        const rate = parseFloat(slowSel ? slowSel.value : '1') || 1;
        if (rate >= 1 || !guideActions.length) return false;
        const now = music.ctx ? music.ctx.currentTime : 0;
        const virtualBeat = slowStartBeat + (now - slowStartAt) * GD.CONFIG.BPM / 60 * rate;
        const hint = window.__tapHint;
        if (!hint) return true;
        let i = 0;
        while (i < guideActions.length && guideActions[i].beat < virtualBeat - 0.25) i++;
        if (i >= guideActions.length) { hint.style.opacity = '0'; return true; }
        const remain = guideActions[i].beat - virtualBeat;
        hint.style.opacity = (remain >= 0 && remain < 0.15) ? '1' : '0';
        return true;
    }
    if (slowSel) slowSel.addEventListener('change', () => {
        slowStartBeat = GD.music.getBeatFloat();
        slowStartAt = music.ctx ? music.ctx.currentTime : 0;
        status('Скорость подсказки: ' + slowSel.value + '×');
    });

    // --- 7. Preview-трейл: точки маршрута поверх уровня ------------------
    // Рисуем точки тапов в ETF-стиле через существующий слой particles —
    // без правки рендера: создаём краткоживущие частицы на каждом тапе.
    function previewRoute() {
        if (!guideActions.length || typeof spawnP !== 'function') return;
        const gy = window.innerHeight - GD.CONFIG.groundHeight;
        for (const a of guideActions.slice(0, 40)) {
            const x = a.beat * GD.CONFIG.pixelsPerBeat - (cameraX || 0);
            if (x < -20 || x > window.innerWidth + 20) continue;
            spawnP(x, gy - 30, 0, 0, '#22d3ee', 1.2, 2.5, 'circle');
        }
    }

    // --- 7b. Второй призрак (бот) ---------------------------------------
    // Читаем отдельный слот gd_bot_ghost_ и рисуем оранжевым, чтобы не путать
    // с фиолетовым личным лучшим.
    let botGhostData = null;
    function loadBotGhost() {
        try {
            const raw = localStorage.getItem('gd_bot_ghost_' + GD.levelHash());
            if (raw) {
                const g = JSON.parse(raw);
                if (g && g.v === 1 && Array.isArray(g.frames) && g.frames.length) botGhostData = g;
            }
        } catch (e) { botGhostData = null; }
    }
    window.addEventListener('storage', loadBotGhost);
    loadBotGhost();
    window.__drawBotGhost = function (c, groundY, camX) {
        if (!botGhostData || !music.isPlaying) return;
        const f = botGhostData.frames, b = GD.music.getBeatFloat();
        if (b <= f[0][0] || b >= f[f.length - 1][0]) return;
        let i = 0;
        while (i < f.length - 4 && f[i + 4][0] < b) i += 4;
        const t = (b - f[i][0]) / Math.max(0.0001, f[i + 4][0] - f[i][0]);
        const y = f[i][1] + (f[i + 4][1] - f[i][1]) * t;
        const x = b * GD.CONFIG.pixelsPerBeat - camX;
        const gy = groundY - y - GD.CONFIG.playerSize;
        c.save();
        c.globalAlpha = 0.3;
        c.fillStyle = '#fb923c';
        c.shadowBlur = 12; c.shadowColor = '#fb923c';
        c.fillRect(x, gy, GD.CONFIG.playerSize, GD.CONFIG.playerSize);
        c.restore();
    };

    // Единый тик этапа 6 — висит на отдельном rAF, как и botLoop.
    (function stage6Loop() {
        try {
            tickMetronome();
            if (tickSlowGuide()) { requestAnimationFrame(stage6Loop); return; }
        } catch (e) {}
        requestAnimationFrame(stage6Loop);
    })();

    // Публикуем API для диагностики и CDP-тестов.
    window.__trainerStage6 = {
        startFromBeat, applyStyle, exportRoute, previewRoute,
        attributeTap,
        get style() { return routeBot._styleWeights; },
    };
})();

// ПЛАН 9 / этап 4: тонкая обёртка над существующим решателем.
// Не меняет алгоритм бота — только вызывает тот же _beam на заданном уровне
// и возвращает путь { ok, failBeat, actions:[{beat,press}] } для «Покажи как».
// ВАЖНО: 13-trainer грузится ПОСЛЕ 08a, поэтому вызывать только динамически
// (typeof), чтобы не ловить TDZ на старте.
function trainerPreviewLevel(levelData) {
    if (!levelData || !Array.isArray(levelData.objects)) return { ok: false, failBeat: null, actions: [] };
    const savedLevel = (typeof level !== 'undefined') ? level : null;
    const savedData = (typeof currentLevelData !== 'undefined') ? currentLevelData : null;
    const savedLen = (typeof levelLength !== 'undefined') ? levelLength : 0;
    try {
        ({ objects: level, length: levelLength } = buildLevel(levelData));
        if (typeof buildXIndex === 'function') buildXIndex();
        const cfg = GD.CONFIG;
        const start = {
            beat: 0, y: 0, vy: 0, grounded: true,
            mode: 'cube', gravityDir: 1, orbs: new Set(), invulnEndBeat: 0,
        };
        const lastBeat = Math.max(1, Math.ceil(levelLength / cfg.pixelsPerBeat));
        // Reusing the exact solver: _beam уже умеет искать путь и сообщает
        // null, если участок непроходим. Горизонт — до конца уровня, но с
        // бюджетом RouteBot.solveBudgetMs (внутри _beam).
        const actions = routeBot._beam(start, Math.min(lastBeat, 64)) || [];
        const ok = actions.length > 0 && !routeBot._collides({ ...start, beat: Math.min(lastBeat, 64) });
        let failBeat = null;
        if (!ok) {
            // грубая локация: первый объект, который бот не смог перепрыгнуть —
            // ищем по битам, где путь обрывается.
            const danger = level.filter(o => o.implemented && (o.type === 'spike' || o.type === 'saw' || o.type === 'gear'));
            failBeat = danger.length ? +Math.min(...danger.map(o => o.beat || 0)).toFixed(2) : 0;
        }
        return { ok, failBeat, actions: actions.map(a => ({ beat: a.beat, press: true })) };
    } catch (e) {
        return { ok: false, failBeat: null, actions: [] };
    } finally {
        level = savedLevel; levelLength = savedLen;
        if (typeof currentLevelData !== 'undefined') {
            try { rebuildLevel(savedData); } catch (e) {}
        } else {
            currentLevelData = savedData;
            if (typeof buildXIndex === 'function') buildXIndex();
        }
    }
}
