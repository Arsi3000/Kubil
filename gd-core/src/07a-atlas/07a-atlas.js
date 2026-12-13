// ПИЛОТ: векторные скины всех четырёх локаций.
// Один и тот же объект рисуется по-разному в зависимости от палитры P,
// но сохраняет «роль» (шип — опасность, блок — опора).
// Всё рисуется кодом: ни одного внешнего файла.

const PAL = {
  desert: { name:'ПУСТЫЕЯ', a:'#f59e0b', a2:'#06b6d4', g:'#d97706', d:'#7c2d12',
            l:'#fde68a', mat:'#c98a3c', matDark:'#7a4a18', danger:'#ff6b35' },
  forest: { name:'ЛЕС', a:'#22c55e', a2:'#84cc16', g:'#166534', d:'#0f2a18',
            l:'#86efac', mat:'#7a5230', matDark:'#3d2a16', danger:'#ff6b35' },
  factory:{ name:'ЗАВОД', a:'#94a3b8', a2:'#f97316', g:'#475569', d:'#0f172a',
            l:'#fb923c', mat:'#8195ab', matDark:'#334155', danger:'#ff6b35' },
  school: { name:'ШКОЛА', a:'#f472b6', a2:'#fbbf24', g:'#a16207', d:'#3b2a1a',
            l:'#f9a8d4', mat:'#e8d9b8', matDark:'#9a8460', danger:'#ff6b35' },
};

// ---------- примитивы ----------
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function lg(g, x0, y0, x1, y1, c0, c1) {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  q.addColorStop(0, c0); q.addColorStop(1, c1); return q;
}
function poly(g, pts) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}
function dot(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = c; g.fill(); }

// ---------- ШИП: роль одна (опасность), форма — своя ----------
function spikeDesert(g, S, P) {          // обелиск с иероглифами
  const w = S * 0.42, h = S * 0.9, x = S / 2, y = S * 0.92;
  poly(g, [[x - w * .55, y], [x - w * .38, y - h], [x + w * .38, y - h], [x + w * .55, y]]);
  g.fillStyle = lg(g, 0, y - h, 0, y, P.l, '#c2410c'); g.fill();
  g.strokeStyle = '#3b1a06'; g.lineWidth = S * .035; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = S * .012;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - w * .22, y - h * (.28 + i * .22)); g.lineTo(x + w * .22, y - h * (.28 + i * .22)); g.stroke(); }
  dot(g, x, y - h * .95, S * .035, '#fff7d6');
}
function spikeForest(g, S, P) {          // шиповник: толстая колючка с зазубринами
  const x = S / 2, y = S * .92, w = S * .28, h = S * .84;
  // бока колючки — квадратичные кривые; зазубрины ставим ТОЧНО на кривую,
  // иначе они висят в воздухе (первая версия так и выглядела)
  const side = (t, sgn) => {
    const P0 = [x - sgn * w, y], P1 = [x - sgn * w * .34, y - h * .55], P2 = [x + S * .012, y - h];
    const u = 1 - t;
    return [u*u*P0[0] + 2*u*t*P1[0] + t*t*P2[0], u*u*P0[1] + 2*u*t*P1[1] + t*t*P2[1]];
  };
  const bodyPath = () => {
    g.beginPath();
    const n = 24;
    for (let i = 0; i <= n; i++) { const [bx, by] = side(i / n, -1); i ? g.lineTo(bx, by) : g.moveTo(bx, by); }
    for (let i = n; i >= 0; i--) { const [bx, by] = side(i / n, 1); g.lineTo(bx, by); }
    g.closePath();
  };
  bodyPath();
  g.fillStyle = lg(g, x, y - h, x, y, '#8b5a2b', '#3d2712'); g.fill();
  g.strokeStyle = '#1f1408'; g.lineWidth = S * .028; g.stroke();
  // мох у основания — внутри тела
  g.save(); bodyPath(); g.clip();
  g.fillStyle = P.a; g.beginPath(); g.ellipse(x, y - S * .01, w * 1.1, S * .085, 0, 0, 6.2832); g.fill();
  dot(g, x - w * .45, y - h * .30, S * .026, P.a2);
  dot(g, x + w * .38, y - h * .46, S * .022, P.a2);
  g.restore();
  // зазубрины: основание — на кривой, острие — наружу и вверх
  g.fillStyle = '#9c6b38';
  for (const sgn of [-1, 1]) {
    for (let i = 1; i <= 4; i++) {
      const t = i / 5.2;
      const [bx, by] = side(t, sgn);
      g.beginPath();
      g.moveTo(bx, by + S * .030);
      g.lineTo(bx + sgn * S * .095, by - S * .055);
      g.lineTo(bx - sgn * S * .008, by - S * .070);
      g.closePath(); g.fill();
    }
  }
  dot(g, x + S * .012, y - h + S * .012, S * .034, P.danger);
}
function spikeFactory(g, S, P) {         // остриё трубы + срез
  const x = S / 2, y = S * .92;
  poly(g, [[x - S * .30, y], [x - S * .30, y - S * .58], [x, y - S * .95], [x + S * .30, y - S * .58], [x + S * .30, y]]);
  g.fillStyle = lg(g, x - S * .3, 0, x + S * .3, 0, '#cbd5e1', '#3f4b5b'); g.fill();
  g.strokeStyle = '#111827'; g.lineWidth = S * .035; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = S * .02;
  g.beginPath(); g.moveTo(x - S * .12, y - S * .10); g.lineTo(x - S * .12, y - S * .60); g.stroke();
  dot(g, x, y - S * .985, S * .04, '#f97316');
  dot(g, x - S * .16, y - S * .30, S * .028, P.a2); dot(g, x + S * .17, y - S * .44, S * .028, P.a2);
}
function spikeSchool(g, S, P) {          // карандаш: грифель вверх, корпус вниз
  const x = S / 2, base = S * .92, w = S * .28, tip = base - S * .92;
  poly(g, [[x - w, base], [x - w, tip + S * .26], [x, tip], [x + w, tip + S * .26], [x + w, base]]);
  g.fillStyle = lg(g, x - w, 0, x + w, 0, '#ffd166', '#e08a1e'); g.fill();
  g.strokeStyle = '#3f2a12'; g.lineWidth = S * .03; g.stroke();
  // грифель
  poly(g, [[x, tip], [x - w * .55, tip + S * .15], [x + w * .55, tip + S * .15]]);
  g.fillStyle = '#2b2b2b'; g.fill();
  // металлический ободок и ластик — у основания
  g.fillStyle = '#9aa3ad'; g.fillRect(x - w, base - S * .20, w * 2, S * .08);
  g.fillStyle = P.a; g.fillRect(x - w, base - S * .12, w * 2, S * .12);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = S * .012;
  g.beginPath(); g.moveTo(x - w * .55, base - S * .30); g.lineTo(x - w * .55, base - S * .55); g.stroke();
}

// ---------- БЛОК: роль — опора ----------
function blockDesert(g, S, P) {          // песчаник со слоями и иероглифом
  const m = S * .10, s = S - m * 2;
  rr(g, m, m, s, s, S * .06);
  g.fillStyle = lg(g, 0, m, 0, m + s, P.mat, P.matDark); g.fill();
  g.strokeStyle = P.d; g.lineWidth = S * .035; g.stroke();
  g.strokeStyle = 'rgba(60,30,8,.45)'; g.lineWidth = S * .02;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(m, m + s * i / 4); g.lineTo(m + s, m + s * i / 4 + (i % 2 ? S * .02 : -S * .02)); g.stroke(); }
  // иероглиф: глаз + анх
  g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = S * .025;
  g.beginPath(); g.ellipse(S / 2, S * .40, S * .13, S * .075, 0, 0, 6.2832); g.stroke();
  dot(g, S / 2, S * .40, S * .035, '#fde68a');
  g.beginPath(); g.arc(S / 2, S * .62, S * .06, 0, 6.2832); g.stroke();
  g.beginPath(); g.moveTo(S / 2, S * .68); g.lineTo(S / 2, S * .78); g.stroke();
  // двойная обводка (4б): белая внутренняя
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = S * .012;
  rr(g, m + S * .035, m + S * .035, s - S * .07, s - S * .07, S * .04); g.stroke();
}
function blockForest(g, S, P) {          // бревно с мхом
  const m = S * .10, s = S - m * 2;
  rr(g, m, m + S * .04, s, s - S * .08, s * .22);
  g.fillStyle = lg(g, m, 0, m + s, 0, P.mat, P.matDark); g.fill();
  g.strokeStyle = '#2a1a0c'; g.lineWidth = S * .035; g.stroke();
  g.strokeStyle = 'rgba(40,24,10,.5)'; g.lineWidth = S * .015;
  for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(m + s * i / 5, m + S * .04); g.lineTo(m + s * i / 5, m + s - S * .04); g.stroke(); }
  // мох сверху
  g.fillStyle = P.a;
  g.beginPath(); g.moveTo(m + S * .04, m + S * .10);
  for (let i = 0; i <= 6; i++) { const t = i / 6; g.lineTo(m + S * .04 + t * (s - S * .08), m + S * .10 + Math.sin(t * 6) * S * .035); }
  g.lineTo(m + s - S * .04, m + S * .04); g.lineTo(m + S * .04, m + S * .04); g.closePath(); g.fill();
  dot(g, m + s * .30, m + s * .42, S * .035, P.a2);
}
function blockFactory(g, S, P) {         // стальной лист с заклёпками
  const m = S * .10, s = S - m * 2;
  rr(g, m, m, s, s, S * .04);
  g.fillStyle = lg(g, m, m, m + s, m + s, '#9fb0c4', '#3a4556'); g.fill();
  g.strokeStyle = '#0b1220'; g.lineWidth = S * .035; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = S * .012;
  g.beginPath(); g.moveTo(m + S * .10, m + S * .10); g.lineTo(m + s - S * .10, m + s - S * .10); g.stroke();
  for (const [dx, dy] of [[.16,.16],[.16,.84],[.84,.16],[.84,.84]]) {
    dot(g, m + s * dx, m + s * dy, S * .035, '#cbd5e1');
    dot(g, m + s * dx, m + s * dy, S * .018, '#334155');
  }
  g.fillStyle = P.a2; g.fillRect(m + s * .30, m + s * .46, s * .40, S * .05);
}
function blockSchool(g, S, P) {          // книга (корешок слева) 
  const m = S * .10, s = S - m * 2;
  rr(g, m, m + S * .03, s - S * .06, s - S * .06, S * .04);
  g.fillStyle = lg(g, 0, m, 0, m + s, '#f3e7c8', '#c8b48a'); g.fill();
  g.strokeStyle = '#6b5334'; g.lineWidth = S * .03; g.stroke();
  g.fillStyle = P.a; g.fillRect(m, m + S * .03, s * .16, s - S * .06);
  g.strokeStyle = 'rgba(120,90,50,.55)'; g.lineWidth = S * .014;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(m + s * .24, m + S * .12 + i * S * .16); g.lineTo(m + s * .86, m + S * .12 + i * S * .16); g.stroke(); }
  g.fillStyle = P.a2; g.font = 'bold ' + (S * .17) + 'px system-ui'; g.textAlign = 'center';
  g.fillText('5', m + s * .55, m + s * .55);
}

// ---------- ПИЛА: острая, вращается ----------
function sawDesert(g, S, P) {            // диск с камнями
  const cx = S / 2, cy = S / 2, R = S * .40, n = 10;
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = i / (n * 2) * 6.2832, r = i % 2 ? R * .78 : R;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath(); g.fillStyle = lg(g, cx - R, cy - R, cx + R, cy + R, '#fbbf24', '#b45309'); g.fill();
  g.strokeStyle = '#4a2405'; g.lineWidth = S * .03; g.stroke();
  dot(g, cx, cy, R * .42, '#7c2d12'); dot(g, cx, cy, R * .18, P.a2);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; dot(g, cx + Math.cos(a) * R * .62, cy + Math.sin(a) * R * .62, S * .035, '#22d3ee'); }
}
function sawForest(g, S, P) {            // лист с зубцами
  const cx = S / 2, cy = S / 2, R = S * .42, n = 9;
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = i / (n * 2) * 6.2832, r = i % 2 ? R * .62 : R;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath(); g.fillStyle = lg(g, cx, cy - R, cx, cy + R, P.a2, P.d); g.fill();
  g.strokeStyle = '#14532d'; g.lineWidth = S * .03; g.stroke();
  dot(g, cx, cy, R * .22, '#14532d');
  dot(g, cx, cy, R * .09, P.a2);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = S * .018;
  g.beginPath(); g.moveTo(cx, cy + R * .7); g.lineTo(cx, cy - R * .7); g.stroke();
  for (let i = -2; i <= 2; i++) { if (!i) continue; g.beginPath(); g.moveTo(cx, cy + i * R * .18); g.lineTo(cx + R * .5, cy + i * R * .18 - R * .12); g.stroke(); }
}
function sawFactory(g, S, P) {           // циркулярка
  const cx = S / 2, cy = S / 2, R = S * .42, n = 12;
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = i / (n * 2) * 6.2832, r = i % 2 ? R * .86 : R;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath(); g.fillStyle = lg(g, cx - R, cy - R, cx + R, cy + R, '#e2e8f0', '#64748b'); g.fill();
  g.strokeStyle = '#1e293b'; g.lineWidth = S * .028; g.stroke();
  dot(g, cx, cy, R * .30, '#334155'); dot(g, cx, cy, R * .10, P.a2);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = S * .02;
  g.beginPath(); g.moveTo(cx - R * .55, cy - R * .55); g.lineTo(cx + R * .1, cy + R * .1); g.stroke();
}
function sawSchool(g, S, P) {            // точилка
  const cx = S / 2, cy = S / 2, R = S * .40;
  rr(g, cx - R, cy - R * .8, R * 2, R * 1.6, S * .08);
  g.fillStyle = lg(g, cx - R, 0, cx + R, 0, '#cbd5e1', '#7c8797'); g.fill();
  g.strokeStyle = '#3f4a5a'; g.lineWidth = S * .03; g.stroke();
  dot(g, cx, cy, R * .48, '#2b2b2b'); dot(g, cx, cy, R * .22, P.a);
  // зубцы
  g.fillStyle = '#e2e8f0';
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; poly(g, [[cx + Math.cos(a) * R * .48, cy + Math.sin(a) * R * .48], [cx + Math.cos(a + .5) * R * .78, cy + Math.sin(a + .5) * R * .78], [cx + Math.cos(a + .28) * R * .5, cy + Math.sin(a + .28) * R * .5]]); g.fill(); }
}

// ---------- ПАД ----------
function padDesert(g, S, P) {            // гейзер: каменное кольцо и струи песка
  const x = S / 2, y = S * .84;
  // струи: три сужающихся конуса вверх
  for (let i = -1; i <= 1; i++) {
    const cxx = x + i * S * .15, hh = S * (.30 + (1 - Math.abs(i)) * .14);
    poly(g, [[cxx - S * .085, y - S * .06], [cxx - S * .022, y - hh], [cxx + S * .022, y - hh], [cxx + S * .085, y - S * .06]]);
    g.fillStyle = lg(g, 0, y - hh, 0, y, P.l, P.a); g.fill();
  }
  // каменное кольцо источника
  g.beginPath(); g.ellipse(x, y - S * .03, S * .30, S * .10, 0, 0, 6.2832);
  g.fillStyle = lg(g, x - S * .3, 0, x + S * .3, 0, P.mat, P.matDark); g.fill();
  g.strokeStyle = P.d; g.lineWidth = S * .028; g.stroke();
  g.beginPath(); g.ellipse(x, y - S * .03, S * .18, S * .055, 0, 0, 6.2832);
  g.fillStyle = P.a2; g.fill();
  // стрелка вверх (принцип 3)
  g.fillStyle = '#fff';
  poly(g, [[x, y - S * .60], [x + S * .085, y - S * .48], [x - S * .085, y - S * .48]]); g.fill();
}
function padForest(g, S, P) {            // гриб-прыгун: шляпка снизу, стрелка сверху
  const x = S / 2, y = S * .90;
  // ножка до самой земли, чтобы пад «стоял», а не висел
  g.fillStyle = '#f3e7c8';
  g.beginPath();
  g.moveTo(x - S * .075, y); g.lineTo(x - S * .045, y - S * .34);
  g.lineTo(x + S * .045, y - S * .34); g.lineTo(x + S * .075, y); g.closePath(); g.fill();
  g.strokeStyle = '#9a8460'; g.lineWidth = S * .014; g.stroke();
  // шляпка
  g.beginPath(); g.ellipse(x, y - S * .36, S * .26, S * .17, 0, Math.PI, 0);
  g.fillStyle = lg(g, x - S * .26, 0, x + S * .26, 0, '#ef4444', '#8f1d1d'); g.fill();
  g.strokeStyle = '#5b1a1a'; g.lineWidth = S * .024; g.stroke();
  g.beginPath(); g.ellipse(x, y - S * .36, S * .26, S * .06, 0, 0, Math.PI); g.fillStyle = '#f5e6c8'; g.fill();
  dot(g, x - S * .11, y - S * .40, S * .038, '#fef3c7');
  dot(g, x + S * .09, y - S * .38, S * .030, '#fef3c7');
  // стрелка вверх (принцип 3)
  g.fillStyle = '#fff';
  poly(g, [[x, y - S * .78], [x + S * .085, y - S * .64], [x - S * .085, y - S * .64]]); g.fill();
  g.globalAlpha = .35; poly(g, [[x, y - S * .68], [x + S * .05, y - S * .60], [x - S * .05, y - S * .60]]); g.fill(); g.globalAlpha = 1;
}
function padFactory(g, S, P) {           // пружина
  const x = S / 2, y = S * .84;
  g.strokeStyle = P.a; g.lineWidth = S * .055; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i <= 4; i++) g.lineTo(x - S * .16 + (i % 2 ? S * .32 : 0), y - i * S * .10);
  g.stroke();
  rr(g, x - S * .26, y - S * .06, S * .52, S * .10, S * .03); g.fillStyle = '#64748b'; g.fill();
  g.fillStyle = '#fff'; poly(g, [[x, y - S * .62], [x + S * .07, y - S * .52], [x - S * .07, y - S * .52]]); g.fill();
}
function padSchool(g, S, P) {            // кнопка-батут
  const x = S / 2, y = S * .80;
  g.beginPath(); g.ellipse(x, y, S * .30, S * .11, 0, 0, 6.2832);
  g.fillStyle = lg(g, 0, y - S * .1, 0, y + S * .1, P.a2, '#b45309'); g.fill();
  g.strokeStyle = '#4a2405'; g.lineWidth = S * .03; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x, y - S * .02, S * .17, S * .05, 0, 0, 6.2832); g.fill();
  g.fillStyle = '#fff'; poly(g, [[x, y - S * .40], [x + S * .08, y - S * .28], [x - S * .08, y - S * .28]]); g.fill();
}

// ---------- ОРБ: всегда «вспышка» ----------
function orb(g, S, P, kind, loc) {
  const cx = S / 2, cy = S / 2, R = S * .24;
  const c = { yellow: P.l, blue: '#60a5fa', red: '#f87171', green: '#4ade80', black: '#334155', spider: P.a2 }[kind] || P.l;
  const gl = g.createRadialGradient(cx, cy, 0, cx, cy, R * 2.2);
  gl.addColorStop(0, c + 'dd'); gl.addColorStop(.45, c + '55'); gl.addColorStop(1, c + '00');
  g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, R * 2.2, 0, 6.2832); g.fill();

  if (loc === 'desert') {                    // солнечный диск с лучами
    g.strokeStyle = c; g.lineWidth = S * .022;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.2832;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * R * 1.25, cy + Math.sin(a) * R * 1.25);
      g.lineTo(cx + Math.cos(a) * R * 1.62, cy + Math.sin(a) * R * 1.62);
      g.stroke();
    }
  } else if (loc === 'forest') {             // светлячок: крылышки
    g.fillStyle = 'rgba(255,255,255,.45)';
    for (const sgn of [-1, 1]) {
      g.beginPath(); g.ellipse(cx + sgn * R * .75, cy - R * .45, R * .55, R * .32, sgn * .7, 0, 6.2832); g.fill();
    }
  } else if (loc === 'factory') {            // катушка: обмотка
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = S * .016;
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.ellipse(cx, cy + i * R * .30, R * .92, R * .22, 0, 0, 6.2832); g.stroke();
    }
  } else {                                   // яблоко: листик
    g.strokeStyle = '#3f2a12'; g.lineWidth = S * .028;
    g.beginPath(); g.moveTo(cx, cy - R * .85); g.quadraticCurveTo(cx + S * .03, cy - R * 1.35, cx + S * .09, cy - R * 1.30); g.stroke();
    g.beginPath(); g.ellipse(cx + S * .12, cy - R * 1.28, S * .055, S * .028, -.5, 0, 6.2832);
    g.fillStyle = '#22c55e'; g.fill();
  }

  if (kind === 'green') {                    // ПЛАН 8 / B: мираж — двойной контур
    g.strokeStyle = 'rgba(74,222,128,.85)'; g.lineWidth = S * .014;
    g.beginPath(); g.arc(cx, cy, R * 1.32, 0, 6.2832); g.stroke();
    g.strokeStyle = 'rgba(74,222,128,.45)'; g.lineWidth = S * .010;
    g.beginPath(); g.arc(cx, cy, R * 1.62, 0, 6.2832); g.stroke();
  }

  g.beginPath(); g.arc(cx, cy, R, 0, 6.2832);
  g.fillStyle = lg(g, cx - R, cy - R, cx + R, cy + R, '#ffffff', c); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = S * .022; g.stroke();
  dot(g, cx - R * .3, cy - R * .3, R * .26, 'rgba(255,255,255,.9)');
}

// ---------- МОНЕТА ----------
function coin(g, S, P, loc) {
  const cx = S / 2, cy = S / 2, R = S * .24;
  const gl = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.9);
  gl.addColorStop(0, '#fde68a88'); gl.addColorStop(1, '#fde68a00');
  g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, R * 1.9, 0, 6.2832); g.fill();
  g.beginPath(); g.arc(cx, cy, R, 0, 6.2832);
  g.fillStyle = lg(g, cx - R, cy - R, cx + R, cy + R, '#fef3c7', '#d97706'); g.fill();
  g.strokeStyle = '#7c2d12'; g.lineWidth = S * .022; g.stroke();
  g.beginPath(); g.arc(cx, cy, R * .62, 0, 6.2832); g.strokeStyle = 'rgba(124,45,18,.5)'; g.lineWidth = S * .015; g.stroke();
  if (loc === 'desert') {           // скарабей
    dot(g, cx, cy, R * .30, '#7c2d12');
    g.strokeStyle = '#7c2d12'; g.lineWidth = S * .018;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + s * R * .45, cy - R * .38); g.stroke(); }
  } else if (loc === 'forest') {    // жёлудь
    g.beginPath(); g.ellipse(cx, cy + R * .1, R * .38, R * .48, 0, 0, 6.2832); g.fillStyle = '#92400e'; g.fill();
    g.fillStyle = '#3f2a12'; g.fillRect(cx - R * .42, cy - R * .30, R * .84, R * .22);
  } else if (loc === 'factory') {   // гайка
    g.strokeStyle = '#475569'; g.lineWidth = S * .05; g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; const x = cx + Math.cos(a) * R * .48, y = cy + Math.sin(a) * R * .48; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.stroke();
  } else {                          // жетон с пятёркой
    g.fillStyle = '#b45309'; g.font = 'bold ' + (S * .22) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('5', cx, cy + S * .01);
  }
}

// ---------- ПОРТАЛ ----------
function portal(g, S, P, loc) {
  const cx = S / 2, cy = S * .45, R = S * .30;
  const gl = g.createRadialGradient(cx, cy, R * .2, cx, cy, R * 1.6);
  gl.addColorStop(0, P.a2 + 'cc'); gl.addColorStop(1, P.a2 + '00');
  g.fillStyle = gl; g.beginPath(); g.ellipse(cx, cy, R * 1.5, R * 2.0, 0, 0, 6.2832); g.fill();
  g.strokeStyle = P.a; g.lineWidth = S * .055;
  g.beginPath(); g.ellipse(cx, cy, R * .82, R * 1.35, 0, 0, 6.2832); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = S * .018;
  g.beginPath(); g.ellipse(cx, cy, R * .82, R * 1.35, 0, 0, 6.2832); g.stroke();
  g.fillStyle = P.a2 + 'aa';
  g.beginPath(); g.ellipse(cx, cy, R * .62, R * 1.15, 0, 0, 6.2832); g.fill();
  if (loc === 'desert') { dot(g, cx, cy - R * 1.05, S * .035, P.l); dot(g, cx, cy + R * 1.05, S * .035, P.l); }
  if (loc === 'school') { g.fillStyle = '#b45309'; g.fillRect(cx + R * .5, cy - R * .2, S * .04, S * .04); }
}

// ---------- ГЕРОЙ-КУБ ----------
function heroCube(g, S, P, loc) {
  const m = S * .16, s = S - m * 2, r = loc === 'school' ? S * .14 : S * .06;
  g.save();
  // свечение
  const gl = g.createRadialGradient(S / 2, S / 2, s * .2, S / 2, S / 2, s * .9);
  gl.addColorStop(0, P.a + '77'); gl.addColorStop(1, P.a + '00');
  g.fillStyle = gl; g.beginPath(); g.arc(S / 2, S / 2, s * .95, 0, 6.2832); g.fill();
  rr(g, m, m, s, s, r);
  g.fillStyle = lg(g, m, m, m + s, m + s, P.mat, P.matDark); g.fill();
  g.strokeStyle = P.a; g.lineWidth = S * .045; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = S * .015; g.stroke();
  if (loc === 'desert') {                 // панцирь + хвост
    g.strokeStyle = '#7c2d12'; g.lineWidth = S * .02;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(m + s * i / 3, m + s * .18); g.lineTo(m + s * i / 3, m + s * .82); g.stroke(); }
    g.strokeStyle = P.l; g.lineWidth = S * .05; g.lineCap = 'round';
    g.beginPath(); g.moveTo(m + s * .82, m + s * .55); g.quadraticCurveTo(S * 1.02, m + s * .3, S * .93, m + s * .02); g.stroke();
    dot(g, S * .93, m + s * .02, S * .04, P.danger);
    dot(g, m + s * .28, m + s * .35, S * .05, '#111'); dot(g, m + s * .28, m + s * .35, S * .022, '#fff');
  } else if (loc === 'forest') {          // пень-голем: мох и грибы
    g.fillStyle = P.a;
    g.beginPath(); g.moveTo(m, m + s * .22);
    for (let i = 0; i <= 6; i++) g.lineTo(m + s * i / 6, m + s * .22 + Math.sin(i) * S * .03);
    g.lineTo(m + s, m); g.lineTo(m, m); g.closePath(); g.fill();
    dot(g, m + s * .22, m + s * .22, S * .05, P.a2); dot(g, m + s * .80, m + s * .20, S * .04, P.a2);
    dot(g, m + s * .35, m + s * .55, S * .045, '#111'); dot(g, m + s * .65, m + s * .55, S * .045, '#111');
  } else if (loc === 'factory') {         // болты и шов
    for (const [dx, dy] of [[.14,.14],[.86,.14],[.14,.86],[.86,.86]]) { dot(g, m + s * dx, m + s * dy, S * .04, '#cbd5e1'); dot(g, m + s * dx, m + s * dy, S * .02, '#1e293b'); }
    g.fillStyle = '#1e293b'; g.fillRect(m + s * .18, m + s * .48, s * .64, S * .035);
    g.fillStyle = P.a2; g.fillRect(m + s * .30, m + s * .56, s * .40, S * .06);
    dot(g, m + s * .32, m + s * .28, S * .05, '#0f172a'); dot(g, m + s * .32, m + s * .28, S * .02, P.a2);
  } else {                                 // рюкзак с молнией
    g.strokeStyle = P.a2; g.lineWidth = S * .045; g.lineCap = 'round';
    g.beginPath(); g.moveTo(m + s * .05, m + s * .5); g.lineTo(m + s * .95, m + s * .5); g.stroke();
    for (let i = 0; i < 5; i++) { g.fillStyle = '#9ca3af'; g.fillRect(m + s * (.1 + i * .18), m + s * .44, S * .05, S * .10); }
    rr(g, m + s * .22, m + s * .12, s * .56, s * .24, S * .04); g.fillStyle = P.a; g.fill();
    dot(g, m + s * .30, m + s * .60, S * .04, '#111'); dot(g, m + s * .30, m + s * .60, S * .018, '#fff');
  }
  g.restore();
}

// ---------- таблица «что чем рисуется» ----------
// ПЛАН 8 / этап 0: реестр переименован из SKINS (имя занято в 05-input.js).
const ATLAS_SKINS = {
  spike:  { desert: spikeDesert,  forest: spikeForest,  factory: spikeFactory,  school: spikeSchool },
  block:  { desert: blockDesert,  forest: blockForest,  factory: blockFactory,  school: blockSchool },
  saw:    { desert: sawDesert,    forest: sawForest,    factory: sawFactory,    school: sawSchool },
  pad:    { desert: padDesert,    forest: padForest,    factory: padFactory,    school: padSchool },
  hero:   { desert: heroCube,     forest: heroCube,     factory: heroCube,      school: heroCube },
};

function drawCell(g, kind, loc, S, variant) {
  const P = PAL[loc];
  g.save();
  g.clearRect(0, 0, S, S);
  if (kind === 'orb') { orb(g, S, P, variant || 'yellow', loc); g.restore(); return; }
  if (kind === 'pad') {
    const fn = ATLAS_SKINS.pad && ATLAS_SKINS.pad[loc];
    if (fn) fn(g, S, P, loc);
    // ПЛАН 8 / B: цветная метка эффекта поверх формы локации.
    const pc = { red:'#f87171', purple:'#c084fc', blue:'#60a5fa', dash:'#22d3ee', black:'#334155' }[variant];
    if (pc) {
      g.fillStyle = pc;
      g.beginPath(); g.arc(S/2, S*.30, S*.09, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = S*.018; g.stroke();
    }
    g.restore(); return;
  }
  if (kind === 'coin') { coin(g, S, P, loc); g.restore(); return; }
  if (kind === 'portal') { portal(g, S, P, loc); g.restore(); return; }
  const fn = ATLAS_SKINS[kind] && ATLAS_SKINS[kind][loc];
  if (fn) fn(g, S, P, loc);
  g.restore();
}

// ---------- ПЛАН 8 / этап 0: публичный API атласа ----------
// Флаг включения пачки скинов; одна константа откатывает весь этап.
const ATLAS_ON = (function () {
  try { return localStorage.getItem('gd_atlas_skins') !== 'off'; } catch (e) { return true; }
})();
const ATLAS_CELL = 96;                       // 32 px × dpr 3
const _ATLAS_CACHE = new Map();              // 'loc|kind' -> canvas

// Имя палитры атласа из имени локации игры. Возвращает null, если скина нет.
function atlasLoc(name) {
  if (!name) return null;
  const n = String(name).toUpperCase();
  if (n === 'ПУСТЫЕЯ' || n === 'ПУСТЫНЯ' || n === 'DESERT' || n === 'PUSTYEA') return 'desert';
  if (n === 'ЛЕС' || n === 'FOREST' || n === 'LES') return 'forest';
  if (n === 'ЗАВОД' || n === 'MILITARY BASE' || n === 'FACTORY' || n === 'MILITARY') return 'factory';
  if (n === 'ШКОЛА' || n === 'SCHOOL') return 'school';
  return null;
}

// Одна клетка на спрайт, собрана один раз и переиспользуется через drawImage.
function atlasCell(loc, kind, variant) {
  const key = loc + '|' + kind + (variant ? '|' + variant : '');
  let c = _ATLAS_CACHE.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = ATLAS_CELL;
  drawCell(c.getContext('2d'), kind, loc, ATLAS_CELL, variant);
  _ATLAS_CACHE.set(key, c);
  return c;
}

// Единая точка входа: рисует объект из атласа. Вернуть false → звать legacy.
// этап 0: SPIKE; этап 1: BLOCK/SLOPE; этап 2: SAW/GEAR/PAD/остриё;
// этап 3: ORB (6 цветов), COIN; этап 4: PORTAL.
// ПЛАН 8 / этап 5: герои 8 режимов × 4 локации. Кэш по 'loc|mode',
// в кадре — один drawImage. При провале — false → вызывающий рисует legacy.
const HERO_ON = (function () {
  try { return localStorage.getItem('gd_hero_skins') !== 'off'; } catch (e) { return true; }
})();
const _HERO_CACHE = new Map();
function heroCell(loc, mode) {
  const key = loc + '|' + mode;
  let c = _HERO_CACHE.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = ATLAS_CELL;
  const g = c.getContext('2d');
  if (typeof drawHero !== 'function' || !drawHero(g, loc, mode, ATLAS_CELL)) return null;
  _HERO_CACHE.set(key, c);
  return c;
}
function drawHeroSkin(ctx, mode, locName, x, y, size) {
  if (!HERO_ON || !mode) return false;
  const loc = atlasLoc(locName);
  if (!loc) return false;
  const c = heroCell(loc, mode);
  if (!c) return false;
  ctx.drawImage(c, x, y, size, size);
  return true;
}

function drawObjectSkin(ctx, obj, x, y, w, h, locName) {
  if (!ATLAS_ON || !obj) return false;
  const t = obj.type;
  const kind = (t === 'spike' || t === 'spike_small' || t === 'arrow_block') ? 'spike'
    : (t === 'block' || t === 'platform' || t === 'platform_half' || t === 'platform_oneway') ? 'block'
    : (t === 'slope') ? 'slope'
    : (t === 'saw' || t === 'gear' || t === 'chain_saw') ? 'saw'
    : (t === 'pad') ? 'pad'
    : (t === 'orb') ? 'orb'
    : (t === 'coin') ? 'coin'
    : (t === 'portal') ? 'portal' : null;
  if (!kind) return false;
  const locKey = atlasLoc(locName);
  if (!locKey) return false;
  const variant = (kind === 'orb' || kind === 'pad') ? obj.color : undefined;
  // Склон: отдельной клетки в пилоте нет — рисуем палитрой локации кодом.
  if (kind === 'slope') {
    const P = PAL[locKey];
    if (!P) return false;
    ctx.save();
    ctx.fillStyle = P.a2 || '#3b82f6';
    ctx.strokeStyle = P.a || '#60a5fa';
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.05);
    ctx.beginPath();
    if (obj.dir === 'up') { ctx.moveTo(x, y + h); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); }
    else { ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    return true;
  }
  // orb/coin/portal рисуются через drawCell, а не через реестр ATLAS_SKINS.
  if (kind !== 'orb' && kind !== 'coin' && kind !== 'portal' &&
      (!ATLAS_SKINS[kind] || !ATLAS_SKINS[kind][locKey])) return false;
  const cell = atlasCell(locKey, kind, variant);
  if (!cell) return false;
  try { ctx.drawImage(cell, x, y, w, h); return true; } catch (e) { return false; }
}
