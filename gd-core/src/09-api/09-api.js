'use strict';

//  Stage 3 API
function rebuildLevel(data) {
    currentLevelData = data;
    ({ objects: level, length: levelLength } = buildLevel(data));
    // ПЛАН 5/этап 3: XIndex должен перестраиваться при ЛЮБОЙ замене уровня
    // (loadLevel/importLevel/редактор) — иначе бот видит устаревшие объекты.
    if (typeof buildXIndex === 'function') buildXIndex();
    buildCheckpoints();
    if (difficultyEl) {
        const d = difficultyInfo(data.difficulty);
        difficultyEl.textContent = d.name + ' ' + '★'.repeat(d.stars);
    }
    const dsel = document.getElementById('difficulty-sel');
    if (dsel) dsel.value = data.difficulty || 'easy';
}
function saveLevel(data = currentLevelData) {
    currentLevelData = data;
    try { localStorage.setItem('gd_level', JSON.stringify(data)); }
    catch (e) { console.warn('[Level] save failed:', e); if (typeof showStatus === 'function') showStatus('Не удалось сохранить уровень'); }
    rebuildLevel(data);
    return data;
}
function loadLevel(data) {
    if (data && Array.isArray(data.objects)) {
        try { rebuildLevel(data); saveLevel(data); return data; }
        catch (e) { console.warn('[Level] ошибка загрузки переданного уровня:', e); return null; }
    }
    const raw = localStorage.getItem('gd_level');
    if (!raw) return null;
    try { const d = JSON.parse(raw); rebuildLevel(d); return d; }
    catch (e) { console.warn('[Level] ошибка загрузки:', e); return null; }
}
function exportLevel() {
    return btoa(unescape(encodeURIComponent(JSON.stringify(currentLevelData))));
}
function importLevel(str) {
    try {
        const data = JSON.parse(decodeURIComponent(escape(atob(str))));
        rebuildLevel(data);
        return data;
    } catch (e) { console.warn('[Level] ошибка импорта:', e); return null; }
}
