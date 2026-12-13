'use strict';

const DAILY_VERSION = 1;
const BUILTIN_LEVELS = [
    { name: 'NEON SPRINT', author: 'RY', objects: [
        { type:'spike', beat:6 },{ type:'block', beat:10 },{ type:'orb', beat:14, color:'yellow' },
        { type:'coin', beat:18 },{ type:'portal', beat:22, mode:'ship' },{ type:'spike', beat:28 },
        { type:'relic', beat:32 },{ type:'coin', beat:36 },{ type:'block', beat:40 } ] },
    { name: 'DUST RUN', author: 'RY', objects: [
        { type:'block', beat:8 },{ type:'spike', beat:12 },{ type:'orb', beat:16, color:'blue' },
        { type:'coin', beat:20 },{ type:'relic', beat:24 },{ type:'spike', beat:30 },
        { type:'portal', beat:34, mode:'ball' },{ type:'coin', beat:38 } ] },
    { name: 'VOID DASH', author: 'RY', objects: [
        { type:'spike', beat:5 },{ type:'spike', beat:9 },{ type:'orb', beat:13, color:'red' },
        { type:'block', beat:17 },{ type:'coin', beat:21 },{ type:'relic', beat:26 },
        { type:'spike', beat:31 },{ type:'portal', beat:36, mode:'ship' },{ type:'coin', beat:40 } ] }
];
function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return (h >>> 0);
}
function getPlayerId() {
    try {
        let id = localStorage.getItem('gd_player_id');
        if (!id) { id = 'p' + Math.random().toString(36).slice(2, 10); localStorage.setItem('gd_player_id', id); }
        return id;
    } catch (e) { return 'anon'; }
}
function utcDay() { return Math.floor(Date.now() / 86400000); }
async function loadDailyLevel() {
    const day = utcDay();
    let levels = null, source = 'builtin';
    try {
        const cached = JSON.parse(localStorage.getItem('gd_daily_cache') || 'null');
        if (cached && cached.day === day && cached.version === DAILY_VERSION && Array.isArray(cached.levels)) {
            levels = cached.levels; source = cached.source;
        }
    } catch (e) {}
    if (!levels) {
        levels = BUILTIN_LEVELS;
        source = 'builtin';
        try { localStorage.setItem('gd_daily_cache', JSON.stringify({ day, version: DAILY_VERSION, source, levels })); } catch (e) {}
    }
    const idx = hashString(day + '|' + getPlayerId()) % levels.length;
    const chosen = levels[idx];
    const banner = document.getElementById('daily-btn');
    const nameEl = document.getElementById('daily-name');
    const subEl = document.getElementById('daily-sub');
    if (nameEl) nameEl.textContent = chosen.name || ('#' + (idx + 1));
    if (subEl) subEl.textContent = (chosen.author ? 'автор: ' + chosen.author + ' · ' : '') + (source === 'builtin' ? 'офлайн-режим' : 'онлайн');
    if (banner) {
        banner.onclick = () => {
            __levelAPI.loadLevel({ objects: chosen.objects });
            showStatus('Загружен уровень дня: ' + (chosen.name || '#'));
        };
    }
    return chosen;
}

const replayPanel = document.getElementById('replay-panel');
const replayInput = document.getElementById('replay-input');
const replayStatus = document.getElementById('replay-status');
const replayScrub = document.getElementById('replay-scrub');
let theaterData = null;      // { version, levelHash, bpm, frames, duration }
let theaterIdx = 0;
let theaterPlaying = false;
let theaterSpeed = 1;
let theaterBaseBeat = 0;
function showStatus(msg) { if (replayStatus) replayStatus.textContent = msg; }
function encodeReplay() {
    if (!ghostRecording.length) return null;
    const frames = [];
    for (let i = 0; i < ghostRecording.length; i += 4) {
        frames.push([+ghostRecording[i].toFixed(3), +ghostRecording[i+1].toFixed(1), ghostRecording[i+2], ghostRecording[i+3]]);
    }
    if (!frames.length) return null;
    const obj = {
        version: 1, levelHash: levelHash(), bpm: CONFIG.BPM,
        duration: frames[frames.length - 1][0], frames
    };
    try { return 'GR1:' + btoa(unescape(encodeURIComponent(JSON.stringify(obj)))); }
    catch (e) { return null; }
}
function decodeReplay(str) {
    try {
        if (!str || !str.startsWith('GR1:')) throw new Error('префикс');
        const obj = JSON.parse(decodeURIComponent(escape(atob(str.slice(4)))));
        if (!obj || obj.version !== 1 || !Array.isArray(obj.frames) || !obj.frames.length) throw new Error('формат');
        for (const f of obj.frames) {
            if (!Array.isArray(f) || f.length < 4 || isNaN(+f[0]) || isNaN(+f[1])) throw new Error('кадр');
        }
        return obj;
    } catch (e) { return null; }
}
function theaterFrameAt(b) {
    if (!theaterData || !theaterData.frames.length) return null;
    const f = theaterData.frames;
    if (b <= f[0][0]) return f[0];
    if (b >= f[f.length - 1][0]) return f[f.length - 1];
    let lo = 0, hi = f.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f[mid][0] <= b) lo = mid; else hi = mid; }
    const a = f[lo], c = f[hi], t = c[0] > a[0] ? (b - a[0]) / (c[0] - a[0]) : 0;
    return [b, a[1] + (c[1] - a[1]) * t, a[2], a[3]];
}
function drawTheaterGhost(groundY, camX) {
    if (!theaterData || !theaterPlaying) return;
    const replayBpm = (theaterData && theaterData.bpm) || CONFIG.BPM;
    const b = theaterBaseBeat + (music.ctx.currentTime - theaterStartAt) * (replayBpm / 60) * theaterSpeed;
    const frame = theaterFrameAt(b);
    if (!frame || frame[3]) return;
    const gx = b * CONFIG.speed - camX;
    const gy = groundY - frame[1] - CONFIG.playerSize;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#34d399';
    ctx.translate(gx + CONFIG.playerSize / 2, gy + CONFIG.playerSize / 2);
    if (frame[2] === 0) ctx.fillRect(-CONFIG.playerSize/2, -CONFIG.playerSize/2, CONFIG.playerSize, CONFIG.playerSize);
    else if (frame[2] === 1) { ctx.beginPath(); ctx.moveTo(CONFIG.playerSize/2,0); ctx.lineTo(-CONFIG.playerSize/2,-CONFIG.playerSize/2); ctx.lineTo(-CONFIG.playerSize/2,CONFIG.playerSize/2); ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(0,0,CONFIG.playerSize/2,0,Math.PI*2); ctx.fill(); }
    ctx.restore();
    if (replayScrub && theaterData.duration) {
        replayScrub.value = Math.min(1000, Math.round((b / theaterData.duration) * 1000));
    }
}
let theaterStartAt = 0;
if (document.getElementById('replay-btn')) {
    document.getElementById('replay-btn').addEventListener('click', () => {
        replayPanel.classList.toggle('open');
        showStatus(theaterData ? 'Реплей загружен (' + theaterData.frames.length + ' кадров)' : 'Вставьте строку GR1:...');
    });
}
if (document.getElementById('replay-watch')) {
    document.getElementById('replay-watch').addEventListener('click', () => {
        const data = decodeReplay((replayInput && replayInput.value || '').trim());
        if (!data) { showStatus('Реплей повреждён или не GR1'); return; }
        if (data.levelHash !== levelHash()) {
            showStatus('Не тот уровень — replay.from ' + data.levelHash + ', current ' + levelHash());
            return;
        }
        theaterData = data; theaterPlaying = true; theaterStartAt = music.ctx.currentTime; theaterBaseBeat = 0;
        showStatus('▶ Воспроизведение: ' + data.frames.length + ' кадров');
    });
}
if (document.getElementById('replay-copy')) {
    document.getElementById('replay-copy').addEventListener('click', () => {
        const str = encodeReplay();
        if (!str) { showStatus('Нет записанного реплея — сначала пройдите забег'); return; }
        if (replayInput) replayInput.value = str;
        showStatus('⧉ Скопировано в поле (' + str.length + ' симв.)');
    });
}
if (document.getElementById('replay-clear')) {
    document.getElementById('replay-clear').addEventListener('click', () => {
        theaterData = null; theaterPlaying = false;
        if (replayInput) replayInput.value = '';
        showStatus('Очищено');
    });
}
document.querySelectorAll('#replay-panel button[data-speed]').forEach(btn => {
    btn.addEventListener('click', () => {
        theaterSpeed = parseFloat(btn.dataset.speed) || 1;
        document.querySelectorAll('#replay-panel button[data-speed]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        showStatus('Скорость ' + theaterSpeed + '×');
    });
});
if (document.getElementById('replay-playpause')) {
    document.getElementById('replay-playpause').addEventListener('click', (e) => {
        if (!theaterData) return;
        theaterPlaying = !theaterPlaying;
        e.target.textContent = theaterPlaying ? '⏸' : '▶';
    });
}
if (replayScrub) {
    replayScrub.addEventListener('input', () => {
        if (!theaterData) return;
        theaterBaseBeat = (replayScrub.value / 1000) * theaterData.duration;
        theaterStartAt = music.ctx.currentTime;
    });
}
loadDailyLevel();
