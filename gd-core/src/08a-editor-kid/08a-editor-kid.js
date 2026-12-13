// ============================================================================
// ПЛАН 9 / ЧАСТЬ 1 — ДЕТСКИЙ РЕДАКТОР (#editor3)
// Этап 1: каркас — экран, 8 карточек, призрак, тап/протяжка, Undo, «Играю».
// Модуль только объявляет функции и ставит одну точку входа; при загрузке
// не читает чужие const (иначе TDZ). Все обращения к e2/atlas API — внутри
// функций, то есть после полной загрузки сборки.
// ============================================================================

const E3_UNIT = 44;                 // 1 блок (совпадает с E2_UNIT)
const E3_GHOST_OFFSET = 44;         // призрак выше пальца
const E3_CARD_CELL = 52;            // размер иконки в карточке
// Этап 5: штампы — данные, не картинки ([beat, y в блоках])
const E3_STAMPS = {
  stair:  { name:'Лестница', items:[[0,1],[1,2],[2,3],[3,4]] },
  pit:    { name:'Яма',      items:[[0,0],[1,0],[2,0],[3,0]], kind:'spike' },
  ring:   { name:'Кольцо',   items:[[0,3],[1,4],[2,4],[3,3]], kind:'orb' },
  jump:   { name:'Трамплин', items:[[0,0],[2,1],[4,2]], kind:'pad' },
  tunnel: { name:'Коридор',  items:[[0,0],[0,6],[1,0],[1,6],[2,0],[2,6],[3,0],[3,6]] },
  saw:    { name:'Горка',    items:[[0,0],[1,1],[2,2],[1,1]] },
  bridge: { name:'Мост',     items:[[0,4],[1,4],[2,4],[3,4],[4,4]], kind:'platform' },
  star:   { name:'Звезда',   items:[[0,3],[1,4],[2,3],[1,2]] },
};
const E3_COLORS = ['#ff5c5c','#ffb84d','#ffe15c','#78ffc8','#5cd6ff','#7c9cff','#c88cff','#ff8ad1',
                   '#ffffff','#a3b8d4','#6b7f9e','#2c3a52'];

const E3_CARDS = [
  { id: 'spike',    lab: 'Колючка', item: () => ({ type: 'spike', defaults: {} }) },
  { id: 'block',    lab: 'Кубик',   item: () => ({ type: 'block', defaults: {} }) },
  { id: 'platform', lab: 'Полка',   item: () => ({ type: 'platform', defaults: { w: 1 } }) },
  { id: 'pad',      lab: 'Прыгалка', item: () => ({ type: 'pad', defaults: { color: 'yellow' } }), color: 'yellow' },
  { id: 'orb',      lab: 'Шарик',   item: () => ({ type: 'orb', defaults: { color: 'yellow' } }), color: 'yellow' },
  { id: 'portal',   lab: 'Дверь',   item: () => ({ type: 'portal', defaults: { mode: 'cube' } }), ask: true },
  { id: 'erase',    lab: 'Ластик',  erase: true },
  { id: 'more',     lab: 'Всё',     more: true },
];

let e3Cam = { x: 0, zoom: 0.6 };
let e3Saved = null;                 //以前 камера editor2 (возвращаем при выходе)
let e3Hand = null;
let e3Stroke = null;
let e3Ghost = null;
let e3Pinch = null;
let e3Raf = 0;
let e3InputBound = false;
const e3Pointers = new Map();
let e3LastPoint = null;             // последняя точка пальца — для едущей камеры
let e3DragObj = null;               // этап 2: перенос объекта { idx, obj, startQ }
let e3TapCandidate = null;          // этап 2: тап по объекту → кружки
let e3FromKidTest = false;          // этап 4: тест запущен из детского редактора
let e3DeathInfo = null;             // этап 4: { beat, failBeat }
let e3ShowGhost = null;             // этап 4: покадровый призрак «Покажи как»
let e3ShowRing = null;              // этап 4: зелёный кружок трудного места
let e3Color = null;                 // этап 5: цвет для следующего объекта
let e3HoldTimer = null;             // этап 6: удержание 3 с → шестерёнка
let e3HoldPoint = null;
let e3HoldFired = false;

function e3Root() { return document.getElementById('editor3'); }
function e3Canvas() { return document.getElementById('e3-canvas'); }
function e3Open() { return !!(e3Root() && e3Root().classList.contains('active')); }

function kidFlag(name) {
  try {
    const v = localStorage.getItem(name);
    if (v === null) return name === 'gd_editor_kid' ? true : true; // по умолчанию всё включено
    return v !== 'off' && v !== '0' && v !== 'false';
  } catch (e) { return true; }
}
function kidSet(name, on) {
  try { localStorage.setItem(name, on ? 'on' : 'off'); } catch (e) {}
}

function e3Loc() {
  try {
    const locs = (typeof currentLevelData !== 'undefined' && currentLevelData.locations) || [];
    return (locs[0] && locs[0].name) || 'forest';
  } catch (e) { return 'forest'; }
}
function e3Cell(kind, variant) {
  try {
    if (typeof atlasCell !== 'function') return null;
    let loc = e3Loc();
    // atlasLoc возвращает имя палитры ('desert'/'forest'/...), а не булево.
    // Раньше loc оставался 'ПУСТЫНЯ' → PAL undefined → пустая иконка.
    if (typeof atlasLoc === 'function') loc = atlasLoc(loc) || 'forest';
    return atlasCell(loc, kind, variant) || atlasCell('forest', kind, variant);
  } catch (e) { return null; }
}
function e3CardCell(card) {
  if (card.erase || card.more) return null;
  const map = { spike: 'spike', block: 'block', platform: 'block', pad: 'pad', orb: 'orb', portal: 'portal' };
  return e3Cell(map[card.id], card.color || undefined);
}

// --- Точки входа (обязаны существовать до правки 08-editor.js) --------------
function openEditor3(camXFromOld) {
  const root = e3Root();
  if (!root) return false;
  if (typeof isRunning !== 'undefined' && isRunning) { music.stop(); isRunning = false; }
  document.getElementById('settings')?.classList.remove('open');
  const sb = document.getElementById('start-btn'); if (sb) sb.style.display = 'none';
  e3Saved = {
    x: (typeof editor2State !== 'undefined' ? editor2State.camX : 0),
    zoom: (typeof editor2State !== 'undefined' ? editor2State.zoom : 1),
    gridSnap: (typeof editor2State !== 'undefined' ? editor2State.gridSnap : 0.25),
  };
  e3Cam = { x: (camXFromOld != null ? camXFromOld : e3Saved.x), zoom: 0.6 };
  // e2WorldFromClient / e2Snap читают editor2State — синхронизируем его с
  // новой камерой, пока открыт детский редактор. При выходе вернём старое.
  if (typeof editor2State !== 'undefined') {
    editor2State.camX = e3Cam.x;
    editor2State.zoom = e3Cam.zoom;
    editor2State.gridSnap = 1;      // ребёнку — крупный шаг (1 бит)
    editor2State.snapEnabled = true;
  }
  e3Hand = E3_CARDS[0];
  e3Stroke = null; e3Ghost = null; e3Pinch = null;
  e3Pointers.clear(); e3LastPoint = null;
  renderE3Cards();
  e3AttachInput();
  e3Resize();
  root.classList.add('active');
  e3UpdateUndoBadge();
  // Этап 5: тихая музыка в редакторе (громкость не влияет на бит-часы)
  if (typeof music !== 'undefined' && typeof music.setVolume === 'function') music.setVolume(0.3);
  e3FirstRun();
  e3Say('Строим!');
  if (!e3Raf) e3Raf = requestAnimationFrame(e3Frame);
  return true;
}
function closeEditor3(silent) {
  const root = e3Root();
  if (!root) return;
  root.classList.remove('active');
  // Этап 5: вернуть громкость; e3FromKidTest уже закрыл звук через music.stop().
  if (typeof music !== 'undefined' && typeof music.setVolume === 'function') music.setVolume(1.0);
  e3Stroke = null; e3Ghost = null; e3Pinch = null;
  e3Pointers.clear(); e3LastPoint = null;
  if (e3Raf) { cancelAnimationFrame(e3Raf); e3Raf = 0; }
  hideE3Bubbles();
  if (typeof saveEditor2Draft === 'function') saveEditor2Draft();
  if (e3Saved && typeof editor2State !== 'undefined') {
    editor2State.camX = e3Saved.x;
    editor2State.zoom = e3Saved.zoom;
    editor2State.gridSnap = e3Saved.gridSnap;
    e3Saved = null;
  }
  if (silent) return;
  const sb = document.getElementById('start-btn');
  if (sb) { sb.disabled = false; sb.style.display = 'block'; sb.textContent = 'Начать'; }
}

// --- Карточки ---------------------------------------------------------------
function renderE3Cards() {
  const box = document.getElementById('e3-cards');
  if (!box) return;
  box.innerHTML = '';
  E3_CARDS.forEach((card) => {
    const b = document.createElement('button');
    b.className = 'e3-card' + (card.erase ? ' erase' : '') + (e3Hand === card ? ' on' : '');
    b.dataset.card = card.id;
    b.setAttribute('aria-label', card.lab);
    const cv = document.createElement('canvas');
    cv.width = E3_CARD_CELL * 2; cv.height = E3_CARD_CELL * 2;
    const g = cv.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    if (card.erase) {
      g.fillStyle = '#fff'; g.font = 'bold 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('✕', E3_CARD_CELL / 2, E3_CARD_CELL / 2);
    } else if (card.more) {
      g.fillStyle = '#fff'; g.font = 'bold 34px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('⋯', E3_CARD_CELL / 2, E3_CARD_CELL / 2 - 2);
    } else {
      const cell = e3CardCell(card);
      if (cell) g.drawImage(cell, 0, 0, E3_CARD_CELL, E3_CARD_CELL);
    }
    const lab = document.createElement('span');
    lab.className = 'lab'; lab.textContent = card.lab;
    b.appendChild(cv); b.appendChild(lab);
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (card.more) { e3OpenSheet(); return; }
      e3SelectCard(card);
    });
    box.appendChild(b);
  });
}
function e3SelectCard(card) {
  e3Hand = card;
  document.querySelectorAll('#e3-cards .e3-card').forEach((b) => b.classList.toggle('on', b.dataset.card === card.id));
  e3Say(card.lab);                 // голос — только по жесту, только подпись карточки
  if (card.id === 'spike') e3TutorialStep(1);
}
function e3OpenSheet() {
  const sheet = document.getElementById('e3-sheet');
  if (!sheet) return;
  sheet.hidden = false;
  const colorTiles = E3_COLORS.map((c, i) =>
    '<button class="e3-tile' + (e3Color === c ? ' on' : '') + '" data-color="' + c + '">' +
      '<span class="e3-swatch" style="background:' + c + '"></span>' +
      '<span>' + ['Красный','Оранжевый','Жёлтый','Зелёный','Голубой','Синий','Фиолетовый','Розовый','Белый','Серый','Тёмный','Уголь'][i] + '</span>' +
    '</button>').join('');
  const stampTiles = Object.keys(E3_STAMPS).map(k =>
    '<button class="e3-tile" data-stamp="' + k + '"><span class="e3-emoji">✦</span><span>' + E3_STAMPS[k].name + '</span></button>').join('');
  const worldTiles = ['ПУСТЫЕЯ','ЛЕС','ЗАВОД','ШКОЛА'].map(n =>
    '<button class="e3-tile" data-world="' + n + '"><span class="e3-emoji">🌍</span><span>' + n + '</span></button>').join('');
  sheet.innerHTML = '<button class="e3-sheet-close" aria-label="Закрыть">Вернуться</button>'
    + '<div class="e3-sheet-title">Всё</div>'
    + '<div class="e3-group"><div class="e3-gtitle">Краски</div><div class="e3-tiles">' + colorTiles + '</div></div>'
    + '<div class="e3-group"><div class="e3-gtitle">Штампы</div><div class="e3-tiles">' + stampTiles + '</div></div>'
    + '<div class="e3-group"><div class="e3-gtitle">Мир</div><div class="e3-tiles">' + worldTiles + '</div></div>'
    + '<div class="e3-group"><div class="e3-gtitle">Сделай заготовку</div><div class="e3-tiles">'
      + '<button class="e3-tile" id="e3-gen"><span class="e3-emoji">🎲</span><span>Новую</span></button></div></div>';
  sheet.querySelector('.e3-sheet-close').addEventListener('click', (e) => { e.stopPropagation(); sheet.hidden = true; });
  sheet.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => e3Paint(b.dataset.color)));
  sheet.querySelectorAll('[data-stamp]').forEach((b) => b.addEventListener('click', () => e3Stamp(b.dataset.stamp)));
  sheet.querySelectorAll('[data-world]').forEach((b) => b.addEventListener('click', () => e3SetWorld(b.dataset.world)));
  const gen = document.getElementById('e3-gen');
  if (gen) gen.addEventListener('click', e3Gen);
}
// Этап 5: краска — следующему объекту или выделенному
function e3Paint(color) {
  e3Color = color;
  e3Sfx('place'); e3Say('Краска!');
  const sheet = document.getElementById('e3-sheet');
  sheet?.querySelectorAll('[data-color]').forEach((b) => b.classList.toggle('on', b.dataset.color === color));
  const idx = (typeof editor2State !== 'undefined') ? editor2State.selectedIdx : -1;
  if (idx >= 0 && currentLevelData && currentLevelData.objects && currentLevelData.objects[idx]) {
    const objs = currentLevelData.objects;
    const prevObj = JSON.parse(JSON.stringify(objs[idx]));
    const obj = JSON.parse(JSON.stringify(prevObj));
    if (obj.type === 'orb' || obj.type === 'pad') obj.color = color; else obj.tint = color;
    if (typeof e2PushUndo === 'function') e2PushUndo({ action: 'change', index: idx, obj, prevObj });
    objs[idx] = obj;
    if (typeof rebuildLevel === 'function') rebuildLevel(currentLevelData);
    e3UpdateUndoBadge();
  }
}
// Этап 5: штамп ставит узор от позиции камеры ОДНОЙ записью undo
function e3Stamp(key) {
  const st = E3_STAMPS[key];
  if (!st || !currentLevelData || !Array.isArray(currentLevelData.objects)) return;
  const startBeat = Math.max(0, Math.floor(e3Cam.x / CONFIG.pixelsPerBeat));
  const objs = st.items.map(([db, y]) => ({
    type: st.kind || 'block', beat: startBeat + db,
    x: (startBeat + db) * CONFIG.pixelsPerBeat, y: y * CONFIG.blockUnit,
    v: y, w: CONFIG.blockUnit, h: CONFIG.blockUnit,
  }));
  const applied = objs.map((o) => {
    const copy = JSON.parse(JSON.stringify(o));
    if (e3Color) { if (copy.type === 'orb' || copy.type === 'pad') copy.color = e3Color; else copy.tint = e3Color; }
    return copy;
  });
  const index = currentLevelData.objects.length;
  if (typeof e2PushUndo === 'function') e2PushUndo({ action: 'place-many', index, objs: applied });
  currentLevelData.objects.push(...applied);
  if (typeof rebuildLevel === 'function') rebuildLevel(currentLevelData);
  e3UpdateUndoBadge(); e3Sfx('place'); e3Say(st.name);
}
// Этап 5: «Мир» — только rebuildLevel + atlasLoc, никакой физики
function e3SetWorld(name) {
  if (!currentLevelData) return;
  if (!currentLevelData.locations) currentLevelData.locations = [{}];
  const lv = (typeof GD_LEVELS !== 'undefined') ? GD_LEVELS.find((l) => l.name === name) : null;
  currentLevelData.locations[0].name = name;
  if (lv && lv.bpm && typeof music !== 'undefined' && typeof music.setBPM === 'function') {
    music.setBPM(lv.bpm);
    CONFIG.BPM = lv.bpm; CONFIG.beatTime = 60 / lv.bpm;
    CONFIG.speed = CONFIG.pixelsPerBeat * lv.bpm / 60;   // A2: пересчёт, не хардкод
  }
  if (typeof rebuildLevel === 'function') rebuildLevel(currentLevelData);
  if (typeof saveEditor2Draft === 'function') saveEditor2Draft();
  e3Sfx('play'); e3Say(name);
}
// Этап 5: «Сделай заготовку» — подтверждение одной кнопкой,undo как generate
function e3Gen() {
  if (typeof generateIntoEditor === 'function') generateIntoEditor();
  e3Sfx('play'); e3Say('Готово!');
  const sheet = document.getElementById('e3-sheet');
  if (sheet) sheet.hidden = true;
}

// --- Этап 6: «Мастер» (паритет со старым редактором) ----------------------
function e3HoldStart(ev) {
  if (ev.pointerType === 'mouse' && ev.button !== 0) return;
  e3HoldCancel();
  e3HoldPoint = { x: ev.clientX, y: ev.clientY };
  e3HoldFired = false;
  e3HoldTimer = setTimeout(() => {
    e3HoldTimer = null;
    e3HoldFired = true;
    const gear = document.getElementById('e3-gear');
    if (gear && e3Open()) gear.classList.add('show');
  }, 3000);
}
function e3HoldMove(ev) {
  if (!e3HoldPoint) return;
  if (Math.abs(ev.clientX - e3HoldPoint.x) > 12 || Math.abs(ev.clientY - e3HoldPoint.y) > 12) e3HoldCancel();
}
function e3HoldCancel() {
  if (e3HoldTimer) { clearTimeout(e3HoldTimer); e3HoldTimer = null; }
  e3HoldPoint = null;
  if (!e3HoldFired) {
    const gear = document.getElementById('e3-gear');
    if (gear) gear.classList.remove('show');
  }
}
function e3MasterAllowed() {
  try { return localStorage.getItem('gd_editor_master') !== 'off'; }
  catch (e) { return true; }
}
function e3OpenMaster() {
  const gear = document.getElementById('e3-gear');
  if (gear) gear.classList.remove('show');
  if (!e3MasterAllowed()) return;
  const m = document.getElementById('e3-master');
  if (!m) return;
  m.style.display = 'block';
  const snap = (typeof editor2State !== 'undefined') ? editor2State : {};
  m.innerHTML = '<div class="e3-mtitle">Мастер</div><button class="e3-mclose" id="e3-m-close">Вых</button>'
    + '<div class="e3-mrow">'
      + '<button id="e3-m-old">Старый редактор</button>'
      + '<button id="e3-m-snap">Сетка ' + (snap.gridSnap !== undefined ? snap.gridSnap : '—') + '</button>'
      + '<button id="e3-m-free">Свободно</button>'
      + '<button id="e3-m-loc">Локации</button>'
      + '<button id="e3-m-copy">Копировать</button>'
      + '<button id="e3-m-paste">Вставить</button>'
      + '<button id="e3-m-prop">Свойства</button>'
      + '<button id="e3-m-report">Отчёт бота</button>'
      + '<button id="e3-m-clear">Стереть всё</button>'
      + '<button id="e3-m-undo">Отменить</button>'
    + '</div><div id="e3-m-out"></div>';
  const bindM = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
  bindM('e3-m-close', () => { m.style.display = 'none'; });
  bindM('e3-m-old', () => { m.style.display = 'none'; if (typeof openEditor2 === 'function') openEditor2(); });
  bindM('e3-m-snap', () => {
    const steps = [0.25, 0.5, 1], cur = editor2State.gridSnap;
    editor2State.gridSnap = steps[(steps.indexOf(cur) + 1) % steps.length];
    e3Say('Сетка ' + editor2State.gridSnap);
  });
  bindM('e3-m-free', () => { editor2State.snapEnabled = false; e3Say('Свободно'); });
  bindM('e3-m-loc', () => {
    const p = document.getElementById('e2-loc-panel');
    if (p) p.style.display = 'block';
    if (typeof renderE2Locations === 'function') renderE2Locations();
  });
  bindM('e3-m-copy', () => document.getElementById('e2-copy')?.click());
  bindM('e3-m-paste', () => document.getElementById('e2-paste')?.click());
  bindM('e3-m-prop', () => { if (typeof openE2Context === 'function') openE2Context(window.innerWidth / 2, window.innerHeight / 2, editor2State.selectedIdx); });
  bindM('e3-m-report', () => {
    const out = document.getElementById('e3-m-out');
    if (!out) return;
    let p = null;
    if (typeof trainerPreviewLevel === 'function') p = trainerPreviewLevel(currentLevelData) || {};
    out.innerHTML = '<table class="e3-mgrid"><tr><td>Проходит</td><td>' + (p.ok ? 'да' : 'нет') + '</td></tr>'
      + '<tr><td>Сбой на бите</td><td>' + (p.failBeat === null || p.failBeat === undefined ? '—' : p.failBeat) + '</td></tr>'
      + '<tr><td>Ходов</td><td>' + ((p.actions || []).length) + '</td></tr>'
      + '<tr><td>Медиана, мс</td><td>' + (p.solveMedianMs === undefined ? '—' : p.solveMedianMs) + '</td></tr></table>';
  });
  bindM('e3-m-clear', () => {
    if (!currentLevelData || !Array.isArray(currentLevelData.objects)) return;
    const prev = JSON.parse(JSON.stringify(currentLevelData.objects));
    if (typeof e2PushUndo === 'function') e2PushUndo({ action: 'generate', obj: { objects: prev }, generated: { objects: [] }, index: 0 });
    currentLevelData.objects = [];
    if (typeof rebuildLevel === 'function') rebuildLevel(currentLevelData);
    e3UpdateUndoBadge(); e3Say('Пусто');
  });
  bindM('e3-m-undo', () => { if (typeof e2Undo === 'function') e2Undo(); });
  e3Say('Мастер');
}
function e3UpdateUndoBadge() {
  const btn = document.getElementById('e3-undo');
  if (!btn) return;
  let badge = btn.querySelector('.e3-badge');
  if (!badge) { badge = document.createElement('span'); badge.className = 'e3-badge'; btn.appendChild(badge); }
  const n = (typeof e2UndoStack !== 'undefined') ? e2UndoStack.length : 0;
  badge.textContent = n ? String(n) : '';
  btn.disabled = !n;
}

// --- Поле: ввод, призрак, камера --------------------------------------------
function e3AttachInput() {
  if (e3InputBound) return;
  const cv = e3Canvas();
  if (!cv) return;
  e3InputBound = true;
  cv.addEventListener('pointerdown', e3OnDown);
  window.addEventListener('pointermove', e3OnMove);
  window.addEventListener('pointerup', e3OnUp);
  window.addEventListener('pointercancel', e3OnUp);
  window.addEventListener('resize', e3Resize);
  window.addEventListener('orientationchange', e3Resize);
}
function e3SnapPoint(cx, cy) {
  if (typeof e2WorldFromClient !== 'function' || typeof e2Snap !== 'function') return null;
  const p = e2WorldFromClient(cx, cy);
  return e2Snap(p.wx, p.wy);
}
function e3OnDown(ev) {
  if (!e3Open()) return;
  const cv = e3Canvas();
  if (ev.target !== cv) return;
  ev.preventDefault();
  hideE3Bubbles();
  e3Pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  e3LastPoint = { x: ev.clientX, y: ev.clientY };
  if (e3Pointers.size === 2) { e3StartPinch(); e3Stroke = null; e3DragObj = null; return; }
  const q = e3SnapPoint(ev.clientX, ev.clientY);
  if (!q) return;
  e3Ghost = q;
  if (e3Hand && e3Hand.erase) { e3EraseAt(q); e3Stroke = { erase: true, last: q }; }
  else {
    // Этап 2: попал в объект и рука не ластик — кандидат на перенос/кружки.
    let hit = -1;
    try {
      const p = e2WorldFromClient(ev.clientX, ev.clientY);
      hit = findHit(p.wx, p.wy, E2_UNIT || E3_UNIT);
    } catch (e) { hit = -1; }
    if (hit >= 0) {
      const obj = currentLevelData.objects[hit];
      e3DragObj = { idx: hit, obj: JSON.parse(JSON.stringify(obj)), startQ: q, moved: false };
      e3TapCandidate = { x: ev.clientX, y: ev.clientY, idx: hit };
      e3Stroke = null;
      return;
    }
    e3TapCandidate = null;
    // Этап 6: долгое нажатие на пустом месте — шестерёнка «Мастер».
    e3HoldStart(ev);
    if (e3Hand && (e3Hand.item || !e3Hand.more)) { e3Place(q); e3Stroke = { last: q }; }
  }
  e3UpdateUndoBadge();
}
function e3OnMove(ev) {
  if (!e3Open()) return;
  e3HoldMove(ev);
  const rec = e3Pointers.get(ev.pointerId);
  if (!rec) return;
  rec.x = ev.clientX; rec.y = ev.clientY;
  e3LastPoint = { x: ev.clientX, y: ev.clientY };
  if (e3Pointers.size === 2) { e3PinchMove(); return; }
  e3Ghost = e3SnapPoint(ev.clientX, ev.clientY);
  if (e3DragObj && e3Ghost) {
    if (Math.abs(e3Ghost.beat - e3DragObj.startQ.beat) > 0.01 || Math.abs(e3Ghost.y - e3DragObj.startQ.y) > 0.01)
      e3DragObj.moved = true;
    return; // перенос: объект не ставим-harm за каждым кадром
  }
  if (!e3Stroke || !e3Ghost) return;
  const q = e3Ghost;
  if (q.beat === e3Stroke.last.beat && q.y === e3Stroke.last.y) return; // шаг сетки
  e3Stroke.last = q;
  if (e3Stroke.erase) e3EraseAt(q); else e3Place(q);
  e3UpdateUndoBadge();
}
function e3OnUp(ev) {
  e3HoldCancel();
  e3Pointers.delete(ev.pointerId);
  if (e3Pointers.size < 2) e3Pinch = null;
  if (e3Pointers.size === 0) {
    if (e3DragObj) {
      const moved = e3DragObj.moved;
      const overErase = e3OverEraseCard(ev.clientX, ev.clientY);
      if (moved) {
        if (overErase) e3MoveToTrash(e3DragObj);
        else e3MoveObject(e3DragObj, ev.clientX, ev.clientY);
      } else if (e3TapCandidate) {
        e3ShowBubbles(e3TapCandidate.idx, ev.clientX, ev.clientY);
      }
      e3DragObj = null; e3TapCandidate = null;
    }
    e3Stroke = null; e3LastPoint = null;
  }
}
function e3StartPinch() {
  const pts = [...e3Pointers.values()];
  if (pts.length < 2) return;
  const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
  e3Pinch = { d0: d, zoom0: e3Cam.zoom, camX0: e3Cam.x, cx0: (pts[0].x + pts[1].x) / 2 };
}
function e3PinchMove() {
  const pts = [...e3Pointers.values()];
  if (pts.length < 2 || !e3Pinch) return;
  const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
  const cx = (pts[0].x + pts[1].x) / 2;
  e3Cam.zoom = Math.max(0.35, Math.min(2, e3Pinch.zoom0 * d / e3Pinch.d0));
  e3Cam.x = Math.max(0, e3Pinch.camX0 - (cx - e3Pinch.cx0) / (CONFIG.pixelsPerBeat * e3Cam.zoom) * CONFIG.pixelsPerBeat);
  e3SyncCam();
}
function e3SyncCam() {
  if (typeof editor2State !== 'undefined') {
    editor2State.camX = e3Cam.x;
    editor2State.zoom = e3Cam.zoom;
  }
}
function e3Place(q) {
  if (typeof e2PlaceAt !== 'function' || !e3Hand) return;
  let item;
  try { item = e3Hand.item ? e3Hand.item() : { type: e3Hand.id, defaults: {} }; }
  catch (e) { item = { type: e3Hand.id, defaults: {} }; }
  // Этап 5: краска окрашивает следующий поставленный объект
  if (e3Color) {
    item.defaults = item.defaults || {};
    if (item.type === 'orb' || item.type === 'pad') item.defaults.color = e3Color;
    else item.defaults.tint = e3Color;
  }
  e2PlaceAt(item, q.beat, q.y);
  e3Sfx('place');
  e3TutorialStep(2);
}
function e3EraseAt(q) {
  if (typeof e2EraseAt !== 'function') return;
  e2EraseAt(q.beat, q.y);
  e3Sfx('erase');
  hideE3Bubbles();
}

// --- Кадр: фон, объекты, призрак, едущая камера ------------------------------
function e3Resize() {
  const cv = e3Canvas();
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth || window.innerWidth, h = cv.clientHeight || window.innerHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  }
}
function e3Frame() {
  if (!e3Open()) { e3Raf = 0; return; }
  e3Draw();
  e3Raf = requestAnimationFrame(e3Frame);
}
function e3Draw() {
  const cv = e3Canvas();
  if (!cv) return;
  e3Resize();
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const groundY = h - CONFIG.groundHeight;
  let loc = null;
  try { loc = (currentLevelData.locations && currentLevelData.locations[0]) || null; } catch (e) {}
  const top = (loc && loc.skyTop) || '#15233c';
  const bottom = (loc && loc.skyBottom) || '#0d111a';
  const grad = g.createLinearGradient(0, 0, 0, groundY);
  grad.addColorStop(0, top); grad.addColorStop(1, bottom);
  g.fillStyle = grad; g.fillRect(0, 0, w, groundY);
  g.fillStyle = (loc && loc.groundColor) || '#25324a';
  g.fillRect(0, groundY, w, CONFIG.groundHeight);
  g.strokeStyle = (loc && loc.accent) || '#60a5fa';
  g.lineWidth = 2; g.beginPath(); g.moveTo(0, groundY); g.lineTo(w, groundY); g.stroke();

  // сетка по битам (только целые — ребёнку не нужны четверти)
  const ppb = CONFIG.pixelsPerBeat * e3Cam.zoom;
  const b0 = Math.max(0, Math.floor(e3Cam.x / CONFIG.pixelsPerBeat) - 1);
  const b1 = b0 + (w / ppb) + 2;
  g.strokeStyle = 'rgba(96,165,250,.25)'; g.lineWidth = 1;
  for (let b = b0; b <= b1; b++) {
    const sx = (b * CONFIG.pixelsPerBeat - e3Cam.x) * e3Cam.zoom;
    g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, groundY); g.stroke();
    g.fillStyle = 'rgba(191,219,254,.65)'; g.font = '12px monospace';
    g.fillText(String(b), sx + 3, 16);
  }

  // объекты — через кэш атласа, никаких новых спрайтов
  let objs = [];
  try { objs = (typeof level !== 'undefined' && level) ? level.slice() : (currentLevelData.objects || []).slice(); } catch (e) {}
  if (typeof sortedByZ === 'function') { try { objs = sortedByZ(objs); } catch (e) {} }
  objs.forEach((o) => {
    const wx = (o.x !== undefined ? o.x : (o.beat || 0) * CONFIG.pixelsPerBeat);
    const sx = (wx - e3Cam.x) * e3Cam.zoom;
    const topY = (o.y !== undefined ? o.y + (o.h || E3_UNIT) : (o.y || 0));
    const sy = groundY - topY * e3Cam.zoom;
    const sw = Math.max(E3_UNIT, (o.w || E3_UNIT) * e3Cam.zoom);
    const sh = Math.max(E3_UNIT, (o.h || E3_UNIT) * e3Cam.zoom);
    if (sx > w + sw || sx + sw < -sw) return;
    let drawn = false;
    if (typeof drawObjectSkin === 'function') {
      try { drawn = drawObjectSkin(g, o, sx, sy, sw, sh, e3Loc()); } catch (e) { drawn = false; }
    }
    if (!drawn) {
      g.fillStyle = '#60a5fa'; g.fillRect(sx, sy, sw, sh);
    }
  });

  // призрак — последним слоем, выше пальца на 44 px
  if (e3Ghost && e3Hand && !e3Hand.more) {
    const sx = (e3Ghost.beat * CONFIG.pixelsPerBeat - e3Cam.x) * e3Cam.zoom;
    const sy = groundY - e3Ghost.y * e3Cam.zoom - E3_GHOST_OFFSET;
    const size = E3_UNIT * e3Cam.zoom;
    g.save(); g.globalAlpha = 0.65;
    if (e3Hand.erase) {
      g.strokeStyle = '#ff6b6b'; g.lineWidth = 3;
      g.strokeRect(sx - size / 2, sy - size / 2, size, size);
    } else {
      const cell = e3CardCell(e3Hand);
      if (cell) g.drawImage(cell, sx - size / 2, sy - size / 2, size, size);
      else { g.fillStyle = '#78ffc8'; g.fillRect(sx - size / 2, sy - size / 2, size, size); }
    }
    g.restore();
  }

  // Этап 4: «Покажи как» — полупрозрачный кубик (60% alpha) по actions бота,
  // скорость — реальные бит-часы (getBeatFloat), чтобы совпадало с музыкой.
  if (e3ShowGhost) {
    const sg = e3ShowGhost;
    const beatNow = (typeof music !== 'undefined' && music.getBeatFloat)
      ? music.getBeatFloat() : (sg.start || 0);
    let b = beatNow;
    if (b < sg.start || b > sg.end) b = sg.start;
    const gx = (b * CONFIG.pixelsPerBeat - e3Cam.x) * e3Cam.zoom;
    const gy = groundY - CONFIG.playerSize * e3Cam.zoom;
    const sz = CONFIG.playerSize * e3Cam.zoom;
    g.save(); g.globalAlpha = 0.6; g.fillStyle = '#fb923c';
    g.shadowBlur = 12; g.shadowColor = '#fb923c';
    g.fillRect(gx, gy, sz, sz);
    g.restore();
    // трудное место — зелёный кружок
    if (e3ShowRing) {
      const rx = (e3ShowRing.beat * CONFIG.pixelsPerBeat - e3Cam.x) * e3Cam.zoom;
      g.save(); g.strokeStyle = '#78ffc8'; g.lineWidth = 3;
      g.beginPath(); g.arc(rx + sz / 2, gy + sz / 2, sz * 1.4, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
  }

  // камера едет у края
  if (e3LastPoint && !e3Pinch) {
    if (e3LastPoint.x > w - 60) e3Cam.x += 6;
    else if (e3LastPoint.x < 60) e3Cam.x = Math.max(0, e3Cam.x - 6);
    e3SyncCam();
  }
}

// --- Undo / «Играю» ---------------------------------------------------------
function e3Undo() {
  if (typeof e2Undo === 'function') e2Undo();
  e3Sfx('undo');
  e3UpdateUndoBadge();
  hideE3Bubbles();
}
function e3Play() {
  if (typeof saveEditor2Draft === 'function') saveEditor2Draft();
  e3Sfx('play');
  e3Say('Проверь!');
  e3TutorialStep(3);
  e3FromKidTest = true;             // этап 4: показать death-экран при смерти
  e3DeathInfo = null;
  hideE3Death();
  closeEditor3(true);
  if (typeof editor2State !== 'undefined') {
    editor2State.camX = e3Cam.x; editor2State.zoom = e3Cam.zoom;
  }
  if (typeof startEditor2Test === 'function') startEditor2Test();
}

// --- Этап 4: экран смерти, «Покажи как», «Подвинуть» ------------------------
function hideE3Death() {
  const d = document.getElementById('e3-death');
  if (d) { d.classList.remove('show'); d.innerHTML = ''; }
  e3ShowGhost = null; e3ShowRing = null;
}
function e3ShowDeath(beat) {
  if (!e3Open()) openEditor3(e3Cam.x);
  hideE3Bubbles();
  e3DeathInfo = { beat: +(beat || 0).toFixed(2), failBeat: +(beat || 0).toFixed(2) };
  e3ShowRing = { beat: e3DeathInfo.failBeat, y: 2 };
  const d = document.getElementById('e3-death');
  if (!d) return;
  const wrap = d.querySelector('#e3-field-wrap') || d.parentElement;
  const rect = wrap ? wrap.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
  const sx = ((e3DeathInfo.beat * CONFIG.pixelsPerBeat - e3Cam.x) * e3Cam.zoom);
  const sy = rect.height - CONFIG.groundHeight - 2 * E3_UNIT * e3Cam.zoom;
  const markX = Math.max(20, Math.min(rect.width - 20, sx));
  d.innerHTML = '<div class="e3-dim"></div>' +
    '<div class="e3-mark" style="left:' + markX + 'px;top:' + Math.max(20, sy) + 'px"></div>' +
    '<div class="e3-row">' +
      '<button class="e3-btn" id="e3-death-retry">↻ Ещё раз</button>' +
      '<button class="e3-btn alt" id="e3-death-show">👀 Покажи как</button>' +
    '</div>';
  d.classList.add('show');
  const retry = document.getElementById('e3-death-retry');
  const show = document.getElementById('e3-death-show');
  if (retry) retry.addEventListener('click', () => { e3Sfx('play'); e3Play(); });
  if (show) show.addEventListener('click', e3ShowHow);
  e3Say('Ой!');
}
function e3ShowHow() {
  if (!e3DeathInfo) return;
  e3Sfx('undo');
  let preview = null;
  if (typeof trainerPreviewLevel === 'function') {
    preview = trainerPreviewLevel(currentLevelData) || {};
  }
  const acts = (preview && preview.actions) || [];
  e3ShowGhost = { actions: acts, start: Math.max(0, e3DeathInfo.failBeat - 4),
                  end: e3DeathInfo.failBeat + 4, t0: e3Cam.x, i: 0 };
  const d = document.getElementById('e3-death');
  if (d) d.classList.remove('show');
  // «Подвинуть» — та же кнопка после показа (без опасного текста для ребёнка).
  const wrap = document.getElementById('e3-field-wrap');
  let btn = document.getElementById('e3-move-it');
  if (!btn && wrap) {
    btn = document.createElement('button');
    btn.id = 'e3-move-it'; btn.className = 'e3-btn alt';
    btn.style.cssText = 'position:absolute;right:10px;top:10px;width:140px;height:64px;z-index:208';
    btn.textContent = '➜ Подвинуть';
    btn.addEventListener('click', e3MoveIt);
    wrap.appendChild(btn);
  }
  if (btn) btn.style.display = 'block';
  e3Say('Смотри!');
}
function e3MoveIt() {
  const btn = document.getElementById('e3-move-it');
  if (btn) btn.style.display = 'none';
  if (!e3DeathInfo || typeof e2PushUndo !== 'function' || !currentLevelData || !currentLevelData.objects) return;
  const beat = e3DeathInfo.failBeat;
  let idx = -1, best = Infinity;
  currentLevelData.objects.forEach((o, i) => {
    if (!o.implemented && o.type !== 'spike' && o.type !== 'saw' && o.type !== 'gear') return;
    const d = Math.abs((o.beat || 0) - beat);
    if (d < best) { best = d; idx = i; }
  });
  if (idx >= 0) {
    const objs = currentLevelData.objects;
    const prevObj = JSON.parse(JSON.stringify(objs[idx]));
    const obj = JSON.parse(JSON.stringify(prevObj));
    obj.beat = +((obj.beat || 0) + 0.5).toFixed(3);
    if (obj.x !== undefined) obj.x = obj.beat * CONFIG.pixelsPerBeat;
    e2PushUndo({ action: 'change', index: idx, obj, prevObj });
    objs[idx] = obj;
    if (typeof rebuildLevel === 'function') rebuildLevel(currentLevelData);
  }
  hideE3Death();
  e3Sfx('place');
  let ok = false;
  if (typeof trainerPreviewLevel === 'function') {
    const p = trainerPreviewLevel(currentLevelData) || {};
    ok = !!p.ok;
  }
  if (ok) e3Play(); else e3Say('Почти!');
}

// --- Этап 2: перенос, ластик, три кружка -----------------------------------
function e3OverEraseCard(cx, cy) {
  const el = document.querySelector('.e3-card[data-card="erase"]');
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
}
function e3MoveObject(drag, cx, cy) {
  const q = e3SnapPoint(cx, cy);
  if (!q) return;
  const objs = currentLevelData.objects;
  if (drag.idx < 0 || drag.idx >= objs.length) return;
  const prev = JSON.parse(JSON.stringify(objs[drag.idx]));
  const next = JSON.parse(JSON.stringify(drag.obj));
  // перенос меняет только бит; вертикаль объекта сохраняем (иначе «прыгает»)
  next.beat = q.beat; next.y = (drag.obj.y !== undefined ? drag.obj.y : q.y);
  next.x = q.beat * CONFIG.pixelsPerBeat;
  e2PushUndo({ action: 'change', index: drag.idx, obj: next, prevObj: prev });
  objs[drag.idx] = next;
  rebuildLevel(currentLevelData);
  e3Sfx('place');
  e3UpdateUndoBadge();
}
function e3MoveToTrash(drag) {
  const objs = currentLevelData.objects;
  if (drag.idx < 0 || drag.idx >= objs.length) return;
  const removed = objs.splice(drag.idx, 1)[0];
  e2PushUndo({ action: 'erase', obj: JSON.parse(JSON.stringify(removed)), index: drag.idx });
  rebuildLevel(currentLevelData);
  e3Sfx('erase');
  e3UpdateUndoBadge();
}
function e3ShowBubbles(idx, cx, cy) {
  const box = document.getElementById('e3-bubbles');
  if (!box || idx < 0 || !currentLevelData.objects[idx]) return;
  const obj = currentLevelData.objects[idx];
  box.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'e3-bubble-row';
  const defs = [
    { cls: 'e3-b-color', glyph: '🎨', act: () => e3BubbleColor(idx) },
    { cls: 'e3-b-copy', glyph: '🔁', act: () => e3BubbleCopy(idx) },
    { cls: 'e3-b-del', glyph: '✕', act: () => e3BubbleDelete(idx) },
  ];
  defs.forEach((d) => {
    const b = document.createElement('button');
    b.className = 'e3-bubble ' + d.cls;
    b.textContent = d.glyph;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); d.act(); hideE3Bubbles(); });
    wrap.appendChild(b);
  });
  box.appendChild(wrap);
  const fw = document.getElementById('e3-field-wrap').getBoundingClientRect();
  wrap.style.left = Math.max(0, Math.min(fw.width - 216, cx - fw.left - 100)) + 'px';
  wrap.style.top = Math.max(0, cy - fw.top - 72) + 'px';
}
function e3BubbleColor(idx) {
  const obj = currentLevelData.objects[idx];
  if (!obj) return;
  const colors = ['yellow','blue','red','green','purple','orange','cyan','pink'];
  const next = colors[(colors.indexOf(obj.color) + 1) % colors.length];
  const prev = JSON.parse(JSON.stringify(obj));
  const upd = JSON.parse(JSON.stringify(obj)); upd.color = next;
  e2PushUndo({ action: 'change', index: idx, obj: upd, prevObj: prev });
  obj.color = next; rebuildLevel(currentLevelData); e3Sfx('place'); e3UpdateUndoBadge();
}
function e3BubbleCopy(idx) {
  const obj = currentLevelData.objects[idx];
  if (!obj) return;
  const copy = JSON.parse(JSON.stringify(obj));
  copy.beat = (obj.beat || 0) + 1;
  if (copy.x !== undefined) copy.x = copy.beat * CONFIG.pixelsPerBeat;
  e2PushUndo({ action: 'place', obj: JSON.parse(JSON.stringify(copy)), index: currentLevelData.objects.length });
  currentLevelData.objects.push(copy);
  rebuildLevel(currentLevelData); e3Sfx('place'); e3UpdateUndoBadge();
}
function e3BubbleDelete(idx) {
  const objs = currentLevelData.objects;
  if (idx < 0 || idx >= objs.length) return;
  const removed = objs.splice(idx, 1)[0];
  e2PushUndo({ action: 'erase', obj: JSON.parse(JSON.stringify(removed)), index: idx });
  rebuildLevel(currentLevelData); e3Sfx('erase'); e3UpdateUndoBadge();
}

// --- Этап 3: звук, голос, обучение, горка ---------------------------------
let e3Ctx = null;
let e3TutStep = 0;
function e3Sfx(kind) {
  if (!kidFlag('gd_editor_sfx')) return;
  try {
    if (typeof music !== 'undefined' && music.ctx) { e3SfxVia(music.ctx, kind); return; }
    if (!e3Ctx) e3Ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (e3Ctx.state === 'suspended') e3Ctx.resume().catch(() => {});
    e3SfxVia(e3Ctx, kind);
  } catch (e) {}
}
function e3SfxVia(ctx, kind) {
  const now = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.connect(g); g.connect(ctx.destination);
  const ops = {
    place: { a: 400, b: 900, t: 0.06, type: 'square', vol: 0.10 },
    erase: { a: 180, b: 60,  t: 0.09, type: 'sawtooth', vol: 0.08 },
    undo:  { a: 180, b: 120, t: 0.07, type: 'triangle', vol: 0.09 },
    play:  { a: 440, b: 660, t: 0.18, type: 'sine', vol: 0.12 },
    death: { a: 300, b: 80,  t: 0.22, type: 'triangle', vol: 0.10 },
  };
  const p = ops[kind] || ops.place;
  o.type = p.type;
  o.frequency.setValueAtTime(p.a, now);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, p.b), now + p.t);
  g.gain.setValueAtTime(p.vol, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + p.t);
  o.start(now); o.stop(now + p.t + 0.01);
}
function e3Say(text) {
  if (!kidFlag('gd_editor_speech')) return;
  try {
    if (typeof speechSynthesis === 'undefined') return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU'; u.rate = 1.0; u.pitch = 1.15; u.volume = 0.9;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) {}
}
function e3TutorialDone() {
  try { return localStorage.getItem('gd_editor_tutorial') === 'done'; } catch (e) { return false; }
}
function e3TutorialSet() {
  try { localStorage.setItem('gd_editor_tutorial', 'done'); } catch (e) {}
}
function e3FirstRun() {
  if (!kidFlag('gd_editor_tutorial') || e3TutorialDone()) { e3TutStep = 0; return; }
  // Горка на старте, если карта пустая: 3 кубика лесенкой + 1 колючка.
  try {
    if (currentLevelData.objects.length === 0) {
      const before = JSON.parse(JSON.stringify(currentLevelData));
      [[1, 88], [3, 132], [5, 176]].forEach(([b, y], i) => {
        e2PlaceAt({ type: 'block', defaults: { w: 1 } }, b, y);
      });
      e2PlaceAt({ type: 'spike', defaults: {} }, 7, 220);
      e2PushUndo({ action: 'generate', obj: before, generated: JSON.parse(JSON.stringify(currentLevelData)) });
      e3UpdateUndoBadge();
    }
  } catch (e) {}
  e3TutStep = 1;
  e3TutorialStep(0);
  e3Say('Возьми колючку');
}
function e3TutorialStep(n) {
  if (!kidFlag('gd_editor_tutorial') || e3TutorialDone()) return;
  const box = document.getElementById('e3-tutorial');
  if (!box) return;
  if (n === 1 && e3TutStep === 1) e3TutStep = 2;
  else if (n === 2 && e3TutStep === 2) e3TutStep = 3;
  else if (n === 3 && e3TutStep === 3) {
    e3TutStep = 0; e3TutorialSet(); box.innerHTML = '';
    document.querySelectorAll('.e3-pulse').forEach((el) => el.classList.remove('e3-pulse'));
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    return;
  }
  const texts = {
    1: 'Возьми меня',
    2: 'Поставь сюда',
    3: 'Проверь!',
  };
  box.innerHTML = '';
  document.querySelectorAll('.e3-pulse').forEach((el) => el.classList.remove('e3-pulse'));
  if (!texts[e3TutStep]) return;
  const b = document.createElement('div');
  b.className = 'e3-tip';
  b.textContent = texts[e3TutStep];
  box.appendChild(b);
  if (e3TutStep === 1) {
    const c = document.querySelector('.e3-card[data-card="spike"]');
    if (c) c.classList.add('e3-pulse');
  } else if (e3TutStep === 2) {
    const c = document.querySelector('.e3-card[data-card="block"]');
    if (c) c.classList.add('e3-pulse');
  } else if (e3TutStep === 3) {
    document.getElementById('e3-play')?.classList.add('e3-pulse');
  }
}
function hideE3Bubbles() {
  const box = document.getElementById('e3-bubbles');
  if (box) box.innerHTML = '';
}

// --- Тумблер в настройках ---------------------------------------------------
(function bindKidToggle() {
  const b = document.getElementById('kid-toggle');
  if (!b) return;
  try { b.checked = kidFlag('gd_editor_kid'); } catch (e) {}
  b.addEventListener('change', () => {
    kidSet('gd_editor_kid', b.checked);
    if (!b.checked && e3Open()) closeEditor3();
  });
})();

// --- Кнопки дока ------------------------------------------------------------
(function bindE3Dock() {
  document.getElementById('e3-undo')?.addEventListener('click', (e) => { e.stopPropagation(); e3Undo(); });
  document.getElementById('e3-play')?.addEventListener('click', (e) => { e.stopPropagation(); e3Play(); });
  document.getElementById('e3-gear')?.addEventListener('click', (e) => { e.stopPropagation(); e3OpenMaster(); });
})();
