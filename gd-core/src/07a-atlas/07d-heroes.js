// ГЕРОИ — 8 режимов × 4 локации = 32 скина.
// Установка: «ближе к реальным предметам». Никаких мультяшных глаз на кубе:
// узнаваемый предмет (жук, пень, стальной блок, пенал; орёл, сова, дрон,
// бумажный самолётик), материал через градиенты и блик, обводка — акцент
// локации. Клетка рисуется один раз, в кадре — drawImage.

const HPAL = {
  desert:  { a:'#f59e0b', a2:'#06b6d4', mat:'#c98a3c', matDark:'#6b3f14', hot:'#ff6b35', ink:'#2a1607' },
  forest:  { a:'#22c55e', a2:'#84cc16', mat:'#7a5230', matDark:'#33230f', hot:'#ff6b35', ink:'#12190e' },
  factory: { a:'#94a3b8', a2:'#f97316', mat:'#8ea2b8', matDark:'#2b3648', hot:'#ff6b35', ink:'#0b1220' },
  school:  { a:'#f472b6', a2:'#fbbf24', mat:'#e8d9b8', matDark:'#8a7350', hot:'#ff6b35', ink:'#33220f' },
};

// ---------------------------------------------------------------- утилиты
function HG(g, x0, y0, x1, y1, c0, c1) {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  q.addColorStop(0, c0); q.addColorStop(1, c1); return q;
}
function HR(g, cx, cy, r0, r1, c0, c1) {
  const q = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
  q.addColorStop(0, c0); q.addColorStop(1, c1); return q;
}
function HP(g, pts) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}
function HE(g, cx, cy, rx, ry, rot) { g.beginPath(); g.ellipse(cx, cy, rx, ry, rot || 0, 0, 6.2832); }
function HD(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = c; g.fill(); }
function HRR(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
// блик: мягкое белое пятно (стекло, металл, лак)
function HShine(g, cx, cy, rx, ry, rot, al) {
  g.save(); g.globalAlpha = al === undefined ? .55 : al;
  g.translate(cx, cy); g.rotate(rot || 0);
  HE(g, 0, 0, rx, ry, 0);
  g.fillStyle = HR(g, 0, 0, 0, Math.max(rx, ry), '#ffffff', '#ffffff00');
  g.fill(); g.restore();
}
// контур с акцентом локации (двойная обводка, принцип из 4б)
function HEdge(g, S, P, w) {
  g.strokeStyle = P.a; g.lineWidth = S * (w || .030); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = S * .010; g.stroke();
}
// точка-«опасность»/акцент
function HDot(g, x, y, r, c) { HD(g, x, y, r, c); }

// ================================================================ КУБ
// 1. ПУСТЫЕЯ — скарабей: овальный панцирь, надкрылья, голова, лапы
function cubeDesert(g, S, P) {
  const cx = S / 2, cy = S * .52, bw = S * .30, bh = S * .34;
  // лапы
  g.strokeStyle = '#241405'; g.lineWidth = S * .030; g.lineCap = 'round';
  for (const sgn of [-1, 1]) for (let i = 0; i < 3; i++) {
    const y0 = cy - bh * .5 + i * bh * .45;
    g.beginPath(); g.moveTo(cx + sgn * bw * .55, y0);
    g.quadraticCurveTo(cx + sgn * bw * 1.15, y0 + S * .04, cx + sgn * bw * 1.30, y0 + S * .13);
    g.stroke();
  }
  // тело
  HE(g, cx, cy, bw, bh, 0);
  g.fillStyle = HR(g, cx - bw * .35, cy - bh * .45, S * .04, bw * 1.7, '#7fbf6a', '#1d3a1a');
  g.fill();
  HEdge(g, S, P, .028);
  // надкрылья: шов и две створки
  g.strokeStyle = 'rgba(10,20,8,.75)'; g.lineWidth = S * .016;
  g.beginPath(); g.moveTo(cx, cy - bh * .92); g.lineTo(cx, cy + bh * .88); g.stroke();
  HE(g, cx - bw * .42, cy, bw * .40, bh * .74, .12); g.fillStyle = 'rgba(120,170,90,.35)'; g.fill();
  HE(g, cx + bw * .42, cy, bw * .40, bh * .74, -.12); g.fillStyle = 'rgba(60,100,50,.30)'; g.fill();
  // голова с рогами
  g.fillStyle = HG(g, cx - bw, cy - bh, cx + bw, cy, '#2f4a22', '#16240f');
  HE(g, cx, cy - bh * .95, bw * .55, bh * .30, 0); g.fill();
  g.strokeStyle = '#241405'; g.lineWidth = S * .022;
  for (const sgn of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + sgn * bw * .30, cy - bh * 1.08);
    g.quadraticCurveTo(cx + sgn * bw * .60, cy - bh * 1.35, cx + sgn * bw * .44, cy - bh * 1.50);
    g.stroke();
  }
  HShine(g, cx - bw * .45, cy - bh * .45, bw * .30, bh * .22, -.6, .50);
  HDot(g, cx - bw * .30, cy - bh * 1.02, S * .014, '#fde68a');
  HDot(g, cx + bw * .30, cy - bh * 1.02, S * .014, '#fde68a');
}

// 2. ЛЕС — пень: цилиндр с годовыми кольцами, кора, мох, грибы
function cubeForest(g, S, P) {
  const cx = S / 2, top = S * .22, bot = S * .86, halfW = S * .30;
  // боковина (кора)
  g.beginPath();
  g.moveTo(cx - halfW, top); g.lineTo(cx - halfW * .92, bot);
  g.quadraticCurveTo(cx, bot + S * .07, cx + halfW * .92, bot);
  g.lineTo(cx + halfW, top);
  g.closePath();
  g.fillStyle = HG(g, cx - halfW, 0, cx + halfW, 0, '#8a5c34', '#3a2410'); g.fill();
  HEdge(g, S, P, .026);
  // борозды коры
  g.strokeStyle = 'rgba(30,16,6,.55)'; g.lineWidth = S * .012;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.moveTo(cx + i * halfW * .34, top + S * .04);
    g.quadraticCurveTo(cx + i * halfW * .40, S * .55, cx + i * halfW * .30, bot);
    g.stroke();
  }
  // спил: эллипс с кольцами
  HE(g, cx, top, halfW, S * .085, 0);
  g.fillStyle = HG(g, cx - halfW, top - S * .08, cx + halfW, top + S * .08, '#e8cfa4', '#b08a56'); g.fill();
  g.strokeStyle = '#7a5230'; g.lineWidth = S * .014; g.stroke();
  g.strokeStyle = 'rgba(120,80,40,.55)'; g.lineWidth = S * .010;
  for (let i = 1; i <= 3; i++) { HE(g, cx, top, halfW * (1 - i * .22), S * .085 * (1 - i * .22), 0); g.stroke(); }
  // мох
  g.fillStyle = P.a;
  g.beginPath(); g.moveTo(cx - halfW, top + S * .02);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    g.lineTo(cx - halfW + t * halfW * 2, top + S * .02 + Math.sin(t * 7) * S * .022);
  }
  g.lineTo(cx + halfW, top - S * .01); g.lineTo(cx - halfW, top - S * .01); g.closePath(); g.fill();
  // грибы у основания
  for (const [dx, r] of [[-.52, .075], [-.26, .048]]) {
    const mx = cx + halfW * dx, my = bot - S * .10;
    g.fillStyle = '#e8dcc0'; g.fillRect(mx - S * .012, my, S * .024, S * .06);
    HE(g, mx, my, r * S, r * S * .62, 0); g.fillStyle = '#d94b3f'; g.fill();
    g.strokeStyle = '#6d1d16'; g.lineWidth = S * .010; g.stroke();
    HDot(g, mx - r * S * .35, my - r * S * .12, S * .010, '#f8e7c8');
  }
}

// 3. ЗАВОД — стальной куб: фаска, болты, сварной шов, искра
function cubeFactory(g, S, P) {
  const m = S * .17, s = S - m * 2;
  // корпус с фаской
  HRR(g, m, m, s, s, S * .035);
  g.fillStyle = HG(g, m, m, m + s, m + s, '#c3d0dd', '#4a5768'); g.fill();
  HEdge(g, S, P, .026);
  // верхняя плоскость светлее (псевдо-3D)
  HP(g, [[m, m], [m + s, m], [m + s - S * .09, m + S * .09], [m + S * .09, m + S * .09]]);
  g.fillStyle = 'rgba(255,255,255,.20)'; g.fill();
  // сварной шов
  g.strokeStyle = '#2a3444'; g.lineWidth = S * .012;
  g.beginPath(); g.moveTo(m + S * .08, m + s * .62); g.lineTo(m + s - S * .08, m + s * .62); g.stroke();
  g.strokeStyle = '#ff9a4d'; g.lineWidth = S * .018;
  g.beginPath(); g.moveTo(m + S * .10, m + s * .62); g.lineTo(m + s * .62, m + s * .62); g.stroke();
  // болты по углам
  for (const [dx, dy] of [[.16, .16], [.84, .16], [.16, .84], [.84, .84]]) {
    HD(g, m + s * dx, m + s * dy, S * .035, '#dbe4ee');
    HD(g, m + s * dx, m + s * dy, S * .020, '#5b6979');
    g.strokeStyle = '#2b3648'; g.lineWidth = S * .008;
    g.beginPath(); g.moveTo(m + s * dx - S * .020, m + s * dy); g.lineTo(m + s * dx + S * .020, m + s * dy); g.stroke();
  }
  // заклёпочный ряд и искра
  for (let i = 0; i < 3; i++) HD(g, m + s * (.28 + i * .22), m + s * .80, S * .012, '#8fa2b6');
  HShine(g, m + s * .30, m + s * .22, s * .22, s * .10, -.5, .40);
  HDot(g, m + s * .66, m + s * .34, S * .016, P.a2);
}

// 4. ШКОЛА — пенал: ткань, молния с бегунком, шов, бирка
function cubeSchool(g, S, P) {
  const m = S * .15, w = S * .70, h = S * .58, y = S * .24;
  HRR(g, m, y, w, h, S * .10);
  g.fillStyle = HG(g, m, y, m, y + h, '#f2e3c0', '#c9ae80'); g.fill();
  HEdge(g, S, P, .026);
  // молния по верху
  g.strokeStyle = '#8a8f98'; g.lineWidth = S * .020;
  g.beginPath(); g.moveTo(m + S * .06, y + S * .10); g.lineTo(m + w - S * .06, y + S * .10); g.stroke();
  g.strokeStyle = '#5c626b'; g.lineWidth = S * .012;
  for (let i = 0; i < 12; i++) {
    const x = m + S * .07 + i * (w - S * .14) / 11;
    g.beginPath(); g.moveTo(x, y + S * .10 - S * .012); g.lineTo(x, y + S * .10 + S * .012); g.stroke();
  }
  // бегунок
  HRR(g, m + w * .58, y + S * .045, S * .07, S * .075, S * .018);
  g.fillStyle = HG(g, 0, y, 0, y + S * .12, '#e2e8f0', '#7b8794'); g.fill();
  g.strokeStyle = '#3f4a5a'; g.lineWidth = S * .010; g.stroke();
  // тканевая фактура
  g.strokeStyle = 'rgba(120,95,55,.22)'; g.lineWidth = S * .008;
  for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(m + S * .05, y + h * i / 5); g.lineTo(m + w - S * .05, y + h * i / 5); g.stroke(); }
  // бирка с пятёркой
  HRR(g, m + w * .12, y + h * .36, S * .26, S * .26, S * .04);
  g.fillStyle = HG(g, 0, 0, 0, 1, '#fffaf0', '#f0e2c4'); g.fill();
  g.strokeStyle = P.a; g.lineWidth = S * .014; g.stroke();
  g.fillStyle = '#9a7a4a'; g.font = 'bold ' + (S * .17) + 'px system-ui';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('5', m + w * .25, y + h * .50);
  HShine(g, m + w * .30, y + S * .18, w * .22, S * .05, -.2, .40);
}

// ================================================================ РАКЕТА
// 5. ПУСТЫЕЯ — орёл: широкие крылья с маховыми перьями
function shipDesert(g, S, P) {           // орёл: размах, маховые перья, белая голова
  const cx = S * .50, cy = S * .50, span = S * .46;
  for (const sgn of [-1, 1]) {
    // крыло: верхняя кромка дугой, нижняя — «перья» ступеньками
    g.beginPath();
    g.moveTo(cx, cy - S * .07);
    g.quadraticCurveTo(cx + sgn * S * .26, cy - S * .24, cx + sgn * span, cy - S * .09);
    for (let i = 0; i < 5; i++) {
      const t0 = 1 - i / 5, t1 = 1 - (i + .6) / 5;
      const xa = cx + sgn * span * t0, ya = cy - S * .09 + i * S * .012;
      const xb = cx + sgn * (span * t1 - S * .02), yb = cy + S * .02 + i * S * .026;
      g.lineTo(xa, ya); g.lineTo(xb, yb);
    }
    g.quadraticCurveTo(cx + sgn * S * .16, cy + S * .10, cx, cy + S * .09);
    g.closePath();
    g.fillStyle = HG(g, cx, cy - S * .2, cx + sgn * span, cy + S * .1, '#6b4a24', '#241505'); g.fill();
    g.strokeStyle = '#140c04'; g.lineWidth = S * .012; g.stroke();
    // маховые перья: тёмные штрихи к концам
    g.strokeStyle = 'rgba(235,215,175,.42)'; g.lineWidth = S * .009;
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      g.beginPath();
      g.moveTo(cx + sgn * S * .06, cy - S * .04 + t * S * .07);
      g.lineTo(cx + sgn * S * (.20 + t * .24), cy - S * .12 + t * S * .16);
      g.stroke();
    }
    // светлая кромка на сгибе
    g.strokeStyle = 'rgba(255,240,210,.35)'; g.lineWidth = S * .014;
    g.beginPath(); g.moveTo(cx + sgn * S * .04, cy - S * .06);
    g.quadraticCurveTo(cx + sgn * S * .22, cy - S * .20, cx + sgn * span * .92, cy - S * .10); g.stroke();
  }
  // тело
  HE(g, cx, cy + S * .04, S * .085, S * .13, 0);
  g.fillStyle = HG(g, cx - S * .09, 0, cx + S * .09, 0, '#8a6335', '#2e1c0a'); g.fill();
  g.strokeStyle = '#140c04'; g.lineWidth = S * .012; g.stroke();
  // хвост
  g.fillStyle = HG(g, 0, cy + S * .1, 0, cy + S * .26, '#5c3d1c', '#241505');
  HP(g, [[cx - S * .06, cy + S * .14], [cx + S * .06, cy + S * .14], [cx + S * .02, cy + S * .27], [cx - S * .02, cy + S * .27]]); g.fill();
  // белая голова
  HD(g, cx, cy - S * .14, S * .062, '#f2ead8');
  g.strokeStyle = '#8a7a60'; g.lineWidth = S * .008; g.stroke();
  // клюв
  g.fillStyle = '#f2b234';
  HP(g, [[cx + S * .03, cy - S * .155], [cx + S * .15, cy - S * .125], [cx + S * .03, cy - S * .095]]); g.fill();
  g.strokeStyle = '#8a5c12'; g.lineWidth = S * .008; g.stroke();
  HDot(g, cx + S * .022, cy - S * .158, S * .012, '#1a1207');
  HDot(g, cx, cy + S * .055, S * .020, P.a2);
}

// 6. ЛЕС — сова: круглое тело, ушки, огромные глаза, сложенные крылья
function shipForest(g, S, P) {
  const cx = S * .48, cy = S * .52, r = S * .20;
  // тело
  HE(g, cx, cy + S * .03, r * .92, r * 1.12, 0);
  g.fillStyle = HR(g, cx - r * .3, cy - r * .4, S * .02, r * 1.6, '#a97c48', '#3d2810'); g.fill();
  HEdge(g, S, P, .022);
  // ушки
  for (const sgn of [-1, 1]) {
    HP(g, [[cx + sgn * r * .30, cy - r * .92], [cx + sgn * r * .70, cy - r * 1.45], [cx + sgn * r * .80, cy - r * .78]]);
    g.fillStyle = '#6b4a22'; g.fill();
    g.strokeStyle = '#2a1a08'; g.lineWidth = S * .010; g.stroke();
  }
  // лицевой диск
  HE(g, cx, cy - r * .22, r * .62, r * .58, 0);
  g.fillStyle = HG(g, 0, cy - r, 0, cy, '#e6d3ae', '#b9975f'); g.fill();
  // глаза
  for (const sgn of [-1, 1]) {
    HD(g, cx + sgn * r * .26, cy - r * .24, r * .26, '#f6e7bd');
    g.strokeStyle = '#2a1a08'; g.lineWidth = S * .008; g.stroke();
    HD(g, cx + sgn * r * .26, cy - r * .24, r * .13, '#1a1207');
    HDot(g, cx + sgn * r * .26 - r * .05, cy - r * .30, r * .05, 'rgba(255,255,255,.85)');
  }
  // клюв
  HP(g, [[cx - r * .08, cy - r * .02], [cx + r * .08, cy - r * .02], [cx, cy + r * .22]]);
  g.fillStyle = '#c98a1e'; g.fill();
  // сложенные крылья
  g.strokeStyle = 'rgba(40,24,8,.6)'; g.lineWidth = S * .010;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(cx - r * .82 + i * r * .06, cy - r * .1 + i * r * .18);
    g.quadraticCurveTo(cx, cy + r * .3 + i * r * .12, cx + r * .82 - i * r * .06, cy - r * .1 + i * r * .18);
    g.stroke();
  }
  HDot(g, cx, cy + r * 1.30, r * .10, P.a2);
}

// 7. ЗАВОД — дрон-истребитель: треугольное крыло, фонарь, сопла с огнём
function shipFactory(g, S, P) {
  const cx = S * .50, cy = S * .52;
  // корпус
  HP(g, [[cx + S * .34, cy], [cx - S * .04, cy - S * .11], [cx - S * .30, cy - S * .05],
         [cx - S * .30, cy + S * .05], [cx - S * .04, cy + S * .11]]);
  g.fillStyle = HG(g, cx - S * .3, cy - S * .1, cx + S * .34, cy + S * .1, '#9fb2c6', '#39465a'); g.fill();
  HEdge(g, S, P, .022);
  // крыло сверху
  HP(g, [[cx + S * .06, cy - S * .02], [cx - S * .16, cy - S * .30], [cx - S * .26, cy - S * .28], [cx - S * .16, cy - S * .02]]);
  g.fillStyle = HG(g, 0, cy - S * .3, 0, cy, '#c9d6e4', '#6b7c90'); g.fill();
  g.strokeStyle = '#141c28'; g.lineWidth = S * .010; g.stroke();
  // крыло снизу
  HP(g, [[cx + S * .06, cy + S * .02], [cx - S * .16, cy + S * .30], [cx - S * .26, cy + S * .28], [cx - S * .16, cy + S * .02]]);
  g.fillStyle = HG(g, 0, cy, 0, cy + S * .3, '#8b9cb0', '#3d4a5c'); g.fill();
  g.strokeStyle = '#141c28'; g.lineWidth = S * .010; g.stroke();
  // фонарь
  HE(g, cx + S * .10, cy - S * .035, S * .075, S * .045, -.1);
  g.fillStyle = HR(g, cx + S * .09, cy - S * .05, 0, S * .08, '#dff6ff', '#2b6f8f'); g.fill();
  g.strokeStyle = '#0b1220'; g.lineWidth = S * .008; g.stroke();
  // сопла и пламя
  for (const dy of [-S * .035, S * .035]) {
    HRR(g, cx - S * .36, cy + dy - S * .022, S * .07, S * .044, S * .012);
    g.fillStyle = '#2a3444'; g.fill();
    g.fillStyle = HG(g, cx - S * .36, 0, cx - S * .50, 0, '#ffd166', '#ff5a1f66');
    HP(g, [[cx - S * .36, cy + dy - S * .018], [cx - S * .36, cy + dy + S * .018], [cx - S * .50, cy + dy]]); g.fill();
  }
  HDot(g, cx + S * .30, cy, S * .014, P.a2);
  HShine(g, cx + S * .02, cy - S * .07, S * .10, S * .018, 0, .45);
}

// 8. ШКОЛА — бумажный самолётик: сгибы, тень, штамп, линии движения
function shipSchool(g, S, P) {
  const cx = S * .50, cy = S * .52;
  // линии движения
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = S * .012;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(cx - S * .22 - i * S * .035, cy - S * .10 + i * S * .10);
    g.lineTo(cx - S * .40 - i * S * .035, cy - S * .10 + i * S * .10);
    g.stroke();
  }
  // верхняя плоскость
  HP(g, [[cx + S * .34, cy - S * .06], [cx - S * .30, cy - S * .20], [cx - S * .16, cy + S * .02], [cx + S * .30, cy + S * .04]]);
  g.fillStyle = HG(g, cx - S * .3, cy - S * .2, cx + S * .34, cy + S * .04, '#ffffff', '#c9ccd2'); g.fill();
  g.strokeStyle = '#7b8089'; g.lineWidth = S * .012; g.stroke();
  // нижняя плоскость (тень)
  HP(g, [[cx + S * .30, cy + S * .04], [cx - S * .16, cy + S * .02], [cx + S * .02, cy + S * .22]]);
  g.fillStyle = HG(g, 0, cy, 0, cy + S * .22, '#e2e5ea', '#9aa0a8'); g.fill();
  g.strokeStyle = '#7b8089'; g.lineWidth = S * .012; g.stroke();
  // сгиб по центру
  g.strokeStyle = 'rgba(120,125,135,.65)'; g.lineWidth = S * .010;
  g.beginPath(); g.moveTo(cx + S * .34, cy - S * .06); g.lineTo(cx + S * .02, cy + S * .22); g.stroke();
  // штамп
  g.save(); g.translate(cx - S * .02, cy - S * .07); g.rotate(-.18);
  g.strokeStyle = 'rgba(96,165,250,.75)'; g.lineWidth = S * .012;
  HRR(g, -S * .07, -S * .035, S * .14, S * .07, S * .012); g.stroke();
  g.strokeStyle = 'rgba(96,165,250,.55)'; g.lineWidth = S * .008;
  g.beginPath(); g.moveTo(-S * .04, 0); g.lineTo(S * .04, 0); g.stroke();
  g.restore();
  HDot(g, cx + S * .34, cy - S * .06, S * .014, P.a);
}

// ================================================================ ШАР
// 9. ПУСТЫЕЯ — скарабей-солнце: диск с лапами и лучами
function ballDesert(g, S, P) {
  const cx = S / 2, cy = S * .54, r = S * .24;
  // лучи
  g.strokeStyle = '#fbbf24'; g.lineWidth = S * .020; g.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.2832 + .13;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 1.16, cy + Math.sin(a) * r * 1.16);
    g.lineTo(cx + Math.cos(a) * r * 1.40, cy + Math.sin(a) * r * 1.40);
    g.stroke();
  }
  // лапы жука
  g.strokeStyle = '#241405'; g.lineWidth = S * .020;
  for (const sgn of [-1, 1]) for (let i = 0; i < 2; i++) {
    g.beginPath();
    g.moveTo(cx + sgn * r * .8, cy - r * .3 + i * r * .6);
    g.lineTo(cx + sgn * r * 1.30, cy - r * .45 + i * r * .8);
    g.stroke();
  }
  // диск
  HD(g, cx, cy, r, '#f59e0b');
  g.fillStyle = HR(g, cx - r * .35, cy - r * .4, S * .03, r * 1.6, '#ffe9a8', '#c2410c'); g.fill();
  HEdge(g, S, P, .022);
  // голова жука и шов надкрылий
  g.strokeStyle = 'rgba(60,30,6,.7)'; g.lineWidth = S * .014;
  g.beginPath(); g.moveTo(cx, cy - r * .82); g.lineTo(cx, cy + r * .82); g.stroke();
  g.fillStyle = '#3b2408'; HE(g, cx, cy - r * .88, r * .40, r * .22, 0); g.fill();
  HShine(g, cx - r * .40, cy - r * .42, r * .30, r * .18, -.6, .6);
  HDot(g, cx - r * .20, cy - r * .90, S * .010, '#fde68a');
  HDot(g, cx + r * .20, cy - r * .90, S * .010, '#fde68a');
}

// 10. ЛЕС — ёжик: иглы от центра, мордочка, лапки
function ballForest(g, S, P) {
  const cx = S / 2, cy = S * .54, r = S * .23;
  // иглы
  g.fillStyle = HG(g, 0, cy - r * 1.4, 0, cy + r, '#8a6a3a', '#3b2a14');
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * 6.2832;
    const x1 = cx + Math.cos(a) * r * .95, y1 = cy + Math.sin(a) * r * .95;
    const x2 = cx + Math.cos(a) * r * 1.42, y2 = cy + Math.sin(a) * r * 1.42;
    const sp = S * .045;
    HP(g, [[x1 + Math.cos(a + 1.57) * sp * .5, y1 + Math.sin(a + 1.57) * sp * .5], [x2, y2],
           [x1 - Math.cos(a + 1.57) * sp * .5, y1 - Math.sin(a + 1.57) * sp * .5]]);
    g.fill();
  }
  // тело
  HD(g, cx, cy, r, '#6b4a24');
  g.fillStyle = HR(g, cx - r * .35, cy - r * .4, S * .02, r * 1.5, '#a97c48', '#3d2810'); g.fill();
  HEdge(g, S, P, .020);
  // мордочка
  HE(g, cx + r * .74, cy + r * .10, r * .34, r * .26, .1);
  g.fillStyle = HG(g, 0, cy, 0, cy + r * .4, '#e6cfa8', '#b39468'); g.fill();
  HDot(g, cx + r * 1.02, cy + r * .10, r * .09, '#241405');
  HD(g, cx + r * .62, cy - r * .02, r * .055, '#111');
  HDot(g, cx + r * .60, cy - r * .04, r * .020, 'rgba(255,255,255,.8)');
}

// 11. ЗАВОД — стальной шар: полированная сфера, заклёпки, искра
function ballFactory(g, S, P) {
  const cx = S / 2, cy = S * .54, r = S * .25;
  HD(g, cx, cy, r, '#5a6a7c');
  g.fillStyle = HR(g, cx - r * .38, cy - r * .42, S * .02, r * 1.7, '#eef3f8', '#2c3848'); g.fill();
  HEdge(g, S, P, .022);
  // горизонт отражения
  g.save(); HD(g, cx, cy, r - S * .006, '#0000'); g.clip();
  g.fillStyle = 'rgba(20,30,42,.45)';
  g.beginPath(); g.ellipse(cx, cy + r * .62, r * 1.1, r * .45, 0, 0, 6.2832); g.fill();
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.beginPath(); g.ellipse(cx, cy - r * .15, r * .9, r * .50, -.25, 0, 6.2832); g.fill();
  g.restore();
  // заклёпки по экватору
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.2832;
    HD(g, cx + Math.cos(a) * r * .80, cy + Math.sin(a) * r * .80, S * .013, '#cfd8e3');
    HD(g, cx + Math.cos(a) * r * .80, cy + Math.sin(a) * r * .80, S * .007, '#4a5a6c');
  }
  HShine(g, cx - r * .40, cy - r * .46, r * .30, r * .18, -.6, .85);
  // искра
  g.strokeStyle = P.a2; g.lineWidth = S * .014;
  g.beginPath(); g.moveTo(cx + r * .7, cy - r * .8); g.lineTo(cx + r * 1.05, cy - r * 1.02); g.stroke();
  HDot(g, cx + r * 1.08, cy - r * 1.04, S * .014, P.a2);
}

// 12. ШКОЛА — баскетбольный мяч: швы, камера, блеск
function ballSchool(g, S, P) {
  const cx = S / 2, cy = S * .54, r = S * .25;
  HD(g, cx, cy, r, '#c2410c');
  g.fillStyle = HR(g, cx - r * .35, cy - r * .42, S * .02, r * 1.6, '#fb923c', '#7c2d12'); g.fill();
  HEdge(g, S, P, .020);
  // швы
  g.strokeStyle = '#1c0f05'; g.lineWidth = S * .016;
  g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke();
  g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
  g.beginPath(); g.ellipse(cx - r * .78, cy, r * .34, r * .96, 0, 0, 6.2832); g.stroke();
  g.beginPath(); g.ellipse(cx + r * .78, cy, r * .34, r * .96, 0, 0, 6.2832); g.stroke();
  // фактура
  g.save(); HD(g, cx, cy, r - S * .004, '#0000'); g.clip();
  g.fillStyle = 'rgba(60,20,0,.10)';
  for (let i = 0; i < 40; i++) {
    const a = (i * 2.399), rr = r * Math.sqrt((i + .5) / 40);
    HD(g, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, S * .006, 'rgba(60,20,0,.10)');
  }
  g.restore();
  HShine(g, cx - r * .38, cy - r * .44, r * .28, r * .16, -.6, .70);
}

// ================================================================ НЛО
// 13. ПУСТЫЕЯ — ковёр-самолёт: полотнище с узором и бахромой
function ufoDesert(g, S, P) {           // ковёр-самолёт: полотнище, кайма, короткая бахрома
  const cx = S / 2, cy = S * .54, w = S * .38, h = S * .09;
  // бахрома — короткая и частая
  g.strokeStyle = '#f0d9a8'; g.lineWidth = S * .010;
  for (let i = -8; i <= 8; i++) {
    const x = cx + i * w / 8.4;
    g.beginPath(); g.moveTo(x, cy + h * .95); g.lineTo(x, cy + h * 1.35); g.stroke();
  }
  // полотнище
  const cloth = () => {
    g.beginPath();
    g.moveTo(cx - w, cy - h * .15);
    g.quadraticCurveTo(cx - w * .5, cy - h * .85, cx, cy - h * .25);
    g.quadraticCurveTo(cx + w * .5, cy + h * .35, cx + w, cy - h * .35);
    g.lineTo(cx + w, cy + h * .55);
    g.quadraticCurveTo(cx + w * .5, cy + h * 1.20, cx, cy + h * .60);
    g.quadraticCurveTo(cx - w * .5, cy - h * .05, cx - w, cy + h * .75);
    g.closePath();
  };
  cloth();
  g.fillStyle = HG(g, 0, cy - h, 0, cy + h, '#b93b2e', '#5c1a12'); g.fill();
  HEdge(g, S, P, .018);
  // рисунок: кайма и ромбы
  g.save(); cloth(); g.clip();
  g.strokeStyle = 'rgba(248,222,160,.9)'; g.lineWidth = S * .009;
  g.beginPath(); g.moveTo(cx - w, cy + h * .30); g.lineTo(cx + w, cy + h * .05); g.stroke();
  g.beginPath(); g.moveTo(cx - w, cy - h * .05); g.lineTo(cx + w, cy - h * .30); g.stroke();
  for (let i = -2; i <= 2; i++) {
    const x = cx + i * w * .34, y = cy + h * .12 + Math.sin(i) * h * .10;
    g.beginPath();
    g.moveTo(x, y - h * .40); g.lineTo(x + h * .34, y); g.lineTo(x, y + h * .40); g.lineTo(x - h * .34, y);
    g.closePath(); g.stroke();
    g.fillStyle = 'rgba(6,182,212,.55)'; g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,.10)';
  HP(g, [[cx - w, cy + h * .78], [cx + w, cy - h * .32], [cx + w, cy - h * .05], [cx - w, cy + h * .98]]); g.fill();
  g.restore();
  // стрелка вверх (принцип 3)
  g.fillStyle = 'rgba(255,255,255,.95)';
  HP(g, [[cx, cy - h * 1.45], [cx + S * .045, cy - h * 1.05], [cx - S * .045, cy - h * 1.05]]); g.fill();
}

// 14. ЛЕС — светлячок: сегментированное тело, свечение, крылья
function ufoForest(g, S, P) {           // светлячок: тонкое тело, широкие крылья, свечение
  const cx = S / 2, cy = S * .54;
  g.fillStyle = HR(g, cx + S * .10, cy + S * .06, 0, S * .26, 'rgba(200,255,130,.9)', 'rgba(200,255,130,0)');
  g.beginPath(); g.arc(cx + S * .10, cy + S * .06, S * .26, 0, 6.2832); g.fill();
  // крылья — крупные, полупрозрачные
  for (const sgn of [-1, 1]) {
    g.save();
    g.translate(cx - S * .05, cy - S * .04);
    g.rotate(sgn * .55);
    HE(g, 0, -S * .10, S * .065, S * .145, 0);
    g.fillStyle = 'rgba(225,240,255,.32)'; g.fill();
    g.strokeStyle = 'rgba(205,225,245,.75)'; g.lineWidth = S * .008; g.stroke();
    g.strokeStyle = 'rgba(205,225,245,.45)'; g.lineWidth = S * .005;
    g.beginPath(); g.moveTo(0, -S * .23); g.lineTo(0, S * .02); g.stroke();
    g.restore();
  }
  // тело: голова — грудь — брюшко
  HD(g, cx - S * .14, cy - S * .01, S * .038, '#3a4728');
  g.strokeStyle = '#1e2715'; g.lineWidth = S * .008; g.stroke();
  HE(g, cx - S * .075, cy, S * .052, S * .045, 0);
  g.fillStyle = '#46552f'; g.fill();
  g.strokeStyle = '#1e2715'; g.lineWidth = S * .008; g.stroke();
  HE(g, cx + S * .055, cy + S * .03, S * .095, S * .058, .12);
  g.fillStyle = HG(g, cx - S * .03, 0, cx + S * .15, 0, '#ecfccb', '#84cc16'); g.fill();
  g.strokeStyle = '#3f6212'; g.lineWidth = S * .009; g.stroke();
  // сегменты брюшка
  g.strokeStyle = 'rgba(63,98,18,.55)'; g.lineWidth = S * .007;
  for (let i = 1; i < 4; i++) {
    g.beginPath(); g.ellipse(cx + S * .015 + i * S * .030, cy + S * .03, S * .007, S * .048, 0, 0, 6.2832); g.stroke();
  }
  // усики
  g.strokeStyle = '#3a4728'; g.lineWidth = S * .009;
  for (const sgn of [-1, 1]) {
    g.beginPath(); g.moveTo(cx - S * .165, cy - S * .02);
    g.quadraticCurveTo(cx - S * .23, cy - S * .10, cx - S * .255, cy - S * .135); g.stroke();
  }
  HDot(g, cx - S * .155, cy - S * .025, S * .009, '#fde68a');
  HDot(g, cx + S * .11, cy + S * .03, S * .013, '#ffffff');
}

// 15. ЗАВОД — дрон-тарелка: диск, купол, антенны, мигалка
function ufoFactory(g, S, P) {
  const cx = S / 2, cy = S * .54, rx = S * .34, ry = S * .105;
  // антенны
  g.strokeStyle = '#8b9cb0'; g.lineWidth = S * .010;
  for (const sgn of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + sgn * rx * .45, cy - ry * .6);
    g.lineTo(cx + sgn * rx * .62, cy - ry * 2.6); g.stroke();
    HDot(g, cx + sgn * rx * .62, cy - ry * 2.6, S * .014, P.a2);
  }
  // купол
  g.beginPath(); g.ellipse(cx, cy - ry * .15, rx * .42, ry * 1.25, 0, Math.PI, 0);
  g.fillStyle = HG(g, 0, cy - ry * 1.5, 0, cy, '#e6eff8', '#7d8fa3'); g.fill();
  g.strokeStyle = '#2b3648'; g.lineWidth = S * .010; g.stroke();
  // корпус-диск
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 6.2832);
  g.fillStyle = HG(g, 0, cy - ry, 0, cy + ry, '#b9c7d6', '#46536a'); g.fill();
  HEdge(g, S, P, .018);
  // сегменты и огни
  g.strokeStyle = 'rgba(30,40,55,.55)'; g.lineWidth = S * .008;
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    g.beginPath(); g.ellipse(cx + (t - .5) * rx * 1.7, cy, rx * .10, ry * .92, 0, 0, 6.2832); g.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    if (!i) continue;
    HDot(g, cx + i * rx * .34, cy + ry * .30, S * .013, i % 2 ? P.a2 : '#fde68a');
  }
  HDot(g, cx, cy + ry * .55, S * .017, '#ef4444');
  HShine(g, cx - rx * .35, cy - ry * .55, rx * .22, ry * .30, -.4, .55);
}

// 16. ШКОЛА — фрисби: диск с ободом, полосы, вращение
function ufoSchool(g, S, P) {
  const cx = S / 2, cy = S * .54, rx = S * .30, ry = S * .125;
  // нижний обод
  HE(g, cx, cy + ry * .55, rx * .96, ry * .55, 0);
  g.fillStyle = HG(g, 0, cy, 0, cy + ry, '#0e7490', '#134e4a'); g.fill();
  // диск
  HE(g, cx, cy, rx, ry, 0);
  g.fillStyle = HG(g, 0, cy - ry, 0, cy + ry, '#67e8f9', '#0e7490'); g.fill();
  HEdge(g, S, P, .018);
  // внутреннее кольцо
  HE(g, cx, cy - ry * .05, rx * .62, ry * .60, 0);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = S * .008; g.stroke();
  // полосы вращения
  g.strokeStyle = 'rgba(240,253,255,.75)'; g.lineWidth = S * .010;
  for (let i = 0; i < 4; i++) {
    const a0 = i / 4 * 6.2832;
    g.beginPath();
    g.ellipse(cx, cy, rx * (.35 + i * .13), ry * (.35 + i * .13), 0, a0, a0 + 1.1);
    g.stroke();
  }
  HShine(g, cx - rx * .35, cy - ry * .45, rx * .26, ry * .28, -.3, .75);
  HDot(g, cx, cy, S * .015, '#fef3c7');
}

// ================================================================ ВОЛНА
// 17. ПУСТЫЕЯ — песчаный вихрь: спираль с пылью
function waveDesert(g, S, P) {           // песчаный вихрь: конус-смерч, широкий сверху
  const cx = S * .44, top = S * .26, bot = S * .82;
  // конус из витков, сужается книзу
  for (let k = 0; k < 4; k++) {
    const y0 = top + k * (bot - top) / 4;
    const w = S * (.20 - k * .035);
    g.strokeStyle = k % 2 ? '#fde68a' : '#d97706';
    g.lineWidth = S * (.024 - k * .003);
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(cx + k * S * .012, y0 + S * .05, w, w * .34, 0, Math.PI * .15, Math.PI * 1.85);
    g.stroke();
  }
  // тело вихря: два изогнутых потока
  g.strokeStyle = 'rgba(253,230,138,.65)'; g.lineWidth = S * .016;
  for (const sgn of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + sgn * S * .16, top + S * .04);
    g.quadraticCurveTo(cx + sgn * S * .04, (top + bot) / 2, cx + sgn * S * .05, bot - S * .02);
    g.stroke();
  }
  // пыль у земли
  for (let i = 0; i < 6; i++) {
    HDot(g, cx + (i - 2.5) * S * .075, bot + S * .03 + (i % 2) * S * .02,
         S * (.010 + (i % 3) * .004), 'rgba(253,230,138,.55)');
  }
  HDot(g, cx, top, S * .014, 'rgba(255,255,255,.6)');
}

// 18. ЛЕС — поток листвы: листья вдоль кривой
function waveForest(g, S, P) {           // поток листвы: крупные листья вдоль кривой
  const cx = S * .44, cy = S * .52;
  g.strokeStyle = 'rgba(101,163,13,.55)'; g.lineWidth = S * .020; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - S * .26, cy + S * .20);
  g.quadraticCurveTo(cx - S * .04, cy - S * .26, cx + S * .28, cy + S * .04);
  g.stroke();
  const leaf = (x, y, a, r, c1, c2) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(-r, 0);
    g.quadraticCurveTo(0, -r * .66, r, 0);
    g.quadraticCurveTo(0, r * .66, -r, 0);
    g.fillStyle = HG(g, -r, 0, r, 0, c1, c2); g.fill();
    g.strokeStyle = 'rgba(20,60,10,.55)'; g.lineWidth = S * .007; g.stroke();
    g.strokeStyle = 'rgba(20,60,10,.35)'; g.lineWidth = S * .005;
    g.beginPath(); g.moveTo(-r * .8, 0); g.lineTo(r * .8, 0); g.stroke();
    g.restore();
  };
  leaf(cx - S * .16, cy + S * .10, -.55, S * .080, '#bef264', '#4d7c0f');
  leaf(cx - S * .01, cy - S * .07, .30, S * .092, '#d9f99d', '#65a30d');
  leaf(cx + S * .14, cy + S * .01, -.15, S * .072, '#a3e635', '#3f6212');
  leaf(cx + S * .26, cy + S * .07, .50, S * .056, '#bef264', '#65a30d');
  leaf(cx - S * .26, cy + S * .19, -.30, S * .050, '#86efac', '#3f6212');
}

// 19. ЗАВОД — плазменный луч: яркая дуга, ядро, искры
function waveFactory(g, S, P) {
  const cx = S * .46, cy = S * .54;
  // ореол
  g.strokeStyle = 'rgba(249,115,22,.30)'; g.lineWidth = S * .085; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - S * .26, cy + S * .12);
  g.quadraticCurveTo(cx, cy - S * .18, cx + S * .26, cy + S * .02); g.stroke();
  // тело луча
  g.strokeStyle = '#fff7ed'; g.lineWidth = S * .030;
  g.beginPath(); g.moveTo(cx - S * .26, cy + S * .12);
  g.quadraticCurveTo(cx, cy - S * .18, cx + S * .26, cy + S * .02); g.stroke();
  g.strokeStyle = '#fdba74'; g.lineWidth = S * .014;
  g.beginPath(); g.moveTo(cx - S * .26, cy + S * .12);
  g.quadraticCurveTo(cx, cy - S * .18, cx + S * .26, cy + S * .02); g.stroke();
  // ядро
  HD(g, cx - S * .02, cy - S * .05, S * .045, '#fff7ed');
  HD(g, cx - S * .02, cy - S * .05, S * .022, '#fb923c');
  // искры
  for (let i = 0; i < 6; i++) {
    const a = i * 1.7;
    HDot(g, cx - S * .02 + Math.cos(a) * S * .12, cy - S * .05 + Math.sin(a) * S * .10, S * .008, 'rgba(253,186,116,.9)');
  }
}

// 20. ШКОЛА — меловой след: пунктир с опилками
function waveSchool(g, S, P) {
  const cx = S * .46, cy = S * .54;
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const x = cx - S * .24 + t * S * .48;
    const y = cy + S * .12 - Math.sin(t * Math.PI) * S * .28;
    g.strokeStyle = 'rgba(255,255,255,' + (0.85 - t * 0.25) + ')';
    g.lineWidth = S * (.030 - t * .012);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + S * .035, y - S * .012); g.stroke();
    HDot(g, x + S * .012, y + S * .035, S * .007, 'rgba(255,255,255,.45)');
  }
  // огрызок мела
  g.save(); g.translate(cx + S * .22, cy - S * .10); g.rotate(-.35);
  HRR(g, -S * .05, -S * .028, S * .10, S * .056, S * .018);
  g.fillStyle = HG(g, 0, -S * .03, 0, S * .03, '#ffffff', '#d6d3d1'); g.fill();
  g.strokeStyle = 'rgba(120,113,108,.7)'; g.lineWidth = S * .008; g.stroke();
  g.restore();
  HDot(g, cx + S * .20, cy - S * .02, S * .010, P.a);
}

// ================================================================ РОБОТ
// 21. ПУСТЫЕЯ — сфинкс-автомат: львиное тело, человеческая голова, золото
function robotDesert(g, S, P) {          // сфинкс-автомат: лежащий лев с головой в немесе
  const bx = S * .50, by = S * .62;
  // постамент
  HRR(g, bx - S * .32, by + S * .13, S * .64, S * .07, S * .012);
  g.fillStyle = HG(g, 0, by + S * .13, 0, by + S * .20, '#b08a4a', '#5c3f0e'); g.fill();
  g.strokeStyle = '#3f2a08'; g.lineWidth = S * .008; g.stroke();
  // хвост — за крупом
  g.strokeStyle = '#8a5f1c'; g.lineWidth = S * .014; g.lineCap = 'round';
  g.beginPath(); g.moveTo(bx + S * .26, by + S * .02);
  g.quadraticCurveTo(bx + S * .34, by - S * .06, bx + S * .30, by + S * .10); g.stroke();
  // круп (сзади)
  HE(g, bx + S * .19, by + S * .02, S * .11, S * .10, 0);
  g.fillStyle = HG(g, 0, by - S * .08, 0, by + S * .12, '#d9ac5c', '#7a5216'); g.fill();
  g.strokeStyle = '#3f2a08'; g.lineWidth = S * .010; g.stroke();
  // туловище
  HRR(g, bx - S * .20, by - S * .07, S * .42, S * .21, S * .06);
  g.fillStyle = HG(g, 0, by - S * .07, 0, by + S * .14, '#e8bf6e', '#8a5f1c'); g.fill();
  g.strokeStyle = '#3f2a08'; g.lineWidth = S * .012; g.stroke();
  // передние лапы — вытянуты вперёд
  for (const dx of [-.19, -.10]) {
    HRR(g, bx + S * dx, by + S * .07, S * .08, S * .11, S * .024);
    g.fillStyle = HG(g, 0, by + S * .07, 0, by + S * .18, '#e0b45c', '#8a5f1c'); g.fill();
    g.strokeStyle = '#3f2a08'; g.lineWidth = S * .009; g.stroke();
    g.strokeStyle = 'rgba(90,60,20,.5)'; g.lineWidth = S * .006;
    g.beginPath(); g.moveTo(bx + S * (dx + .02), by + S * .145); g.lineTo(bx + S * (dx + .06), by + S * .145); g.stroke();
  }
  // НЕМЕС — позади лица
  g.fillStyle = HG(g, 0, by - S * .32, 0, by - S * .06, '#3b7dc4', '#0f3760');
  g.beginPath();
  g.moveTo(bx - S * .145, by - S * .30);
  g.lineTo(bx - S * .075, by - S * .33);
  g.lineTo(bx - S * .075, by - S * .05);
  g.lineTo(bx - S * .175, by - S * .07);
  g.closePath(); g.fill();
  g.strokeStyle = '#0b2740'; g.lineWidth = S * .008; g.stroke();
  g.fillStyle = '#f4c430';
  g.fillRect(bx - S * .170, by - S * .245, S * .098, S * .016);
  g.fillRect(bx - S * .170, by - S * .195, S * .098, S * .011);
  // ГОЛОВА поверх немеса
  HE(g, bx - S * .115, by - S * .19, S * .062, S * .070, 0);
  g.fillStyle = HG(g, 0, by - S * .26, 0, by - S * .12, '#f6dc9c', '#c99a3e'); g.fill();
  g.strokeStyle = '#3f2a08'; g.lineWidth = S * .009; g.stroke();
  // лицо: глаза, нос, рот
  g.fillStyle = '#241405';
  g.beginPath(); g.ellipse(bx - S * .135, by - S * .205, S * .017, S * .009, -.15, 0, 6.2832); g.fill();
  g.beginPath(); g.ellipse(bx - S * .085, by - S * .205, S * .017, S * .009, .15, 0, 6.2832); g.fill();
  g.fillStyle = '#b8892f';
  HP(g, [[bx - S * .115, by - S * .19], [bx - S * .100, by - S * .165], [bx - S * .128, by - S * .165]]); g.fill();
  g.strokeStyle = '#7a4f12'; g.lineWidth = S * .006;
  g.beginPath(); g.moveTo(bx - S * .138, by - S * .145); g.lineTo(bx - S * .092, by - S * .145); g.stroke();
  // «шов» на груди — это автомат
  g.strokeStyle = 'rgba(90,60,20,.5)'; g.lineWidth = S * .007;
  g.beginPath(); g.moveTo(bx + S * .02, by - S * .05); g.lineTo(bx + S * .02, by + S * .12); g.stroke();
  HDot(g, bx + S * .10, by + S * .00, S * .011, P.a2);
}

// 22. ЛЕС — деревянный голем: кора, ветки-руки, дупло-глаз
function robotForest(g, S, P) {
  const cx = S * .50, cy = S * .56, w = S * .19, h = S * .26;
  // ветки
  g.strokeStyle = '#4a3016'; g.lineWidth = S * .034; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - w * .9, cy - h * .2);
  g.lineTo(cx - w * 1.7, cy - h * .55); g.stroke();
  g.lineWidth = S * .022;
  g.beginPath(); g.moveTo(cx - w * 1.7, cy - h * .55); g.lineTo(cx - w * 2.0, cy - h * .90); g.stroke();
  g.beginPath(); g.moveTo(cx + w * .9, cy - h * .1);
  g.lineTo(cx + w * 1.6, cy - h * .5); g.stroke();
  // туловище
  HRR(g, cx - w, cy - h, w * 2, h * 2, S * .05);
  g.fillStyle = HG(g, cx - w, 0, cx + w, 0, '#8a5c34', '#3a2410'); g.fill();
  HEdge(g, S, P, .022);
  // волокна коры
  g.strokeStyle = 'rgba(30,16,6,.5)'; g.lineWidth = S * .010;
  for (let i = -2; i <= 2; i++) {
    g.beginPath(); g.moveTo(cx + i * w * .38, cy - h * .92);
    g.quadraticCurveTo(cx + i * w * .44, cy, cx + i * w * .36, cy + h * .92); g.stroke();
  }
  // мох на плечах
  g.fillStyle = P.a;
  g.beginPath(); g.moveTo(cx - w, cy - h);
  for (let i = 0; i <= 7; i++) g.lineTo(cx - w + i * w * 2 / 7, cy - h + Math.sin(i * 1.5) * S * .022);
  g.lineTo(cx + w, cy - h - S * .012); g.lineTo(cx - w, cy - h - S * .012); g.closePath(); g.fill();
  // дупло-глаз и рот-щель
  HE(g, cx - w * .38, cy - h * .18, w * .26, h * .20, 0);
  g.fillStyle = '#1a0f05'; g.fill();
  HDot(g, cx - w * .40, cy - h * .22, w * .10, '#fde68a');
  g.fillStyle = '#1a0f05'; g.fillRect(cx - w * .1, cy + h * .30, w * .9, h * .10);
  // грибок
  HE(g, cx + w * .62, cy + h * .74, S * .045, S * .030, 0); g.fillStyle = '#d94b3f'; g.fill();
  g.fillStyle = '#e8dcc0'; g.fillRect(cx + w * .58, cy + h * .74, S * .022, S * .05);
}

// 23. ЗАВОД — манипулятор: шарниры, стрела, захват
function robotFactory(g, S, P) {
  const bx = S * .30, by = S * .78;
  // основание
  HRR(g, bx - S * .10, by - S * .05, S * .20, S * .07, S * .014);
  g.fillStyle = HG(g, 0, by - S * .05, 0, by, '#93a3b6', '#3c4959'); g.fill();
  g.strokeStyle = '#1b2431'; g.lineWidth = S * .010; g.stroke();
  // стрела в два звена
  g.strokeStyle = '#c9d6e4'; g.lineWidth = S * .048; g.lineCap = 'round';
  g.beginPath(); g.moveTo(bx, by - S * .04); g.lineTo(S * .52, S * .44); g.stroke();
  g.strokeStyle = '#93a3b6'; g.lineWidth = S * .036;
  g.beginPath(); g.moveTo(S * .52, S * .44); g.lineTo(S * .72, S * .30); g.stroke();
  // шарниры
  for (const [x, y] of [[bx, by - S * .04], [S * .52, S * .44], [S * .72, S * .30]]) {
    HD(g, x, y, S * .034, '#5b6979');
    HD(g, x, y, S * .015, '#dbe4ee');
  }
  // захват
  g.strokeStyle = '#93a3b6'; g.lineWidth = S * .022;
  for (const sgn of [-1, 1]) {
    g.beginPath(); g.moveTo(S * .72, S * .30);
    g.quadraticCurveTo(S * .80 + sgn * S * .03, S * .24, S * .82 + sgn * S * .02, S * .16); g.stroke();
  }
  // груз
  HRR(g, S * .72, S * .14, S * .10, S * .08, S * .010);
  g.fillStyle = HG(g, 0, 0, 0, 1, '#f97316', '#9a3412'); g.fill();
  g.strokeStyle = '#4a1a06'; g.lineWidth = S * .008; g.stroke();
  // искра сварки
  HDot(g, S * .80, S * .13, S * .016, '#fde68a');
  HDot(g, S * .84, S * .10, S * .009, P.a2);
}

// 24. ШКОЛА — игрушечный робот: жесть, антенна, кнопки, ключ
function robotSchool(g, S, P) {
  const cx = S * .50, cy = S * .56, w = S * .15, h = S * .16;
  // антенна
  g.strokeStyle = '#8a8f98'; g.lineWidth = S * .010;
  g.beginPath(); g.moveTo(cx, cy - h * 1.55); g.lineTo(cx, cy - h * 2.05); g.stroke();
  HD(g, cx, cy - h * 2.12, S * .022, '#ef4444');
  // голова
  HRR(g, cx - w * .8, cy - h * 1.55, w * 1.6, h * .85, S * .030);
  g.fillStyle = HG(g, 0, cy - h * 1.5, 0, cy - h * .7, '#e2e8f0', '#8b98a6'); g.fill();
  HEdge(g, S, P, .016);
  // глаза-лампы
  for (const sgn of [-1, 1]) {
    HD(g, cx + sgn * w * .38, cy - h * 1.16, w * .24, '#111827');
    HD(g, cx + sgn * w * .38, cy - h * 1.16, w * .12, P.a2);
  }
  // рот-решётка
  g.strokeStyle = '#2b3648'; g.lineWidth = S * .008;
  for (let i = -1; i <= 1; i++) {
    g.beginPath(); g.moveTo(cx + i * w * .22, cy - h * .92); g.lineTo(cx + i * w * .22, cy - h * .78); g.stroke();
  }
  // туловище
  HRR(g, cx - w, cy - h * .62, w * 2, h * 1.55, S * .026);
  g.fillStyle = HG(g, 0, cy - h * .6, 0, cy + h, '#d7dee6', '#78838f'); g.fill();
  g.strokeStyle = '#3f4a5a'; g.lineWidth = S * .012; g.stroke();
  // кнопки и шкала
  for (let i = 0; i < 3; i++) HD(g, cx - w * .55 + i * w * .55, cy - h * .2, w * .15, ['#ef4444', '#fbbf24', '#22c55e'][i]);
  g.fillStyle = '#f8fafc'; g.fillRect(cx - w * .6, cy + h * .35, w * 1.2, h * .26);
  g.strokeStyle = '#3f4a5a'; g.lineWidth = S * .006; g.strokeRect(cx - w * .6, cy + h * .35, w * 1.2, h * .26);
  // заводной ключ
  g.strokeStyle = '#9aa3ad'; g.lineWidth = S * .014;
  g.beginPath(); g.moveTo(cx + w, cy - h * .1); g.lineTo(cx + w * 1.6, cy - h * .1); g.stroke();
  g.beginPath(); g.arc(cx + w * 1.75, cy - h * .1, S * .030, 0, 6.2832); g.stroke();
  // ножки
  g.fillStyle = '#5b6979';
  g.fillRect(cx - w * .62, cy + h * .95, w * .5, h * .28);
  g.fillRect(cx + w * .12, cy + h * .95, w * .5, h * .28);
  HShine(g, cx - w * .35, cy + h * .30, w * .35, h * .10, -.3, .45);
}

// ================================================================ ПАУК
// 25. ПУСТЫЕЯ — фаланга: малое тело, очень длинные лапы
function spiderDesert(g, S, P) {
  const cx = S * .48, cy = S * .50;
  g.strokeStyle = '#5a4a2a'; g.lineWidth = S * .022; g.lineCap = 'round';
  for (const sgn of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = (-.9 + i * .55) * sgn;
    g.beginPath(); g.moveTo(cx + sgn * S * .03, cy);
    g.quadraticCurveTo(cx + sgn * S * .18, cy + Math.sin(a) * S * .10,
                       cx + sgn * S * .34, cy + Math.sin(a) * S * .26 + S * .06);
    g.stroke();
  }
  // тело: головогрудь + брюшко
  HE(g, cx + S * .02, cy, S * .075, S * .055, 0);
  g.fillStyle = HG(g, 0, cy - S * .05, 0, cy + S * .05, '#c9a267', '#6b4a22'); g.fill();
  g.strokeStyle = '#2a1c08'; g.lineWidth = S * .010; g.stroke();
  HE(g, cx - S * .09, cy + S * .005, S * .065, S * .050, -.1);
  g.fillStyle = '#7a5a2c'; g.fill(); g.stroke();
  // хелицеры
  g.strokeStyle = '#2a1c08'; g.lineWidth = S * .012;
  for (const sgn of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + S * .07, cy + sgn * S * .015);
    g.lineTo(cx + S * .12, cy + sgn * S * .035); g.stroke();
  }
  HDot(g, cx + S * .04, cy - S * .012, S * .010, '#fde68a');
  HDot(g, cx + S * .04, cy + S * .012, S * .010, '#fde68a');
}

// 26. ЛЕС — тарантул: мохнатое брюшко, восемь лап, глаза
function spiderForest(g, S, P) {
  const cx = S * .48, cy = S * .52;
  // лапы (восемь, «коленом» вверх)
  g.strokeStyle = '#3a2610'; g.lineWidth = S * .020; g.lineCap = 'round';
  for (const sgn of [-1, 1]) for (let i = 0; i < 4; i++) {
    const spread = S * (.10 + i * .055);
    g.beginPath(); g.moveTo(cx + sgn * S * .04, cy - S * .01);
    g.quadraticCurveTo(cx + sgn * spread, cy - S * .16, cx + sgn * (spread + S * .07), cy + S * .10);
    g.stroke();
  }
  // брюшко
  HE(g, cx - S * .07, cy + S * .02, S * .115, S * .095, -.1);
  g.fillStyle = HR(g, cx - S * .12, cy - S * .04, S * .01, S * .14, '#7a5230', '#2a1a0a'); g.fill();
  g.strokeStyle = '#1a0f05'; g.lineWidth = S * .012; g.stroke();
  // «волоски»
  g.strokeStyle = 'rgba(200,170,120,.55)'; g.lineWidth = S * .006;
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * 6.2832;
    g.beginPath();
    g.moveTo(cx - S * .07 + Math.cos(a) * S * .105, cy + S * .02 + Math.sin(a) * S * .088);
    g.lineTo(cx - S * .07 + Math.cos(a) * S * .135, cy + S * .02 + Math.sin(a) * S * .115);
    g.stroke();
  }
  // головогрудь
  HE(g, cx + S * .07, cy - S * .01, S * .062, S * .050, 0);
  g.fillStyle = HG(g, 0, cy - S * .05, 0, cy + S * .04, '#8a6335', '#3a2410'); g.fill();
  g.strokeStyle = '#1a0f05'; g.lineWidth = S * .010; g.stroke();
  for (const [dx, dy, r] of [[.045, -.012, .012], [.095, -.016, .010], [.07, .012, .008]]) {
    HDot(g, cx + S * dx, cy + S * dy, S * r, '#fde68a');
  }
}

// 27. ЗАВОД — паук-сварщик: металл, сочленения, искры из лап
function spiderFactory(g, S, P) {
  const cx = S * .48, cy = S * .52;
  g.strokeStyle = '#7d8fa3'; g.lineWidth = S * .022; g.lineCap = 'round';
  for (const sgn of [-1, 1]) for (let i = 0; i < 4; i++) {
    const spread = S * (.10 + i * .05);
    g.beginPath(); g.moveTo(cx + sgn * S * .05, cy);
    g.lineTo(cx + sgn * spread, cy - S * .13);
    g.lineTo(cx + sgn * (spread + S * .075), cy + S * .11);
    g.stroke();
  }
  // корпус
  HRR(g, cx - S * .11, cy - S * .07, S * .22, S * .14, S * .04);
  g.fillStyle = HG(g, cx - S * .11, 0, cx + S * .11, 0, '#c3d0dd', '#46536a'); g.fill();
  HEdge(g, S, P, .018);
  g.strokeStyle = '#2a3444'; g.lineWidth = S * .008;
  g.beginPath(); g.moveTo(cx, cy - S * .06); g.lineTo(cx, cy + S * .06); g.stroke();
  // «глаз»-датчик
  HD(g, cx + S * .07, cy, S * .030, '#111827');
  HD(g, cx + S * .07, cy, S * .016, P.a2);
  HDot(g, cx + S * .062, cy - S * .008, S * .006, 'rgba(255,255,255,.9)');
  // искры
  for (const [dx, dy] of [[-.34, .12], [.34, .12]]) {
    HDot(g, cx + S * dx, cy + S * dy, S * .012, '#fde68a');
    HDot(g, cx + S * dx + S * .02, cy + S * dy + S * .02, S * .007, '#fb923c');
  }
}

// 28. ШКОЛА — циркуль: ножки, шарнир, грифель
function spiderSchool(g, S, P) {
  const hx = S * .50, hy = S * .26;
  // ножки
  for (const sgn of [-1, 1]) {
    g.strokeStyle = '#9aa3ad'; g.lineWidth = S * .034; g.lineCap = 'round';
    g.beginPath(); g.moveTo(hx, hy);
    g.lineTo(hx + sgn * S * .17, hy + S * .52); g.stroke();
    g.strokeStyle = '#d6dde5'; g.lineWidth = S * .014;
    g.beginPath(); g.moveTo(hx, hy);
    g.lineTo(hx + sgn * S * .16, hy + S * .48); g.stroke();
  }
  // грифель и игла
  HP(g, [[hx - S * .20, hy + S * .55], [hx - S * .135, hy + S * .55], [hx - S * .17, hy + S * .68]]);
  g.fillStyle = '#2b2b2b'; g.fill();
  g.strokeStyle = '#9aa3ad'; g.lineWidth = S * .010;
  g.beginPath(); g.moveTo(hx + S * .17, hy + S * .52); g.lineTo(hx + S * .185, hy + S * .64); g.stroke();
  // шарнир
  HRR(g, hx - S * .05, hy - S * .06, S * .10, S * .12, S * .024);
  g.fillStyle = HG(g, 0, hy - S * .06, 0, hy + S * .06, '#e2e8f0', '#7b8794'); g.fill();
  g.strokeStyle = '#3f4a5a'; g.lineWidth = S * .012; g.stroke();
  HD(g, hx, hy, S * .018, '#3f4a5a');
  // дуга-«след»
  g.strokeStyle = 'rgba(244,114,182,.5)'; g.lineWidth = S * .010;
  g.beginPath(); g.arc(hx, hy + S * .55, S * .20, .15, Math.PI - .15); g.stroke();
  HDot(g, hx, hy - S * .08, S * .012, P.a);
}

// ================================================================ СВИНГ
// 29. ПУСТЫЕЯ — стервятник: широкие крылья, голая голова, «галстук»
function swingDesert(g, S, P) {
  const cx = S * .48, cy = S * .50;
  for (const sgn of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx, cy - S * .04);
    g.quadraticCurveTo(cx + sgn * S * .30, cy - S * .20, cx + sgn * S * .46, cy + S * .02);
    g.lineTo(cx + sgn * S * .40, cy + S * .08);
    g.quadraticCurveTo(cx + sgn * S * .18, cy + S * .02, cx, cy + S * .10);
    g.closePath();
    g.fillStyle = HG(g, cx, cy - S * .16, cx + sgn * S * .46, cy, '#4a3520', '#1a1208'); g.fill();
    g.strokeStyle = '#0d0904'; g.lineWidth = S * .010; g.stroke();
    g.strokeStyle = 'rgba(210,190,150,.40)'; g.lineWidth = S * .008;
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      g.beginPath();
      g.moveTo(cx + sgn * S * .05, cy - S * .02 + t * S * .05);
      g.lineTo(cx + sgn * S * (.15 + t * .26), cy - S * .10 + t * S * .13);
      g.stroke();
    }
  }
  // тело
  HE(g, cx, cy + S * .05, S * .075, S * .115, 0);
  g.fillStyle = HG(g, cx - S * .08, 0, cx + S * .08, 0, '#5c4a30', '#241a0c'); g.fill();
  // голая голова
  HD(g, cx, cy - S * .11, S * .055, '#d9b8a0');
  g.strokeStyle = '#7a5a44'; g.lineWidth = S * .008; g.stroke();
  // клюв с крючком
  g.fillStyle = '#e8b04a';
  HP(g, [[cx + S * .02, cy - S * .12], [cx + S * .12, cy - S * .10], [cx + S * .06, cy - S * .06]]); g.fill();
  HDot(g, cx + S * .015, cy - S * .125, S * .011, '#111');
  // «галстук» — белый воротник
  g.fillStyle = 'rgba(240,230,210,.75)';
  HP(g, [[cx - S * .05, cy - S * .02], [cx + S * .05, cy - S * .02], [cx, cy + S * .04]]); g.fill();
  HDot(g, cx, cy + S * .06, S * .016, P.a2);
}

// 30. ЛЕС — летучая мышь: перепонки, уши, клыки
function swingForest(g, S, P) {
  const cx = S * .48, cy = S * .50;
  for (const sgn of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + sgn * S * .16, cy - S * .22, cx + sgn * S * .40, cy - S * .08);
    g.quadraticCurveTo(cx + sgn * S * .30, cy + S * .06, cx + sgn * S * .34, cy + S * .14);
    g.quadraticCurveTo(cx + sgn * S * .20, cy + S * .02, cx + sgn * S * .22, cy + S * .10);
    g.quadraticCurveTo(cx + sgn * S * .10, cy + S * .02, cx, cy + S * .06);
    g.closePath();
    g.fillStyle = HG(g, cx, cy - S * .1, cx + sgn * S * .4, cy, '#4a3a56', '#1b1420'); g.fill();
    g.strokeStyle = '#0e0a12'; g.lineWidth = S * .010; g.stroke();
    // «пальцы» перепонки
    g.strokeStyle = 'rgba(190,170,210,.45)'; g.lineWidth = S * .007;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(cx + sgn * S * .04, cy - S * .02);
      g.lineTo(cx + sgn * S * (.16 + i * .08), cy + S * (.06 - i * .05));
      g.stroke();
    }
  }
  // тело
  HE(g, cx, cy + S * .02, S * .065, S * .095, 0);
  g.fillStyle = HG(g, 0, cy - S * .06, 0, cy + S * .1, '#5a4a66', '#241a2e'); g.fill();
  // уши
  for (const sgn of [-1, 1]) {
    HP(g, [[cx + sgn * S * .02, cy - S * .10], [cx + sgn * S * .07, cy - S * .21], [cx + sgn * S * .08, cy - S * .09]]);
    g.fillStyle = '#3a2e46'; g.fill();
    g.strokeStyle = '#0e0a12'; g.lineWidth = S * .007; g.stroke();
  }
  // глаза и клыки
  HDot(g, cx - S * .022, cy - S * .05, S * .011, '#fde68a');
  HDot(g, cx + S * .022, cy - S * .05, S * .011, '#fde68a');
  g.fillStyle = '#fff';
  HP(g, [[cx - S * .018, cy + S * .01], [cx - S * .010, cy + S * .035], [cx - S * .002, cy + S * .01]]); g.fill();
  HP(g, [[cx + S * .002, cy + S * .01], [cx + S * .010, cy + S * .035], [cx + S * .018, cy + S * .01]]); g.fill();
  HDot(g, cx, cy + S * .10, S * .014, P.a2);
}

// 31. ЗАВОД — кран-стрела: решётчатая ферма, трос, крюк
function swingFactory(g, S, P) {
  const y0 = S * .28, y1 = S * .40;
  // ферма
  g.strokeStyle = '#facc15'; g.lineWidth = S * .028; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(S * .12, y0); g.lineTo(S * .90, y0); g.stroke();
  g.strokeStyle = '#a16207'; g.lineWidth = S * .018;
  g.beginPath(); g.moveTo(S * .12, y1); g.lineTo(S * .90, y1); g.stroke();
  g.strokeStyle = '#facc15'; g.lineWidth = S * .010;
  for (let i = 0; i < 7; i++) {
    const x = S * .14 + i * S * .11;
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x + S * .11, y1); g.stroke();
    g.beginPath(); g.moveTo(x + S * .11, y1); g.lineTo(x + S * .11, y0); g.stroke();
  }
  // трос и крюк
  g.strokeStyle = '#cbd5e1'; g.lineWidth = S * .010;
  g.beginPath(); g.moveTo(S * .80, y1); g.lineTo(S * .80, S * .66); g.stroke();
  g.strokeStyle = '#94a3b8'; g.lineWidth = S * .022;
  g.beginPath(); g.arc(S * .80, S * .74, S * .055, -.4, Math.PI * 1.25); g.stroke();
  // блок
  HRR(g, S * .74, S * .62, S * .12, S * .07, S * .014);
  g.fillStyle = HG(g, 0, S * .62, 0, S * .69, '#c3d0dd', '#46536a'); g.fill();
  g.strokeStyle = '#141c28'; g.lineWidth = S * .008; g.stroke();
  HD(g, S * .80, S * .655, S * .016, '#1e293b');
  HDot(g, S * .30, y0 - S * .02, S * .014, P.a2);
  HShine(g, S * .40, y0 + S * .04, S * .10, S * .014, 0, .35);
}

// 32. ШКОЛА — маятник-часы: циферблат, гиря, качание
function swingSchool(g, S, P) {
  const cx = S * .50, cy = S * .40, r = S * .17;
  // корпус
  HRR(g, cx - r * 1.25, cy - r * 1.35, r * 2.5, r * 2.2, S * .04);
  g.fillStyle = HG(g, 0, cy - r, 0, cy + r, '#8a5c34', '#3a2410'); g.fill();
  HEdge(g, S, P, .018);
  // циферблат
  HD(g, cx, cy - r * .15, r * .78, '#f6efdc');
  g.strokeStyle = '#3f2a12'; g.lineWidth = S * .012; g.stroke();
  g.strokeStyle = '#3f2a12'; g.lineWidth = S * .008;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.2832;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * .62, cy - r * .15 + Math.sin(a) * r * .62);
    g.lineTo(cx + Math.cos(a) * r * .72, cy - r * .15 + Math.sin(a) * r * .72);
    g.stroke();
  }
  // стрелки
  g.strokeStyle = '#1a1207'; g.lineWidth = S * .012;
  g.beginPath(); g.moveTo(cx, cy - r * .15); g.lineTo(cx, cy - r * .62); g.stroke();
  g.beginPath(); g.moveTo(cx, cy - r * .15); g.lineTo(cx + r * .42, cy - r * .02); g.stroke();
  // маятник
  g.strokeStyle = '#b08a4a'; g.lineWidth = S * .010;
  g.beginPath(); g.moveTo(cx, cy + r * .55); g.lineTo(cx + S * .05, cy + r * 1.55); g.stroke();
  HD(g, cx + S * .05, cy + r * 1.65, S * .042, '#a16207');
  g.strokeStyle = '#5b3a12'; g.lineWidth = S * .008; g.stroke();
  HShine(g, cx + S * .035, cy + r * 1.62, S * .018, S * .010, -.5, .5);
  HDot(g, cx, cy - r * .15, S * .010, '#f472b6');
}

// ---------------------------------------------------------------- реестр
const HERO = {
  desert:  { cube: cubeDesert,  ship: shipDesert,  ball: ballDesert,  ufo: ufoDesert,
             wave: waveDesert,  robot: robotDesert, spider: spiderDesert, swing: swingDesert },
  forest:  { cube: cubeForest,  ship: shipForest,  ball: ballForest,  ufo: ufoForest,
             wave: waveForest,  robot: robotForest, spider: spiderForest, swing: swingForest },
  factory: { cube: cubeFactory, ship: shipFactory, ball: ballFactory, ufo: ufoFactory,
             wave: waveFactory, robot: robotFactory, spider: spiderFactory, swing: swingFactory },
  school:  { cube: cubeSchool,  ship: shipSchool,  ball: ballSchool,  ufo: ufoSchool,
             wave: waveSchool,  robot: robotSchool, spider: spiderSchool, swing: swingSchool },
};

// ПЛАН 9 / H1: мультяшные герои картинкой, вектор — фолбэк.
const HERO_CARTOON_ON = (function () {
  try { return localStorage.getItem('gd_hero_cartoon') !== 'off'; } catch (e) { return true; }
})();
const _HERO_CARTOON_CACHE = new Map();
function drawHeroCartoon(g, loc, mode, S) {
  if (typeof HERO_CARTOON_IMG === 'undefined' || !HERO_CARTOON_ORDER) return false;
  if (!HERO_CARTOON_IMG.complete || !HERO_CARTOON_IMG.naturalWidth) return false;
  const li = HERO_CARTOON_ORDER.locs.indexOf(loc);
  const mi = HERO_CARTOON_ORDER.modes.indexOf(mode);
  if (li < 0 || mi < 0) return false;
  const key = li + '|' + mi;
  let cell = _HERO_CARTOON_CACHE.get(key);
  if (!cell) {
    cell = document.createElement('canvas');
    cell.width = cell.height = 96;
    const cg = cell.getContext('2d');
    cg.clearRect(0, 0, 96, 96);
    cg.drawImage(HERO_CARTOON_IMG, mi * 96, li * 96, 96, 96, 0, 0, 96, 96);
    _HERO_CARTOON_CACHE.set(key, cell);
  }
  try { g.drawImage(cell, 0, 0, S, S); return true; } catch (e) { return false; }
}

function drawHero(g, loc, mode, S) {
  if (HERO_CARTOON_ON && drawHeroCartoon(g, loc, mode, S)) return true;
  const fn = HERO[loc] && HERO[loc][mode];
  if (!fn) return false;
  fn(g, S, HPAL[loc], loc);
  return true;
}
