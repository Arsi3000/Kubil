'use strict';

function generateLevelData(beats = 64) {
    const rnd = (a, b) => a + Math.random() * (b - a);
    const objects = [];
    const push = (type, beat, extra) => objects.push(Object.assign({ type, beat: Math.round(beat * 4) / 4 }, extra || {}));
    let beat = 3, phase = 'cube';
    while (beat < beats - 2) {
        const seg = rnd(4, 7);
        if (phase === 'cube') {
            const n = 1 + Math.floor(rnd(0, 2)); // 1–2 шипа
            for (let i = 0; i < n; i++) push('spike', beat + i * 1.5);
            if (Math.random() < 0.25) push('block', beat + n * 1.5 + 0.5, { height: 1 + Math.floor(rnd(1, 4)) });
            if (Math.random() < 0.35) push('orb', beat + seg * 0.5, { color: ['yellow', 'blue', 'red'][Math.floor(rnd(0, 3))], y: 160 });
            if (beat > 8 && Math.random() < 0.3) { push('portal', beat + seg, { mode: 'ship' }); phase = 'ship'; }
        } else if (phase === 'ship') {
            for (let i = 0; i < 2; i++) push('spike', beat + i * 2, { y: Math.random() < 0.5 ? 0 : 300, flip: Math.random() < 0.5 });
            if (Math.random() < 0.35) push('coin', beat + seg * 0.5, { artId: 1 + Math.floor(rnd(0, ARTIFACTS.length)) });
            if (beat > 14 && Math.random() < 0.35) { push('portal', beat + seg, { mode: 'ball' }); phase = 'ball'; }
            else if (Math.random() < 0.3) { push('portal', beat + seg, { mode: 'cube' }); phase = 'cube'; }
        } else {
            for (let i = 0; i < 2; i++) push('spike', beat + i * 1.5, { y: i % 2 === 0 ? 0 : 300, flip: i % 2 === 0 });
            if (Math.random() < 0.4) { push('portal', beat + seg, { mode: 'cube' }); phase = 'cube'; }
        }
        if (Math.random() < 0.2) push('coin', beat + rnd(0, seg), { artId: 1 + Math.floor(rnd(0, ARTIFACTS.length)) });
        beat += seg;
    }
    push('relic', beats - 1.5, { id: 1 + Math.floor(rnd(0, RELICS.length)) });
    const locs = (currentLevelData.locations && currentLevelData.locations.length)
        ? currentLevelData.locations.map(l => ({ ...l }))
        : LOCATION_PRESETS.map(l => ({ ...l }));
    return { bpm: CONFIG.BPM, locations: locs, objects };
}
function generateIntoEditor() {
    const data = generateLevelData(64);
    e2PushUndo({ action: 'generate', obj: JSON.parse(JSON.stringify(currentLevelData)), generated: JSON.parse(JSON.stringify(data)), index: 0 });
    saveLevel(data);
    editor2State.camX = 0;
    editor2State.selectedIdx = -1;
    updateEditor2Status();
    const st = document.getElementById('editor2-status');
    if (st) st.textContent = `Сгенерировано: ${data.objects.length} объектов`;
}

window.__levelAPI = {
    generateLevelData,
    saveLevel, loadLevel, rebuildLevel, exportLevel, importLevel,
    get current() { return currentLevelData; }
};

loadLevel();
// ПЛАН 5/этап 3: индекс должен существовать и для стартового уровня
// (loadLevel без localStorage ничего не перестраивает).
if (typeof buildXIndex === 'function') buildXIndex();
requestAnimationFrame(gameLoop);
console.log('[Merged] ready: cube/ship/ball + музыка + редактор + локации ПУСТЫЕЯ / ЛЕС / MILITARY BASE / SCHOOL. __levelAPI доступен.');
