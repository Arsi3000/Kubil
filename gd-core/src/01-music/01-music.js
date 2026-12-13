'use strict';

// ПЛАН 8 / A1: базовый путь треков уровней (GitHub Pages, CORS '*').
const MUSIC_BASE = 'https://arsi3000.github.io/Kubil/music/';

class MusicEngine {
    constructor() {
        this.ctx = null; this.master = null; this.comp = null;
        this.analyser = null; this.freqData = null;
        this.bpm = 128; this.beatTime = 60 / this.bpm;
        this.isPlaying = false; this.startTime = 0;
        this.currentEighth = 0; this.nextNoteTime = 0;
        this.rafId = null; this.lookahead = 0.2; this.intensity = { bass: 0, mid: 0, high: 0 }; // BUG-019 fix: стабильный тип
        // Внешний mp3
        this.externalBuffer = null;   // decoded mp3
        this.externalSource = null;   // текущий BufferSource
        this.usingExternal = false;   // флаг: играет mp3 или процедурка
        this.activeMusicUrl = null;   // G2: какой URL сработал
        this.layerGain = null;
        this.muted = false;           // глобальный mute (кнопка в HUD)
        this.userVolume = 0.7;        // помним уровень, чтобы mute/unmute не терял его
        this.layerBase = { kick: 1, snare: 1, hihat: 1, bass: 1, lead: 1 };
        this.layerTimer = {};         // имя -> {untilBeat, target}
        // ПЛАН 8 / A1: один <audio> на уровень, биты по часам трека.
        this.musicV2 = (function () {
            try { return localStorage.getItem('gd_music_v2') !== 'off'; } catch (e) { return true; }
        })();
        this.levelAudio = null;       // <audio> текущего уровня
        this.levelBpm = null;         // BPM уровня для часов трека (musicBpm)
        this.gridBpm = null;          // BPM физики (A2; пока = musicBpm)
        this.fallbackBeat = 0;        // счётчик при отсутствии трека
        this.fallbackWarned = false;
    }
    // A1: старт трека уровня. Один <audio loop>, play() после жеста.;
    ensureLevelAudio(level) {
        if (!this.musicV2 || !level || !level.music) return false;
        this.stopLevelAudio();
        const a = document.createElement('audio');
        a.loop = true; a.preload = 'auto'; a.crossOrigin = 'anonymous';
        a.src = (typeof MUSIC_BASE === 'string' ? MUSIC_BASE : '') + level.music;
        this.levelAudio = a;
        this.levelBpm = Number(level.bpm) || 128;
        this.gridBpm = this.levelBpm;
        this.fallbackBeat = 0; this.fallbackWarned = false;
        a.play().catch(() => { /* автоплей/сеть — работаем от fallbackBeat */ });
        return true;
    }
    stopLevelAudio() {
        const a = this.levelAudio;
        if (a) { try { a.pause(); } catch (e) {} try { a.currentTime = 0; } catch (e) {} }
        this.levelAudio = null; this.levelBpm = null; this.gridBpm = null;
    }
    pauseLevelAudio() {
        const a = this.levelAudio;
        if (a) { try { a.pause(); } catch (e) {} }
    }
    resumeLevelAudio() {
        const a = this.levelAudio;
        if (a) { a.play().catch(() => {}); }
    }
    // Биты из часов трека; до canplay — из счётчика кадра.
    getLevelBeat(dt) {
        if (!this.musicV2 || !this.levelAudio) return null;
        const a = this.levelAudio;
        if (a.readyState >= 2 && a.duration && !a.paused) {
            this.fallbackBeat = a.currentTime * (this.levelBpm || 128) / 60;
            return this.fallbackBeat;
        }
        if (dt) this.fallbackBeat += dt * (this.levelBpm || 128) / 60;
        if (!this.fallbackWarned) {
            console.warn('[Music A1] трек ещё не готов — биты от fallbackBeat');
            this.fallbackWarned = true;
        }
        return this.fallbackBeat;
    }
    init() {
        if (this.ctx) return;
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.userVolume;
        this.comp = this.ctx.createDynamicsCompressor();
        this.comp.threshold.value = -20; this.comp.ratio.value = 6;
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 512;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
        this.master.connect(this.comp);
        this.comp.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
        if (!this.layerGain) {
            this.layerGain = {};
            for (const k of Object.keys(this.layerBase)) {
                const g = this.ctx.createGain();
                g.gain.value = this.layerBase[k];
                g.connect(this.master);
                this.layerGain[k] = g;
            }
        }
    }
    async resume() {
        this.init();
        if (this.ctx.state === 'suspended') await this.ctx.resume();
    }
    setBPM(bpm) { this.bpm = bpm; this.beatTime = 60 / bpm; }
    setVolume(v) {
        this.userVolume = Math.max(0, Math.min(1, Number(v) || 0));
        this.applyMaster();
    }
    setMuted(m) {
        this.muted = !!m;
        this.applyMaster();
    }
    applyMaster() {
        if (this.master) this.master.gain.value = this.muted ? 0 : this.userVolume;
    }
    buildPeaks(buffer) {
        const ch = buffer.getChannelData(0), sr = buffer.sampleRate;
        const col = Math.max(1, Math.floor(sr * 0.02));
        const n = Math.ceil(ch.length / col), out = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) {
            let mn = 1, mx = -1;
            const s = i * col, e = Math.min(ch.length, s + col);
            for (let j = s; j < e; j++) { const v = ch[j]; if (v < mn) mn = v; if (v > mx) mx = v; }
            out[i * 2] = mn; out[i * 2 + 1] = mx;
        }
        return out;
    }
    synthPeaks(bars = 64) {
        const out = new Float32Array(bars * 4 * 50 * 2);
        for (let i = 0; i < bars * 4; i++) {
            const strong = (i % 4 === 0);
            for (let k = 0; k < 50; k++) {
                const idx = (i * 50 + k) * 2;
                const env = Math.exp(-k / 12) * (strong ? 0.9 : 0.35);
                out[idx] = -env; out[idx + 1] = env;
            }
        }
        return out;
    }
    setLayerGain(name, v) {
        v = Math.max(0, Math.min(1, Number(v) || 0));
        this.layerBase[name] = v;
        if (this.layerGain && this.layerGain[name]) {
            const t = this.ctx.currentTime + 0.01;
            const g = this.layerGain[name].gain;
            g.cancelScheduledValues(t); g.setTargetAtTime(v, t, 0.02);
        }
    }
    getLayerGain(name) { return this.layerBase[name]; }
    applyMusicConfig(cfg) {
        if (!cfg) return;
        const bpm = Math.max(60, Math.min(300, Number(cfg.bpm) || CONFIG.BPM));
        CONFIG.BPM = bpm; CONFIG.speed = CONFIG.pixelsPerBeat * bpm / 60;
        this.setBPM(bpm);
        this.setVolume(cfg.master === undefined ? 0.8 : cfg.master);
        // mute — пользовательский выбор, конфиг его не сбрасывает
        this.applyMaster();
        for (const k of Object.keys(this.layerBase)) {
            const v = cfg.layers && cfg.layers[k] !== undefined ? cfg.layers[k] : 1;
            this.setLayerGain(k, v);
        }
    }
    currentMusicConfig() {
        return {
            bpm: this.bpm,
            master: this.master ? this.master.gain.value : 0.8,
            offsetSec: CONFIG.offsetSec || 0,
            layers: { ...this.layerBase },
            pattern: 'default'
        };
    }

    async loadExternal(url) {
        if (!url) { this.usingExternal = false; return false; }
        this.init();
        const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 3000) : null;
        try {
            const res = await fetch(url, { cache: 'default', signal: ctrl ? ctrl.signal : undefined });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const buf = await res.arrayBuffer();
            this.externalBuffer = await this.ctx.decodeAudioData(buf);
            this.usingExternal = true;
            if (!CONFIG.musicPeaks) CONFIG.musicPeaks = this.buildPeaks(this.externalBuffer);
            console.log('[Music] mp3 загружен:', this.externalBuffer.duration.toFixed(2) + 's');
            return true;
        } catch (e) {
            console.warn('[Music] mp3 не загружен, fallback → процедурка:', e.message || e);
            this.externalBuffer = null;
            this.usingExternal = false;
            return false;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async loadExternalChain(urls) {
        this.externalBuffer = null;
        this.usingExternal = false;
        this.activeMusicUrl = null;
        const list = (Array.isArray(urls) ? urls : (urls ? [urls] : []));
        const tried = [];
        for (const url of list) {
            if (!url) continue;
            const ok = await this.loadExternal(url);
            if (ok) {
                this.activeMusicUrl = url;
                return { ok: true, url, tried };
            }
            tried.push(url);
        }
        return { ok: false, url: null, tried };
    }

    start(fromBeat = 0, when = null) {
        this.init();
        if (when === null) when = this.ctx.currentTime + 0.1;
        if (when < this.ctx.currentTime) when = this.ctx.currentTime + 0.05;
        if (this.externalBuffer && CONFIG && CONFIG.offsetSec) when += CONFIG.offsetSec;

        // ПЛАН 8 / A1: если играет трек уровня — процедурка и старый BufferSource
        // не нужны, иначе звук дублируется. Биты идут из <audio>.currentTime.
        if (this.musicV2 && this.levelAudio) {
            this._stopInternal();
            this.startTime = when - fromBeat * this.beatTime;
            this.isPlaying = true;
            return this.startTime;
        }

        // --- Внешний mp3 ---
        if (this.externalBuffer) {
            this._stopInternal();
            const offset = Math.max(0, Math.min(
                fromBeat * this.beatTime,
                Math.max(0, this.externalBuffer.duration - 0.05)
            ));
            this.startTime = when - fromBeat * this.beatTime;
            const src = this.ctx.createBufferSource();
            src.buffer = this.externalBuffer;
            src.connect(this.master);
            try { src.start(when, offset); } catch (e) { console.warn('[Music] start:', e); }
            this.externalSource = src;
            this.isPlaying = true;
            return this.startTime;
        }

        this.startTime = when - fromBeat * this.beatTime;
        const eighthFloat = (when - this.startTime) / (this.beatTime / 2);
        this.currentEighth = Math.ceil(eighthFloat - 1e-6);
        this.nextNoteTime = this.startTime + (this.currentEighth / 2) * this.beatTime;
        this.isPlaying = true;
        if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        this.scheduleLoop();
        return this.startTime;
    }
    stop() { this._stopInternal(); }

    _stopInternal() {
        this.isPlaying = false;
        if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        if (this.externalSource) {
            try { this.externalSource.stop(); } catch (e) {}
            try { this.externalSource.disconnect(); } catch (e) {}
            this.externalSource = null;
        }
    }
    getBeatFloat() {
        if (this.musicV2 && this.levelAudio) {
            const lb = this.getLevelBeat(0);
            if (lb !== null) return lb;
        }
        if (!this.ctx || !this.isPlaying) return 0;
        return (this.ctx.currentTime - this.startTime) * this.bpm / 60;
    }

    setLayer(name, target = 1, atBeat = null, fadeBeats = 0.25) {
        if (!this.layerGain || !(name in this.layerGain)) return;
        target = Math.max(0, Math.min(1, target));
        const b = (atBeat === null) ? Math.ceil(this.getBeatFloat() + 1e-6) : atBeat;
        const when = this.startTime + b * this.beatTime;
        const t = Math.max(when, this.ctx.currentTime + 0.005);
        const g = this.layerGain[name].gain;
        g.cancelScheduledValues(t);
        g.setTargetAtTime(target, t, Math.max(0.01, fadeBeats * this.beatTime / 3));
    }
    pulseLayer(name, beats = 2, target = 1) {
        if (!this.layerGain || !(name in this.layerGain)) return;
        this.setLayer(name, target);
        const until = Math.ceil(this.getBeatFloat()) + beats;
        this.layerTimer[name] = { untilBeat: until, base: this.layerBase[name] };
    }
    resetLayers() {
        if (!this.layerGain) return;
        this.layerTimer = {};
        const t = this.ctx.currentTime + 0.005;
        for (const k of Object.keys(this.layerGain)) {
            const g = this.layerGain[k].gain;
            g.cancelScheduledValues(t);
            g.setTargetAtTime(this.layerBase[k], t, 0.02);
        }
    }
    updateLayers() {
        if (!this.layerTimer) return;
        const b = this.getBeatFloat();
        for (const name of Object.keys(this.layerTimer)) {
            const tm = this.layerTimer[name];
            if (b >= tm.untilBeat) {
                this.setLayer(name, tm.base);
                delete this.layerTimer[name];
            }
        }
    }
    stingerDeath() {
        if (!this.ctx) return;
        try {
            const t = this.ctx.currentTime;
            [110, 155.56, 233.08].forEach((f, i) => {
                const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
                const g = this.ctx.createGain();
                const ts = t + i * 0.01;
                g.gain.setValueAtTime(0.14, ts);
                g.gain.exponentialRampToValueAtTime(0.001, ts + 0.55);
                o.connect(g).connect(this.master); o.start(ts); o.stop(ts + 0.6);
            });
        } catch(e) {}
    }

    getIntensity() {
        const out = { bass: 0, mid: 0, high: 0, beatPulse: 0 };
        if (!this.analyser || !this.freqData) return out;
        this.analyser.getByteFrequencyData(this.freqData);
        const hzPerBin = this.ctx.sampleRate / this.analyser.fftSize;
        const band = (lo, hi) => {
            let sum = 0, n = 0;
            const from = Math.max(1, Math.floor(lo / hzPerBin));
            const to = Math.min(this.freqData.length - 1, Math.ceil(hi / hzPerBin));
            for (let i = from; i <= to; i++) { sum += this.freqData[i]; n++; }
            return n ? (sum / n) / 255 : 0;
        };
        this.runningMax = this.runningMax || { bass: 0.05, mid: 0.05, high: 0.05 };
        const raw = { bass: band(20, 160), mid: band(160, 2000), high: band(2000, 8000) };
        for (const k of Object.keys(raw)) {
            this.runningMax[k] = Math.max(raw[k], this.runningMax[k] * 0.999);
            if (!this.intensity || typeof this.intensity !== 'object') this.intensity = {};
            const norm = raw[k] / (this.runningMax[k] + 0.001);
            const prev = this.intensity[k] || 0;
            this.intensity[k] = prev + (norm - prev) * 0.15;
            out[k] = this.intensity[k];
        }
        if (this.isPlaying) {
            const bf = this.getBeatFloat();
            const whole = Math.floor(bf);
            if (whole !== this.lastWholeBeat) {
                this.lastWholeBeat = whole; this.lastBeatAt = this.ctx.currentTime;
            }
            const dt = this.ctx.currentTime - (this.lastBeatAt || 0);
            out.beatPulse = Math.max(0, 1 - dt / 0.15);
        }
        return out;
    }

    detectBPM(buffer) {
        if (!buffer || !buffer.length) return Promise.resolve({ bpm: 128, offsetSec: 0, confidence: 0 });
        const dur = Math.min(buffer.duration, 90);
        const sr = 11025;
        const len = Math.floor(dur * sr);
        const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, len, sr);
        const src = off.createBufferSource(); src.buffer = buffer; src.connect(off.destination); src.start(0);
        return off.startRendering().then((rendered) => {
            const d = rendered.getChannelData(0);
            const win = 1024, hop = 512;
            const energy = [];
            for (let i = 0; i + win <= d.length; i += hop) {
                let e = 0;
                for (let j = 0; j < win; j++) { const v = d[i + j]; e += v * v; }
                energy.push(e / win);
            }
            if (energy.length < 8) return { bpm: 128, offsetSec: 0, confidence: 0 };
            const mean = energy.reduce((a, b) => a + b, 0) / energy.length;
            const onsets = [];
            const hopSec = hop / sr;
            for (let i = 1; i < energy.length - 1; i++) {
                if (energy[i] > mean * 1.3 && energy[i] >= energy[i - 1] && energy[i] > energy[i + 1]) onsets.push(i * hopSec);
            }
            if (onsets.length < 4) return { bpm: 128, offsetSec: 0, confidence: 0 };
            const hist = new Float32Array(141);
            for (let i = 1; i < onsets.length; i++) {
                let gap = onsets[i] - onsets[i - 1];
                while (gap > 1.0) gap /= 2;
                if (gap < 0.3 || gap > 1.0) continue;
                const bpm = Math.round(60 / gap);
                if (bpm >= 60 && bpm <= 200) hist[bpm]++;
                const half = Math.round(bpm / 2), dbl = bpm * 2;
                if (half >= 60) hist[half] += 0.35;
                if (dbl <= 200) hist[dbl] += 0.35;
            }
            let best = 128, bestScore = -1;
            for (let b = 60; b <= 200; b++) {
                let score = hist[b] + 0.4 * (hist[b - 1] || 0) + 0.4 * (hist[b + 1] || 0);
                if (score > bestScore) { bestScore = score; best = b; }
            }
            const total = onsets.length - 1;
            const confidence = Math.min(1, bestScore / (total * 0.8 + 0.001));
            const beatLen = 60 / best;
            const phase = ((onsets[0] % beatLen) + beatLen) % beatLen;
            const offsetSec = phase > beatLen / 2 ? phase - beatLen : phase;
            return { bpm: best, offsetSec, confidence };
        }).catch(() => ({ bpm: 128, offsetSec: 0, confidence: 0 }));
    }
    scheduleLoop = () => {
        if (!this.isPlaying || this.externalBuffer) return;
        if (this.nextNoteTime < this.ctx.currentTime - 0.1) {
            const elapsed = (this.ctx.currentTime - this.startTime) / (this.beatTime / 2);
            this.currentEighth = Math.ceil(elapsed);
            this.nextNoteTime = this.startTime + (this.currentEighth / 2) * this.beatTime;
        }
        while (this.nextNoteTime < this.ctx.currentTime + this.lookahead) {
            this.playEighth(this.currentEighth, this.nextNoteTime);
            this.nextNoteTime += this.beatTime / 2;
            this.currentEighth++;
        }
        this.rafId = requestAnimationFrame(this.scheduleLoop);
    };
    playEighth(eighth, t) {
        const pos = eighth % 16;
        if (pos % 2 === 0) this.kick(t);
        if (pos === 4 || pos === 12) this.snare(t);
        this.hihat(t, pos % 2 === 0 ? 0.22 : 0.1);
        if (pos % 4 === 0) this.bass(t, pos);
        if (pos % 2 === 0) this.lead(t, pos);
    }
    kick(t) { try {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(40, t + 0.1);
        g.gain.setValueAtTime(0.8, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        o.connect(g).connect(this.layerGain.kick); o.start(t); o.stop(t + 0.2);
    } catch(e) {} }
    snare(t) { try {
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
        const n = this.ctx.createBufferSource(); n.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.4, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        n.connect(f).connect(g).connect(this.layerGain.snare); n.start(t);
    } catch(e) {} }
    hihat(t, vol) { try {
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.05, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const n = this.ctx.createBufferSource(); n.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        n.connect(f).connect(g).connect(this.layerGain.hihat); n.start(t);
    } catch(e) {} }
    bass(t, pos) { try {
        const notes = [55, 55, 65.41, 73.42];
        const freq = notes[Math.floor(pos / 4) % 4];
        const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(800, t);
        f.frequency.exponentialRampToValueAtTime(200, t + 0.3);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.25, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(f).connect(g).connect(this.layerGain.bass); o.start(t); o.stop(t + 0.35);
    } catch(e) {} }
    lead(t, pos) { try {
        const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
        const bar = Math.floor(pos / 2) + Math.floor(this.currentEighth / 32);
        const freq = scale[bar % scale.length];
        const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2000;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.06, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        o.connect(f).connect(g).connect(this.layerGain.lead); o.start(t); o.stop(t + 0.2);
    } catch(e) {} }
    sfx(type, arg) {
        if (!this.ctx) return;
        try {
            const t = this.ctx.currentTime;
            if (type === 'jump') {
                const o = this.ctx.createOscillator(); o.type = 'square';
                o.frequency.setValueAtTime(400, t);
                o.frequency.exponentialRampToValueAtTime(800, t + 0.1);
                const g = this.ctx.createGain();
                g.gain.setValueAtTime(0.12, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
                o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.15);
            } else if (type === 'death') {
                const o = this.ctx.createOscillator(); o.type = 'sawtooth';
                o.frequency.setValueAtTime(300, t);
                o.frequency.exponentialRampToValueAtTime(50, t + 0.5);
                const g = this.ctx.createGain();
                g.gain.setValueAtTime(0.25, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
                o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.6);
            } else if (type === 'mode') {
                [600, 800, 1000].forEach((f, i) => {
                    const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
                    const g = this.ctx.createGain();
                    const ts = t + i * 0.05;
                    g.gain.setValueAtTime(0, ts);
                    g.gain.linearRampToValueAtTime(0.08, ts + 0.02);
                    g.gain.exponentialRampToValueAtTime(0.001, ts + 0.1);
                    o.connect(g).connect(this.master); o.start(ts); o.stop(ts + 0.15);
                });
            } else if (type === 'coin') {
                [880, 1320].forEach((f, i) => {
                    const o = this.ctx.createOscillator(); o.type = 'triangle';
                    o.frequency.value = f;
                    const g = this.ctx.createGain();
                    const ts = t + i * 0.05;
                    g.gain.setValueAtTime(0, ts);
                    g.gain.linearRampToValueAtTime(0.07, ts + 0.01);
                    g.gain.exponentialRampToValueAtTime(0.001, ts + 0.12);
                    o.connect(g).connect(this.master); o.start(ts); o.stop(ts + 0.14);
                });
            } else if (type === 'relic') {
                const step = ((Number(arg) || 0) % RELIC_SCALE.length);
                const base = RELIC_SCALE[step];
                [1, 1.5, 2].forEach((mul, i) => {
                    const o = this.ctx.createOscillator();
                    o.type = i === 0 ? 'triangle' : 'sine';
                    o.frequency.value = base * mul;
                    const g = this.ctx.createGain();
                    const ts = t + i * 0.045;
                    g.gain.setValueAtTime(0, ts);
                    g.gain.linearRampToValueAtTime(0.1 - i * 0.02, ts + 0.015);
                    g.gain.exponentialRampToValueAtTime(0.001, ts + 0.28);
                    o.connect(g).connect(this.master); o.start(ts); o.stop(ts + 0.3);
                });
            } else if (type === 'artifact') {
                [523, 659, 784, 1047].forEach((f, i) => {
                    const o = this.ctx.createOscillator(); o.type = 'sine';
                    o.frequency.value = f;
                    const g = this.ctx.createGain();
                    const ts = t + i * 0.08;
                    g.gain.setValueAtTime(0, ts);
                    g.gain.linearRampToValueAtTime(0.1, ts + 0.03);
                    g.gain.exponentialRampToValueAtTime(0.001, ts + 0.15);
                    o.connect(g).connect(this.master); o.start(ts); o.stop(ts + 0.2);
                });
            }
        } catch(e) {}
    }
}
