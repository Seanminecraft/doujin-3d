
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { initLayouts } from './layout_tour.js';

var D = window.BAO;
var SX = 0.0477, SZ = 0.0413;
function P(px, py) { return { x: (px - 381) * SX, z: (py - 512) * SZ }; }
var HALL = { x0: P(5, 0).x, x1: P(758, 0).x, z0: P(0, 5).z, z1: P(0, 1018).z };
var WALL_H = 6.5, EYE = 1.6;
var FONT = "'Noto Sans TC','Microsoft JhengHei','PingFang TC','Heiti TC',sans-serif";

// ---------- booth layout (from the official floor plan) ----------
var TABLES = [];
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function rng(a, b) { var r = []; if (a <= b) for (var i = a; i <= b; i++) r.push(i); else for (var j = a; j >= b; j--) r.push(j); return r; }
function horiz(L, start, n, x0, x1, py, fz) { for (var i = 0; i < n; i++) { var p = P(x0 + (i + 0.5) * (x1 - x0) / n, py); TABLES.push({ id: L + pad(start + i), row: L, x: p.x, z: p.z, fx: 0, fz: fz }); } }
function vert(L, nums, px, y0, y1, fx) { var n = nums.length; for (var i = 0; i < n; i++) { var p = P(px, y0 + (i + 0.5) * (y1 - y0) / n); TABLES.push({ id: L + pad(nums[i]), row: L, x: p.x, z: p.z, fx: fx, fz: 0 }); } }
horiz('A', 1, 12, 43, 290, 38, 1);
horiz('H', 1, 8, 583, 745, 38, 1);
horiz('G', 1, 10, 326, 525, 219, 1);
horiz('G', 11, 8, 318, 477, 808, -1);
horiz('F', 1, 12, 38, 277, 990, -1);
[['B', 76, 109, 128, 427], ['C', 188, 221, 128, 427], ['D', 76, 109, 628, 927], ['E', 188, 221, 628, 927]].forEach(function (r) {
  vert(r[0], rng(1, 12), r[1], r[3], r[4], -1); vert(r[0], rng(24, 13), r[2], r[3], r[4], 1);
});
vert('I', rng(1, 16), 606, 228, 628, -1); vert('I', rng(32, 17), 639, 228, 628, 1);
vert('J', rng(1, 16), 719, 228, 628, -1);
var TBYID = {}; TABLES.forEach(function (t, i) { t.i = i; t.ci = D.byId[t.id]; if (t.ci === undefined) t.ci = -1; TBYID[t.id] = t; });
// local (lx along table, lz toward visitor) -> world
function L2W(t, lx, lz) { return { x: t.x + lx * t.fz + lz * t.fx, z: t.z - lx * t.fx + lz * t.fz }; }
function frontPoint(t, d) { return L2W(t, 0, d === undefined ? 0.95 : d); }

// fixed facilities (plan pixel rects)
function R(a, b, c, d) { var p = P(a, b), q = P(c, d); return { x0: p.x, z0: p.z, x1: q.x, z1: q.z }; }
var BLOCKS = {
  stairN: R(300, 5, 535, 190), stairS: R(285, 828, 478, 1018), elev: R(323, 325, 443, 400),
  altar: R(290, 405, 322, 475), stage: R(598, 712, 758, 858), hqDesk: R(488, 862, 590, 880), trash: R(730, 70, 758, 170)
};
var VOID = P(397, 520); VOID.r = 3.1;
var ZONES = [
  { r: R(322, 400, 497, 578), c: 0x5b8fe0, o: 0.25, t: '出入口管制區' },
  { r: R(322, 602, 475, 665), c: 0x7fe3ee, o: 0.45, t: '立牌區' },
  { r: R(478, 858, 598, 1018), c: 0xffe14a, o: 0.45, t: '大會總部' }
];
var PLACES = [
  ['入口（螺旋梯）', 397, 598], ['電梯', 383, 414], ['女廁', 550, 90], ['男廁', 550, 150], ['大會總部', 538, 846],
  ['舞台活動區', 660, 698], ['立牌區', 398, 634], ['祭壇', 272, 440], ['動漫工會', 0, 0], ['垃圾回收區', 712, 120], ['逃生梯（北）', 290, 150], ['逃生梯（南）', 275, 880]
].map(function (a) { var p = P(a[1], a[2]); return { name: a[0], x: p.x, z: p.z }; });

// ---------- renderer / scene ----------
var canvas = document.getElementById('c');
var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: /shot/.test(location.search) });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
var scene = new THREE.Scene();
scene.background = new THREE.Color(0xe9eef2);
scene.fog = new THREE.Fog(0xe9eef2, 40, 90);
var camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200);
camera.rotation.order = 'YXZ';
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1.6));
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
var sun = new THREE.DirectionalLight(0xfff4e0, 0.9); sun.position.set(10, 20, 6); scene.add(sun);

function canvasTex(w, h, draw, rep) {
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d'); draw(g, w, h);
  var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function rand(s) { var x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); }

// floor: grey-brown wood planks (as in the hall photos)
var floorTex = canvasTex(512, 512, function (g, w, h) {
  var pw = 32, ph = 220, k = 0;
  for (var x = 0; x < w; x += pw) {
    var off = rand(x) * ph;
    for (var y = -ph; y < h + ph; y += ph) {
      var v = rand(++k * 3.1) * 26 - 13;
      g.fillStyle = 'rgb(' + (112 + v | 0) + ',' + (100 + v | 0) + ',' + (90 + v | 0) + ')';
      g.fillRect(x, y + off, pw - 1, ph - 1);
      for (var s = 0; s < 6; s++) { g.fillStyle = 'rgba(60,50,40,0.08)'; g.fillRect(x + rand(k + s) * pw, y + off, 1, ph); }
    }
  }
}, true);
floorTex.repeat.set((HALL.x1 - HALL.x0) / 2.2, (HALL.z1 - HALL.z0) / 2.2);
var floor = new THREE.Mesh(new THREE.PlaneGeometry(HALL.x1 - HALL.x0, HALL.z1 - HALL.z0), new THREE.MeshPhongMaterial({ map: floorTex, shininess: 60, specular: 0x333333 }));
floor.rotation.x = -Math.PI / 2; floor.position.set((HALL.x0 + HALL.x1) / 2, 0, (HALL.z0 + HALL.z1) / 2); scene.add(floor);

// walls: glass curtain wall with white louvers
var wallTex = canvasTex(128, 512, function (g, w, h) {
  g.fillStyle = '#eef3f6'; g.fillRect(0, 0, w, h);
  for (var y = 0; y < h; y += 6) { g.fillStyle = 'rgba(170,185,195,0.35)'; g.fillRect(0, y, w, 2); }
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
  g.fillStyle = '#d9dee2'; g.fillRect(0, h * 0.33, w, 5); g.fillRect(0, h * 0.62, w, 5);
  g.fillStyle = '#f6f6f4'; g.fillRect(0, h - 30, w, 30);
}, true);
function wall(x0, z0, x1, z1) {
  var len = Math.hypot(x1 - x0, z1 - z0); var t = wallTex.clone(); t.needsUpdate = true; t.repeat.set(len / 1.5, 1);
  var m = new THREE.Mesh(new THREE.PlaneGeometry(len, WALL_H), new THREE.MeshBasicMaterial({ map: t, side: THREE.FrontSide, fog: false }));
  m.position.set((x0 + x1) / 2, WALL_H / 2, (z0 + z1) / 2); m.lookAt((HALL.x0 + HALL.x1) / 2, WALL_H / 2, (HALL.z0 + HALL.z1) / 2); scene.add(m);
}
wall(HALL.x0, HALL.z0, HALL.x1, HALL.z0); wall(HALL.x0, HALL.z1, HALL.x1, HALL.z1);
wall(HALL.x0, HALL.z0, HALL.x0, HALL.z1); // east wall is built in segments after DOOR is defined (opening behind the partition doorway)

// ceiling: white membrane vaults between white steel arches
(function () {
  var nx = 6, nz = 7, w = (HALL.x1 - HALL.x0) / nx, d = (HALL.z1 - HALL.z0) / nz, rise = 1.9, geos = [], ribs = [];
  for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
    var cx = HALL.x0 + (i + 0.5) * w, cz = HALL.z0 + (j + 0.5) * d;
    var g = new THREE.PlaneGeometry(w, d, 8, 8); g.rotateX(Math.PI / 2);
    var pa = g.attributes.position;
    for (var k = 0; k < pa.count; k++) { var u = pa.getX(k) / w + 0.5, v = pa.getZ(k) / d + 0.5; pa.setY(k, WALL_H + rise * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)); pa.setX(k, pa.getX(k) + cx); pa.setZ(k, pa.getZ(k) + cz); }
    g.computeVertexNormals(); geos.push(g);
    [[-1, -1, 1, 1], [1, -1, -1, 1]].forEach(function (s) {
      var c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(cx + s[0] * w / 2, WALL_H, cz + s[1] * d / 2), new THREE.Vector3(cx, WALL_H + rise * 2, cz), new THREE.Vector3(cx + s[2] * w / 2, WALL_H, cz + s[3] * d / 2));
      ribs.push(new THREE.TubeGeometry(c, 12, 0.07, 5, false));
    });
    var lamp = new THREE.CircleGeometry(0.9, 16); lamp.rotateX(Math.PI / 2); lamp.translate(cx, WALL_H + rise - 0.05, cz); geos.push(lamp);
  }
  for (var a = 0; a <= nx; a++) { var b = new THREE.BoxGeometry(0.18, 0.35, HALL.z1 - HALL.z0); b.translate(HALL.x0 + a * w, WALL_H, (HALL.z0 + HALL.z1) / 2); ribs.push(b); }
  for (var c2 = 0; c2 <= nz; c2++) { var b2 = new THREE.BoxGeometry(HALL.x1 - HALL.x0, 0.35, 0.18); b2.translate((HALL.x0 + HALL.x1) / 2, WALL_H, HALL.z0 + c2 * d); ribs.push(b2); }
  var CEIL = [];
  var cm = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8c8474, side: THREE.DoubleSide });
  var cmesh = new THREE.Mesh(mergeGeometries(geos.map(function (g) { return g.toNonIndexed(); })), cm); scene.add(cmesh); CEIL.push(cmesh);
  var rmesh = new THREE.Mesh(mergeGeometries(ribs.map(function (g) { return g.index ? g.toNonIndexed() : g; })), new THREE.MeshLambertMaterial({ color: 0xf2f2f2, emissive: 0x333333 })); scene.add(rmesh); CEIL.push(rmesh); window.__CEIL = CEIL;
  // slim columns along the glass walls
  var colG = [];
  for (var i2 = 0; i2 <= nx; i2++) [HALL.z0 + 0.15, HALL.z1 - 0.15].forEach(function (z) { var g = new THREE.CylinderGeometry(0.12, 0.12, WALL_H, 8); g.translate(HALL.x0 + i2 * w, WALL_H / 2, z); colG.push(g); });
  for (var j2 = 0; j2 <= nz; j2++) [HALL.x0 + 0.15, HALL.x1 - 0.15].forEach(function (x) { var g = new THREE.CylinderGeometry(0.12, 0.12, WALL_H, 8); g.translate(x, WALL_H / 2, HALL.z0 + j2 * d); colG.push(g); });
  scene.add(new THREE.Mesh(mergeGeometries(colG), new THREE.MeshLambertMaterial({ color: 0xffffff })));
})();

// white blocks (stairs / toilets / elevator)
var whiteM = new THREE.MeshLambertMaterial({ color: 0xf4f4f2 });
function box(r, h, mat, y0) {
  var m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(r.x1 - r.x0), h, Math.abs(r.z1 - r.z0)), mat);
  m.position.set((r.x0 + r.x1) / 2, (y0 || 0) + h / 2, (r.z0 + r.z1) / 2); scene.add(m); return m;
}
box(BLOCKS.stairN, 4.3, whiteM); box(BLOCKS.stairS, 4.3, whiteM); box(BLOCKS.elev, 3.4, whiteM);
box(BLOCKS.altar, 1.1, new THREE.MeshLambertMaterial({ color: 0x2bc4c4 }));
box(BLOCKS.stage, 0.35, new THREE.MeshLambertMaterial({ color: 0x9a8f8a }));
box(BLOCKS.hqDesk, 0.75, new THREE.MeshLambertMaterial({ color: 0xfff0a0 }));
box(BLOCKS.trash, 1.0, new THREE.MeshLambertMaterial({ color: 0x3fa34d }));
// v3: 儲藏間1 behind (south of) 舞台活動區, drawn from the user's structural plan (user_refs/stage_storage_structure.jpg).
// The structural plan is rotated 90 deg CCW relative to the event plan: its east wall of 儲藏間1 becomes the partition
// running east-west along the south edge of the stage (plan py ~858), from the south stair (px 478) to the east exterior wall.
// Door D21 (330 cm) is in that partition. 儲藏間1 is the SE corner south of the partition (includes 大會總部).
// Its exterior sides (south wall and east wall) are the same glass curtain wall with white louvers as the rest of the hall.
var STORE = { px0: 478, py: 859.5, th: 0.16 };
var DOOR = { px0: 501.5, px1: 569.7 }; // D21
var zP = P(0, STORE.py).z;
var SOLID = [
  { x0: P(STORE.px0, 0).x, x1: P(DOOR.px0, 0).x, z0: zP - STORE.th / 2, z1: zP + STORE.th / 2 },
  { x0: P(DOOR.px1, 0).x, x1: HALL.x1, z0: zP - STORE.th / 2, z1: zP + STORE.th / 2 }
];
// east exterior wall: one continuous window wall (no opening, no protruding warehouse)
(function () {
  var t2 = wallTex.clone(); t2.needsUpdate = true; t2.repeat.set((HALL.z1 - HALL.z0) / 1.5, 1);
  var m2 = new THREE.Mesh(new THREE.PlaneGeometry(HALL.z1 - HALL.z0, WALL_H), new THREE.MeshBasicMaterial({ map: t2, side: THREE.FrontSide, fog: false }));
  m2.rotation.y = -Math.PI / 2; m2.position.set(HALL.x1, WALL_H / 2, (HALL.z0 + HALL.z1) / 2); scene.add(m2);
})();
// partition south of the stage with doorway D21 (white door standing open toward the stage side)
(function () {
  var side = new THREE.MeshLambertMaterial({ color: 0xe6e5e0 }), top = new THREE.MeshLambertMaterial({ color: 0xe8e8e4 });
  var DH = 2.6;
  var seg = function (x0, x1, y0, y1) {
    var w = Math.abs(x1 - x0); if (w < 1e-3) return;
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, STORE.th), [side, side, top, top, side, side]);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, zP); scene.add(m);
  };
  var xa = P(STORE.px0, 0).x, xd0 = P(DOOR.px0, 0).x, xd1 = P(DOOR.px1, 0).x, xb = HALL.x1;
  seg(xa, xd0, 0, WALL_H); seg(xd1, xb, 0, WALL_H); seg(xd0, xd1, DH, WALL_H);
  var frM = new THREE.MeshLambertMaterial({ color: 0xf7f7f5 });
  [xd0 - 0.04, xd1 + 0.04].forEach(function (x) { var f = new THREE.Mesh(new THREE.BoxGeometry(0.08, DH + 0.06, STORE.th + 0.05), frM); f.position.set(x, (DH + 0.06) / 2, zP); scene.add(f); });
  var lint = new THREE.Mesh(new THREE.BoxGeometry(xd1 - xd0 + 0.16, 0.08, STORE.th + 0.05), frM); lint.position.set((xd0 + xd1) / 2, DH + 0.03, zP); scene.add(lint);
  var dw = xd1 - xd0 - 0.04;
  var leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, DH - 0.04, dw), new THREE.MeshLambertMaterial({ color: 0xf4f4f1 }));
  leaf.position.set(xd0 + 0.03, (DH - 0.04) / 2, zP - STORE.th / 2 - dw / 2); scene.add(leaf);
  var zf = zP - STORE.th / 2 - 0.008; // stage-side face
  var signTex2 = canvasTex(128, 128, function (g, w, h) {
    g.fillStyle = '#b3262e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f4e9e6'; g.lineWidth = 12; g.beginPath(); g.arc(66, 64, 34, 0.6, 5.6); g.stroke();
  });
  var sg = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: signTex2 }));
  sg.position.set(xd1 + 1.2, 1.75, zf); sg.rotation.y = Math.PI; scene.add(sg);
  var ventM = new THREE.MeshLambertMaterial({ color: 0x8f8f8a });
  [600, 640, 680, 720].forEach(function (px) {
    var v = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), ventM);
    v.position.set(P(px, 0).x, WALL_H - 0.75, zf); v.rotation.y = Math.PI; scene.add(v);
  });
})();
// v2: 動漫工會 booth beside 祭壇 (no booth number / data in the spreadsheet; name only)
// v2e: 動漫工會 is the L-shaped table beside / south of 祭壇 (floor plan logo, user's photo): long arm running
// roughly north-south on the west side of the spiral, short arm turning east toward the spiral at its south end.
// Pink patterned cloth. Name only (no booth data in the spreadsheet).
var GUILD = (function () { var p = P(272, 552); return { x: p.x, z: p.z, fx: 1, fz: 0, yaw: Math.PI / 2 }; })();
var GUILD_PARTS = [];
(function () {
  var cloth = canvasTex(256, 256, function (g, w, h) {
    g.fillStyle = '#e79ab8'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (var y = 16; y < h; y += 48) for (var x = 16 + ((y / 48) % 2) * 24; x < w; x += 48) { g.beginPath(); g.arc(x, y, 9, 0, 6.283); g.fill(); }
    g.strokeStyle = 'rgba(190,90,130,0.5)'; g.lineWidth = 3;
    for (var k = 0; k < w; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke(); }
  }, true);
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(2, 2);
  var topM = new THREE.MeshLambertMaterial({ map: cloth }), sideM = new THREE.MeshLambertMaterial({ color: 0xdc8fb0 });
  var mats = [sideM, sideM, topM, sideM, sideM, sideM];
  function part(px0, py0, px1, py1) {
    var a = P(px0, py0), b = P(px1, py1), w = Math.abs(b.x - a.x), d = Math.abs(b.z - a.z);
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, d), mats);
    m.position.set((a.x + b.x) / 2, 0.36, (a.z + b.z) / 2); scene.add(m);
    // cloth skirt slightly larger, down to the floor-ish
    var sk = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.62, d + 0.03), sideM); sk.position.set(m.position.x, 0.33, m.position.z); scene.add(sk);
    GUILD_PARTS.push({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) });
  }
  part(259, 512, 272, 578);   // long arm (north-south)
  part(272, 565, 292, 578);   // short arm (east-west) at the south end
  var g = GUILD;
  var lt = textTex(['動漫工會'], { w: 512, h: 160, bg: '#ffffff', fg: '#1c3f8c', fs: 110 });
  // label on the west (aisle / window) side of the long arm, facing the aisle
  var lab = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.27), new THREE.MeshBasicMaterial({ map: lt }));
  lab.position.set(P(259, 0).x - 0.02, 0.46, P(0, 540).z); lab.rotation.y = -Math.PI / 2; scene.add(lab);
  // a few simple standees behind the table (east side of the long arm), as in the photo: plain boards
  [[524, 0.9, '#f3d9e4'], [540, 1.1, '#dfe8f5'], [556, 0.8, '#f6efe0']].forEach(function (s) {
    var st = new THREE.Mesh(new THREE.PlaneGeometry(0.42, s[1]), new THREE.MeshBasicMaterial({ color: s[2], side: THREE.DoubleSide }));
    st.position.set(P(281, 0).x, s[1] / 2 + 0.0, P(0, s[0]).z); st.rotation.y = -Math.PI / 2 + 0.0; scene.add(st);
    var base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.02, 12), new THREE.MeshLambertMaterial({ color: 0xdddddd }));
    base.position.set(P(281, 0).x, 0.01, P(0, s[0]).z); scene.add(base);
  });
})();
function quad(x, y, z, w, h, ry, mat) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; }
var tealM = new THREE.MeshLambertMaterial({ color: 0x3a9e98 });
var e1 = P(363, 400), e2 = P(403, 400);
quad(e1.x, 1.1, e1.z + 0.01, 1.1, 2.2, 0, tealM); quad(e2.x, 1.1, e2.z + 0.01, 1.1, 2.2, 0, tealM);
// vents / doors on stair block
var ventM = new THREE.MeshLambertMaterial({ color: 0x55606a });
for (var vi = 0; vi < 4; vi++) { var vp = P(330 + vi * 30, 190); quad(vp.x, 3.6, vp.z + 0.01, 0.5, 0.4, 0, ventM); }
var doorM = new THREE.MeshLambertMaterial({ color: 0xdedede });
var dn = P(300, 150); quad(dn.x - 0.01, 1.05, dn.z, 1.0, 2.1, -Math.PI / 2, doorM);
var ds = P(285, 880); quad(ds.x - 0.01, 1.05, ds.z, 1.0, 2.1, -Math.PI / 2, doorM);

// text helpers
function textTex(lines, opt) {
  opt = opt || {};
  var w = opt.w || 512, h = opt.h || 128;
  return canvasTex(w, h, function (g) {
    if (opt.bg) { g.fillStyle = opt.bg; roundRect(g, 0, 0, w, h, opt.rad || 16); g.fill(); }
    g.fillStyle = opt.fg || '#222'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var n = lines.length;
    lines.forEach(function (s, i) { var fs = opt.fs || h * 0.6 / n; g.font = 'bold ' + fs + 'px ' + FONT; while (g.measureText(s).width > w * 0.92 && fs > 8) { fs -= 2; g.font = 'bold ' + fs + 'px ' + FONT; } g.fillText(s, w / 2, h * (i + 0.5) / n); });
  });
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function sprite(text, x, y, z, sc, bg) {
  var t = textTex([text], { w: 512, h: 128, bg: bg || 'rgba(255,255,255,0.88)', fg: '#1d2a44' });
  var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
  s.position.set(x, y, z); s.scale.set(sc * 4, sc, 1); scene.add(s); return s;
}
var faceLabels = [];
function addLabel(name, r, y) { faceLabels.push(sprite(name, (r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2, 0.8)); }
addLabel('電梯', BLOCKS.elev, 3.9); addLabel('祭壇', BLOCKS.altar, 1.8); addLabel('舞台活動區', BLOCKS.stage, 2.2); addLabel('垃圾回收區', BLOCKS.trash, 1.8);
var tl = P(498, 90), tl2 = P(498, 150); sprite('女廁', tl.x, 4.8, tl.z, 0.7, 'rgba(255,190,215,0.95)'); sprite('男廁', tl2.x, 4.8, tl2.z, 0.7, 'rgba(160,200,255,0.95)');
var tdoor = P(535, 90), tdoor2 = P(535, 150);
quad(tdoor.x + 0.01, 2.4, tdoor.z, 0.5, 0.5, Math.PI / 2, new THREE.MeshBasicMaterial({ map: textTex(['女'], { w: 128, h: 128, bg: '#f58cb4', fg: '#fff' }) }));
quad(tdoor2.x + 0.01, 2.4, tdoor2.z, 0.5, 0.5, Math.PI / 2, new THREE.MeshBasicMaterial({ map: textTex(['男'], { w: 128, h: 128, bg: '#5b8fe0', fg: '#fff' }) }));
[dn, ds].forEach(function (p) { quad(p.x - 0.02, 2.35, p.z, 0.4, 0.2, -Math.PI / 2, new THREE.MeshBasicMaterial({ map: textTex(['EXIT'], { w: 128, h: 64, bg: '#1faa4a', fg: '#fff', rad: 4 }) })); });
ZONES.forEach(function (zn) {
  var r = zn.r, m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(r.x1 - r.x0), Math.abs(r.z1 - r.z0)), new THREE.MeshBasicMaterial({ color: zn.c, transparent: true, opacity: zn.o, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set((r.x0 + r.x1) / 2, 0.015, (r.z0 + r.z1) / 2); scene.add(m); addLabel(zn.t, r, 2.0);
});
// spiral stair void with white railing
(function () {
  var disc = new THREE.Mesh(new THREE.CircleGeometry(VOID.r, 40), new THREE.MeshLambertMaterial({ color: 0x5a5550 }));
  disc.rotation.x = -Math.PI / 2; disc.position.set(VOID.x, 0.02, VOID.z); scene.add(disc);
  var stepG = [];
  for (var i = 0; i < 26; i++) { var a = i * 0.32, g = new THREE.BoxGeometry(1.6, 0.06, 0.45); g.translate(1.5, 0, 0); g.rotateY(a); g.translate(VOID.x, -0.15 - i * 0.16 + 0.2, VOID.z); stepG.push(g); }
  scene.add(new THREE.Mesh(mergeGeometries(stepG), new THREE.MeshLambertMaterial({ color: 0xe8e2d8 })));
  var rail = [];
  var gap = 0.45;
  for (var k = 0; k < 64; k++) { var t = k / 64 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(t - Math.PI / 2), Math.cos(t - Math.PI / 2))) < gap) continue; var b = new THREE.BoxGeometry(0.04, 1.1, 0.04); b.translate(VOID.x + Math.cos(t) * VOID.r, 0.55, VOID.z + Math.sin(t) * VOID.r); rail.push(b); }
  var ring = new THREE.TorusGeometry(VOID.r, 0.04, 6, 64, Math.PI * 2 - gap * 2); ring.rotateX(Math.PI / 2); ring.rotateY(-(Math.PI / 2 + gap)); ring.translate(VOID.x, 1.1, VOID.z); rail.push(ring.toNonIndexed());
  scene.add(new THREE.Mesh(mergeGeometries(rail.map(function (g) { return g.index ? g.toNonIndexed() : g; })), new THREE.MeshLambertMaterial({ color: 0xffffff })));
  faceLabels.push(sprite('樓梯（往下）', VOID.x, 2.0, VOID.z, 0.8));
})();

// ---------- tables, labels, hanging scrolls ----------
var NT = TABLES.length;
var tableGeo = new THREE.BoxGeometry(0.9, 0.72, 0.6); tableGeo.translate(0, 0.36, 0);
var tableMesh = new THREE.InstancedMesh(tableGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), NT);
var chairMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.45, 0.42).translate(0, 0.225, 0), new THREE.MeshLambertMaterial({ color: 0x4a4f58 }), NT);
var poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.015, 2.05, 6).translate(0, 1.025, 0), new THREE.MeshLambertMaterial({ color: 0x333333 }), NT * 2);
var rodMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), NT * 2);
var PINK = new THREE.Color(0xf0a8c4), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
function setM(mesh, i, x, y, z, yaw) { q.setFromAxisAngle(up, yaw); mtx.compose(new THREE.Vector3(x, y, z), q, one); mesh.setMatrixAt(i, mtx); }
TABLES.forEach(function (t, i) {
  t.yaw = Math.atan2(t.fx, t.fz);
  setM(tableMesh, i, t.x, 0, t.z, t.yaw); tableMesh.setColorAt(i, PINK);
  var c = L2W(t, 0, -0.55); setM(chairMesh, i, c.x, 0, c.z, t.yaw);
  var p1 = L2W(t, -0.42, -0.72), p2 = L2W(t, 0.42, -0.72); setM(poleMesh, i * 2, p1.x, 0, p1.z, 0); setM(poleMesh, i * 2 + 1, p2.x, 0, p2.z, 0);
  var r = L2W(t, 0, -0.70); setM(rodMesh, i * 2, r.x, 1.98, r.z, t.yaw); setM(rodMesh, i * 2 + 1, r.x, 0.98, r.z, t.yaw);
});
[tableMesh, chairMesh, poleMesh, rodMesh].forEach(function (m) { scene.add(m); });

// label atlas: booth number + circle name
var LCOLS = 8, LCW = 256, LCH = 80;
var labelCanvas = document.createElement('canvas'); labelCanvas.width = 2048; labelCanvas.height = 2048;
(function () {
  var g = labelCanvas.getContext('2d');
  TABLES.forEach(function (t, i) {
    var x = (i % LCOLS) * LCW, y = Math.floor(i / LCOLS) * LCH;
    g.fillStyle = '#ffffff'; g.fillRect(x + 2, y + 2, LCW - 4, LCH - 4);
    g.strokeStyle = '#1c3f8c'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, LCW - 6, LCH - 6);
    g.fillStyle = '#1c3f8c'; g.fillRect(x + 3, y + 3, 72, LCH - 6);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 30px ' + FONT; g.fillText(t.id, x + 39, y + LCH / 2);
    var name = t.ci >= 0 ? D.circles[t.ci].n : '（無資料）';
    g.fillStyle = '#111'; g.textAlign = 'left';
    var fs = 30; g.font = 'bold ' + fs + 'px ' + FONT;
    var maxW = LCW - 92;
    if (g.measureText(name).width <= maxW) { g.fillText(name, x + 84, y + LCH / 2); }
    else {
      fs = 22; g.font = 'bold ' + fs + 'px ' + FONT;
      var a = '', b = '', k = 0;
      for (; k < name.length; k++) { if (g.measureText(a + name[k]).width > maxW) break; a += name[k]; }
      b = name.slice(k);
      while (g.measureText(b).width > maxW && b.length > 1) b = b.slice(0, -2) + '…';
      g.fillText(a, x + 84, y + LCH * 0.32); g.fillText(b, x + 84, y + LCH * 0.7);
    }
  });
})();
var labelTex = new THREE.CanvasTexture(labelCanvas); labelTex.colorSpace = THREE.SRGBColorSpace; labelTex.anisotropy = 8;
function QB() { this.p = []; this.uv = []; this.owner = []; }
QB.prototype.add = function (c, uv, owner) { // c: 4 corners BL,BR,TR,TL as [x,y,z]; uv [u0,v0,u1,v1]
  var o = [0, 1, 2, 0, 2, 3], U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], self = this;
  o.forEach(function (k) { self.p.push(c[k][0], c[k][1], c[k][2]); self.uv.push(U[k][0], U[k][1]); });
  this.owner.push(owner);
};
QB.prototype.mesh = function (mat) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.computeVertexNormals(); var m = new THREE.Mesh(g, mat); m.userData.owner = this.owner; return m; };
function corners(t, lx0, lx1, y0, y1, lz0, lz1) { // vertical if lz0==lz1, else flat at y0
  var a = L2W(t, lx0, lz0), b = L2W(t, lx1, lz0), c = L2W(t, lx1, lz1), d = L2W(t, lx0, lz1);
  if (lz0 === lz1) return [[a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z]];
  return [[a.x, y0, a.z], [b.x, y0, b.z], [c.x, y0, c.z], [d.x, y0, d.z]];
}
var lab = new QB(), scr = new QB(), cloth = new QB();
TABLES.forEach(function (t, i) {
  var u0 = (i % LCOLS) * LCW / 2048, u1 = u0 + LCW / 2048, v1 = 1 - Math.floor(i / LCOLS) * LCH / 2048, v0 = v1 - LCH / 2048;
  lab.add(corners(t, -0.44, 0.44, 0.3, 0.575, 0.302, 0.302), [u0, v0, u1, v1], i);
  lab.add(corners(t, -0.36, 0.36, 0.724, 0, 0.27, 0.045), [u0, v0, u1, v1], i);
  cloth.add(corners(t, -0.42, 0.42, 1.0, 1.96, -0.70, -0.70), [0, 0, 1, 1], i);
  if (t.ci >= 0 && D.circles[t.ci].ai >= 0) {
    var ai = D.circles[t.ci].ai, cw = D.acw / D.asz, ch = D.ach / D.asz;
    var a0 = (ai % D.acols) * cw, b1 = 1 - Math.floor(ai / D.acols) * ch;
    scr.add(corners(t, -0.39, 0.39, 1.4, 1.92, -0.69, -0.69), [a0, b1 - ch, a0 + cw, b1], i);
  }
});
var labMesh = lab.mesh(new THREE.MeshBasicMaterial({ map: labelTex, polygonOffset: true, polygonOffsetFactor: -2 }));
scene.add(labMesh);
var clothTex = canvasTex(64, 128, function (g, w, h) { g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9b48a'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); });
var clothMesh = cloth.mesh(new THREE.MeshLambertMaterial({ map: clothTex })); scene.add(clothMesh);
var atlasImg = new Image(); var atlasTex = new THREE.Texture(atlasImg); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 4;
atlasImg.onload = function () { atlasTex.needsUpdate = true; }; atlasImg.src = D.atlas;
var scrMesh = scr.mesh(new THREE.MeshBasicMaterial({ map: atlasTex, polygonOffset: true, polygonOffsetFactor: -2 })); scene.add(scrMesh);

// floating booth labels (number + name) above each booth, toggled by the 🏷️ button; replaces the table-front labels while on
var flo = new QB();
TABLES.forEach(function (t, i) {
  var u0 = (i % LCOLS) * LCW / 2048, u1 = u0 + LCW / 2048, v1 = 1 - Math.floor(i / LCOLS) * LCH / 2048, v0 = v1 - LCH / 2048;
  flo.add(corners(t, -0.46, 0.46, 2.22, 2.51, 0.01, 0.01), [u0, v0, u1, v1], i);
  flo.add(corners(t, 0.46, -0.46, 2.22, 2.51, -0.01, -0.01), [u0, v0, u1, v1], i);
});
var floMesh = flo.mesh(new THREE.MeshBasicMaterial({ map: labelTex })); scene.add(floMesh);
var labelsOn = true; try { labelsOn = localStorage.getItem('bao7.labels') !== '0'; } catch (e) {}
function setLabels(v) {
  labelsOn = v; floMesh.visible = v; labMesh.visible = !v;
  try { localStorage.setItem('bao7.labels', v ? '1' : '0'); } catch (e) {}
  var b = document.getElementById('lblBtn'); if (b) { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v ? 'true' : 'false'); }
}
// hide the original table / chair / poles / scroll / labels of one booth (used when a published layout replaces it)
var ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function collapseQuads(m, i) { var own = m.userData.owner, pos = m.geometry.attributes.position; for (var k = 0; k < own.length; k++) if (own[k] === i) for (var v = 0; v < 6; v++) pos.setXYZ(k * 6 + v, 0, -50, 0); pos.needsUpdate = true; }
// 還原被隱藏的原本桌子等（🔄 更新場景時，擺設已取消公開的攤位用）
var origQuad = {};
function showTable(i) {
  var m = new THREE.Matrix4();
  [[tableMesh, i], [chairMesh, i], [poleMesh, i * 2], [poleMesh, i * 2 + 1], [rodMesh, i * 2], [rodMesh, i * 2 + 1]].forEach(function (p) { var o = origMat[p[0].uuid + ':' + p[1]]; if (o) { p[0].setMatrixAt(p[1], o); p[0].instanceMatrix.needsUpdate = true; } });
  [labMesh, scrMesh, clothMesh].forEach(function (m) { var o = origQuad[m.uuid]; if (!o) return; var own = m.userData.owner, pos = m.geometry.attributes.position; for (var k = 0; k < own.length; k++) if (own[k] === i) for (var v = 0; v < 6; v++) { var q = (k * 6 + v) * 3; pos.setXYZ(k * 6 + v, o[q], o[q + 1], o[q + 2]); } pos.needsUpdate = true; });
}
var origMat = {};
function saveOriginalTables() {
  var m = new THREE.Matrix4();
  [tableMesh, chairMesh, poleMesh, rodMesh].forEach(function (mesh) { for (var i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); origMat[mesh.uuid + ':' + i] = m.clone(); } });
  [labMesh, scrMesh, clothMesh].forEach(function (mesh) { origQuad[mesh.uuid] = mesh.geometry.attributes.position.array.slice(); });
}
function hideTable(i) {
  tableMesh.setMatrixAt(i, ZERO); chairMesh.setMatrixAt(i, ZERO);
  poleMesh.setMatrixAt(i * 2, ZERO); poleMesh.setMatrixAt(i * 2 + 1, ZERO); rodMesh.setMatrixAt(i * 2, ZERO); rodMesh.setMatrixAt(i * 2 + 1, ZERO);
  [tableMesh, chairMesh, poleMesh, rodMesh].forEach(function (m) { m.instanceMatrix.needsUpdate = true; });
  [labMesh, scrMesh, clothMesh].forEach(function (m) { collapseQuads(m, i); });
}

// row letter signs (red square, white letter) – on walls where plausible, hanging over the other rows
var signTex = {};
function letterTex(L) { if (!signTex[L]) signTex[L] = textTex([L], { w: 128, h: 128, bg: '#d4252a', fg: '#ffffff', fs: 96, rad: 6 }); return signTex[L]; }
function wallSign(L, px, py, ry, h) { var p = P(px, py); quad(p.x, h || 2.5, p.z, 0.7, 0.7, ry, new THREE.MeshBasicMaterial({ map: letterTex(L) })); }
function hangSign(L, px, py) {
  // v2b: two separate front-facing planes (back to back) so the letter reads correctly from both sides
  var p = P(px, py), m = new THREE.MeshBasicMaterial({ map: letterTex(L) });
  quad(p.x, 3.0, p.z + 0.006, 0.9, 0.9, 0, m);
  quad(p.x, 3.0, p.z - 0.006, 0.9, 0.9, Math.PI, m);
  var w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, WALL_H - 3.45, 4), new THREE.MeshBasicMaterial({ color: 0x777777 })); w.position.set(p.x, 3.45 + (WALL_H - 3.45) / 2, p.z); scene.add(w);
}
var e = 0.03;
wallSign('A', 25, 5 + e / SZ, 0); wallSign('H', 560, 5 + e / SZ, 0); wallSign('F', 18, 1018 - e / SZ, Math.PI);
wallSign('J', 758 - e / SX, 200, -Math.PI / 2); wallSign('G', 312, 190 + e / SZ, 0); wallSign('G', 300, 828 - e / SZ, Math.PI);
wallSign('E', 285 - e / SX, 860, -Math.PI / 2);
[['B', 93, 103], ['C', 205, 103], ['D', 93, 600], ['E', 205, 600], ['I', 622, 200], ['J', 718, 200], ['A', 166, 70], ['F', 158, 960], ['H', 664, 70]].forEach(function (s) { hangSign(s[0], s[1], s[2]); });

// selection marker
var marker = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 16), new THREE.MeshBasicMaterial({ color: 0xff3b6b }));
marker.rotation.x = Math.PI; marker.visible = false; scene.add(marker);
// player avatar
var avatar = new THREE.Group();
var body = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.4, 16).translate(0, 0.7, 0), new THREE.MeshLambertMaterial({ color: 0x2f7cf6 }));
var head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12).translate(0, 1.6, 0), new THREE.MeshLambertMaterial({ color: 0xffd9b0 }));
var nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 12).rotateX(-Math.PI / 2).translate(0, 0.9, -0.42), new THREE.MeshBasicMaterial({ color: 0xff9800 }));
avatar.add(body, head, nose); scene.add(avatar);
var youLabel = sprite('你在這裡', 0, 2.5, 0, 0.6, 'rgba(47,124,246,0.95)'); youLabel.material.map.dispose();
youLabel.material.map = textTex(['你在這裡'], { w: 512, h: 128, bg: 'rgba(47,124,246,0.95)', fg: '#fff' }); avatar.add(youLabel); youLabel.position.set(0, 2.5, 0);

// ---------- navigation grid & A* ----------
var CELL = 0.25, GW = Math.ceil((HALL.x1 - HALL.x0) / CELL), GH = Math.ceil((HALL.z1 - HALL.z0) / CELL);
var raw = new Uint8Array(GW * GH), nav = new Uint8Array(GW * GH);
function gx(x) { return Math.floor((x - HALL.x0) / CELL); } function gz(z) { return Math.floor((z - HALL.z0) / CELL); }
function cx(i) { return HALL.x0 + (i + 0.5) * CELL; } function cz(j) { return HALL.z0 + (j + 0.5) * CELL; }
function blockRect(x0, z0, x1, z1) { var a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1); for (var i = Math.max(0, gx(a)); i <= Math.min(GW - 1, gx(b)); i++) for (var j = Math.max(0, gz(c)); j <= Math.min(GH - 1, gz(d)); j++) raw[j * GW + i] = 1; }
Object.keys(BLOCKS).forEach(function (k) { var r = BLOCKS[k]; blockRect(r.x0, r.z0, r.x1, r.z1); });
SOLID.forEach(function (r) { blockRect(r.x0, r.z0, r.x1, r.z1); });
GUILD_PARTS.forEach(function (r) { blockRect(r.x0, r.z0, r.x1, r.z1); });
for (var ii = 0; ii < GW; ii++) for (var jj = 0; jj < GH; jj++) if (Math.hypot(cx(ii) - VOID.x, cz(jj) - VOID.z) < VOID.r + 0.1) raw[jj * GW + ii] = 1;
TABLES.forEach(function (t) { var a = L2W(t, -0.46, 0.31), b = L2W(t, 0.46, -0.9); blockRect(a.x, a.z, b.x, b.z); });
for (var i3 = 0; i3 < GW; i3++) for (var j3 = 0; j3 < GH; j3++) {
  var bl = (i3 === 0 || j3 === 0 || i3 === GW - 1 || j3 === GH - 1) ? 1 : 0;
  for (var di = -1; di <= 1 && !bl; di++) for (var dj = -1; dj <= 1 && !bl; dj++) { var a2 = i3 + di, b3 = j3 + dj; if (a2 < 0 || b3 < 0 || a2 >= GW || b3 >= GH || raw[b3 * GW + a2]) bl = 1; }
  nav[j3 * GW + i3] = bl;
}
// v2d: 出入口管制區 is blocked for planned routes (single routes, favorites routes, auto-sort distances, auto-walk),
// but manual walking there is still allowed (nav unchanged). A route may leave the zone if it starts inside it,
// and may enter it only if its destination is inside it.
var ctrl = new Uint8Array(GW * GH);
(function () { var r = ZONES[0].r; for (var i = Math.max(0, gx(r.x0)); i <= Math.min(GW - 1, gx(r.x1)); i++) for (var j = Math.max(0, gz(r.z0)); j <= Math.min(GH - 1, gz(r.z1)); j++) ctrl[j * GW + i] = 1; })();
function inCtrl(x, z) { var i = gx(x), j = gz(z); if (i < 0 || j < 0 || i >= GW || j >= GH) return false; return !!ctrl[j * GW + i]; }
function nearestFreeR(x, z) {
  var i0 = gx(x), j0 = gz(z), inside = inCtrl(x, z);
  for (var r = 0; r < 40; r++) for (var di = -r; di <= r; di++) for (var dj = -r; dj <= r; dj++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; var i = i0 + di, j = j0 + dj;
    if (i >= 0 && j >= 0 && i < GW && j < GH && !nav[j * GW + i] && (inside || !ctrl[j * GW + i])) return { x: cx(i), z: cz(j) };
  }
  return nearestFree(x, z);
}
function free(x, z) { var i = gx(x), j = gz(z); if (i < 0 || j < 0 || i >= GW || j >= GH) return false; return !nav[j * GW + i]; }
function nearestFree(x, z) {
  var i0 = gx(x), j0 = gz(z);
  for (var r = 0; r < 40; r++) for (var di = -r; di <= r; di++) for (var dj = -r; dj <= r; dj++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; var i = i0 + di, j = j0 + dj;
    if (i >= 0 && j >= 0 && i < GW && j < GH && !nav[j * GW + i]) return { x: cx(i), z: cz(j) };
  }
  return { x: x, z: z };
}
function astar(sx, sz, tx, tz) {
  var sIn = inCtrl(sx, sz), tIn = inCtrl(tx, tz);
  var s = sIn ? nearestFreeR(sx, sz) : nearestFreeR(sx, sz), t = nearestFreeR(tx, tz);

  var S = gz(s.z) * GW + gx(s.x), T = gz(t.z) * GW + gx(t.x), N = GW * GH;
  // control-zone rule: a zone cell is passable only if the start is inside the zone and we have not left it yet,
  // or the target is inside the zone (then it is allowed only as the final approach: handled by allowing zone cells
  // that can reach T while staying in the zone -> approximated by allowing all zone cells when target is inside).
  var left = new Uint8Array(N); // 1 = path to this node has left the zone (only relevant when sIn)
  function rblk(m, from) {
    if (nav[m]) return 1;
    if (!ctrl[m]) return 0;
    if (tIn) return 0;
    if (sIn && !left[from]) return 0;
    return 1;
  }
  var g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  var heap = [], ti = T % GW, tj = (T / GW) | 0;
  function h(n) { var dx = Math.abs(n % GW - ti), dz = Math.abs(((n / GW) | 0) - tj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); }
  function push(n, f) { heap.push([f, n]); var k = heap.length - 1; while (k > 0) { var p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; var tmp = heap[p]; heap[p] = heap[k]; heap[k] = tmp; k = p; } }
  function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var k = 0; for (;;) { var l = 2 * k + 1, r = l + 1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; var tmp = heap[m]; heap[m] = heap[k]; heap[k] = tmp; k = m; } } return top; }
  g[S] = 0; push(S, h(S));
  var D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length) {
    var n = pop()[1]; if (closed[n]) continue; closed[n] = 1; if (n === T) break;
    var i = n % GW, j = (n / GW) | 0;
    for (var k = 0; k < 8; k++) {
      var a = i + D8[k][0], b = j + D8[k][1]; if (a < 0 || b < 0 || a >= GW || b >= GH) continue; var m = b * GW + a; if (rblk(m, n) || closed[m]) continue;
      if (D8[k][2] > 1 && (rblk(j * GW + a, n) || rblk(b * GW + i, n))) continue;
      var ng = g[n] + D8[k][2]; if (ng < g[m]) { g[m] = ng; came[m] = n; left[m] = (sIn && !ctrl[m]) ? 1 : left[n]; push(m, ng + h(m)); }
    }
  }
  if (came[T] < 0 && S !== T) return null;
  var path = [], c = T; while (c >= 0) { path.push({ x: cx(c % GW), z: cz((c / GW) | 0) }); if (c === S) break; c = came[c]; }
  path.reverse();
  // string-pulling
  var out = [path[0]], k2 = 0;
  while (k2 < path.length - 1) { var far = k2 + 1; for (var m2 = path.length - 1; m2 > k2 + 1; m2--) if (los(path[k2], path[m2], sIn || tIn)) { far = m2; break; } out.push(path[far]); k2 = far; }
  return out;
}
function los(a, b, allowCtrl) { var d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.1); for (var i = 1; i < n; i++) { var t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (!free(x, z)) return false; if (inCtrl(x, z) && !(inCtrl(a.x, a.z) || inCtrl(b.x, b.z))) return false; } return true; }

// ---------- route ribbon ----------
var arrowTex = canvasTex(64, 64, function (g, w, h) { g.fillStyle = '#ff6a00'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(12, 44); g.lineTo(32, 20); g.lineTo(52, 44); g.stroke(); }, true);
var routeMesh = null, route = null, routeLen = 0;
function drawRoute(pts) {
  if (routeMesh) { scene.remove(routeMesh); routeMesh.geometry.dispose(); routeMesh = null; }
  route = pts; if (!pts || pts.length < 2) return;
  var pos = [], uv = [], acc = 0, W = 0.18;
  for (var i = 0; i < pts.length - 1; i++) {
    var a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 1e-3) continue;
    var nx = -dz / L * W, nz = dx / L * W, v0 = acc / 0.7, v1 = (acc + L) / 0.7; acc += L;
    var c = [[a.x - nx, a.z - nz, 0, v0], [a.x + nx, a.z + nz, 1, v0], [b.x + nx, b.z + nz, 1, v1], [b.x - nx, b.z - nz, 0, v1]];
    [0, 2, 1, 0, 3, 2].forEach(function (k) { pos.push(c[k][0], 0.04, c[k][1]); uv.push(c[k][2], c[k][3]); });
  }
  routeLen = acc;
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  routeMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: arrowTex, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  routeMesh.renderOrder = 2; scene.add(routeMesh);
}

// ---------- state / controls ----------
var orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.47; orbit.minDistance = 3; orbit.maxDistance = 70; orbit.screenSpacePanning = false;
var start0 = P(397, 600);
var player = { x: start0.x, z: start0.z, yaw: 0, pitch: -0.08 };
var mode = 'orbit', selected = null, target = null, autoWalk = false, autoIdx = 0, setPosMode = false;
var keys = {}, joy = { x: 0, y: 0 };
function setPlayer(x, z, yaw) { var p = nearestFree(x, z); player.x = p.x; player.z = p.z; if (yaw !== undefined) player.yaw = yaw; updateHash(); if (target) navigateTo(target, true); }
function setMode(m) {
  if (m !== 'walk') { endFocus(true); setFov(BASE_FOV || 60); }
  mode = m; document.body.dataset.mode = m; autoWalk = false;
  if (m === 'walk') { orbit.enabled = false; avatar.visible = false; }
  else { orbit.enabled = true; avatar.visible = true; orbit.target.set(player.x, 0, player.z); camera.position.set(player.x + 0, 26, player.z + 20); orbit.update(); }
  document.getElementById('modeBtn').textContent = m === 'walk' ? '🗺️ 俯瞰模式' : '🚶 步行模式';
  faceLabels.forEach(function (s) { s.scale.set(m === 'walk' ? 2.4 : 3.2, m === 'walk' ? 0.6 : 0.8, 1); });
}
var fly = null;
function flyTo(x, z, dist) { if (mode !== 'orbit') return; fly = { t: 0, ft: orbit.target.clone(), fc: camera.position.clone(), tt: new THREE.Vector3(x, 0, z), tc: new THREE.Vector3(x, dist * 0.8, z + dist * 0.6) }; }

window.addEventListener('keydown', function (e) { if (e.target.tagName === 'INPUT') return;
  if (mode === 'walk') { if (e.key === '+' || e.key === '=') { zoomBy(1 / 1.15); return; } if (e.key === '-' || e.key === '_') { zoomBy(1.15); return; } if (e.key === '0') { setFov(BASE_FOV); return; } if (e.key === 'Escape' && focus) { endFocus(); return; } }
  keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); });
window.addEventListener('keyup', function (e) { keys[e.code] = false; });

// look-drag & tap picking on canvas
var drag = null;
var touchPts = {}, pinch = null;
function ptDist() { var k = Object.keys(touchPts); return k.length < 2 ? 0 : Math.hypot(touchPts[k[0]].x - touchPts[k[1]].x, touchPts[k[0]].y - touchPts[k[1]].y); }
canvas.addEventListener('pointerdown', function (e) {
  touchPts[e.pointerId] = { x: e.clientX, y: e.clientY };
  if (Object.keys(touchPts).length >= 2) { drag = null; if (mode === 'walk') pinch = { d: ptDist() || 1, fov: zoomFov }; return; }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
});
function ptEnd(e) { delete touchPts[e.pointerId]; if (Object.keys(touchPts).length < 2) pinch = null; }
window.addEventListener('pointerup', ptEnd); window.addEventListener('pointercancel', ptEnd);
window.addEventListener('pointermove', function (e) {
  if (touchPts[e.pointerId]) { touchPts[e.pointerId].x = e.clientX; touchPts[e.pointerId].y = e.clientY; }
  if (pinch) { var d = ptDist(); if (d > 0) setFov(pinch.fov * pinch.d / d); return; }
  if (!drag || drag.id !== e.pointerId) return;
  if (mode === 'walk' && !focus) { player.yaw -= (e.clientX - drag.x) * 0.006; player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch - (e.clientY - drag.y) * 0.006)); }
  drag.x = e.clientX; drag.y = e.clientY;
});
window.addEventListener('pointerup', function (e) {
  if (!drag || drag.id !== e.pointerId) return;
  var moved = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy), dt = performance.now() - drag.t; drag = null;
  if (moved < 8 && dt < 500) pick(e.clientX, e.clientY);
});
var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(px, py) {
  var r = canvas.getBoundingClientRect(); ndc.set((px - r.left) / r.width * 2 - 1, -(py - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
  if (setPosMode) { var hf = ray.intersectObject(floor)[0]; if (hf) { setPlayer(hf.point.x, hf.point.z); toggleSetPos(false); toast('已設定你的位置'); } return; }
  if (focus) return;
  if (mode === 'walk' && LT && LT.pickItem) {
    // 小物品不好點：先試點到的位置，再試周圍一圈（約 14 px）
    var ih = LT.pickItem(ray, ITEM_PICK_DIST), off = [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, 10], [10, -10], [-10, -10]];
    for (var oi = 0; !ih && oi < off.length; oi++) { var n2 = new THREE.Vector2((px + off[oi][0] - r.left) / r.width * 2 - 1, -(py + off[oi][1] - r.top) / r.height * 2 + 1); ray.setFromCamera(n2, camera); ih = LT.pickItem(ray, ITEM_PICK_DIST); }
    ray.setFromCamera(ndc, camera);
    if (ih) { startFocus(ih); return; }
  }
  var hits = ray.intersectObjects([tableMesh, labMesh, scrMesh, clothMesh].concat(labelsOn ? [floMesh] : [], LT ? LT.pickables : []), false);
  if (!hits.length) return;
  var h = hits[0], ti;
  if (h.object === tableMesh) ti = h.instanceId; else if (h.object.userData.ti !== undefined) ti = h.object.userData.ti; else ti = h.object.userData.owner[Math.floor(h.faceIndex / 2)];
  if (ti !== undefined) selectTable(TABLES[ti], true);
}

// joystick
var joyEl = document.getElementById('joy'), knob = document.getElementById('knob'), joyId = null;
joyEl.addEventListener('pointerdown', function (e) { joyId = e.pointerId; joyEl.setPointerCapture(e.pointerId); moveJoy(e); e.stopPropagation(); });
joyEl.addEventListener('pointermove', function (e) { if (e.pointerId === joyId) moveJoy(e); });
function endJoy(e) { if (e.pointerId !== joyId) return; joyId = null; joy.x = joy.y = 0; knob.style.transform = 'translate(-50%,-50%)'; }
joyEl.addEventListener('pointerup', endJoy); joyEl.addEventListener('pointercancel', endJoy);
function moveJoy(e) { var r = joyEl.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - r.left - R, dy = e.clientY - r.top - R, d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } joy.x = dx / R; joy.y = dy / R; knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))'; autoWalk = false; }

// ---------- selection / info / navigation ----------
var HL = new THREE.Color(0xffd23f);
function circleTables(ci) { return ci < 0 ? [] : D.circles[ci].codes.map(function (c) { return TBYID[c]; }).filter(Boolean); }
function selectTable(t, fly2) {
  if (selected) circleTables(selected.ci).concat([selected]).forEach(function (s) { tableMesh.setColorAt(s.i, PINK); });
  selected = t; var group = t.ci >= 0 ? circleTables(t.ci) : [t];
  group.forEach(function (s) { tableMesh.setColorAt(s.i, HL); }); tableMesh.instanceColor.needsUpdate = true;
  marker.visible = true; marker.position.set(t.x, 2.6, t.z);
  showInfo(t); if (fly2) flyTo(t.x, t.z, 12); updateHash();
}
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

// v2d: link buttons (icon + label, bordered cells) and embedded preview below
var LINK_ICON = {
  FB: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#1877f2"/><path fill="#fff" d="M13.5 21v-7h2.4l.4-2.9h-2.8V9.3c0-.8.2-1.4 1.4-1.4h1.5V5.3c-.3 0-1.1-.1-2.1-.1-2.1 0-3.6 1.3-3.6 3.7v2.2H8.3V14h2.4v7z"/></svg>',
  X: '<svg viewBox="0 0 24 24"><path fill="#111" d="M17.6 3h3.1l-6.8 7.8L21.9 21h-6.3l-4.9-6.4L5.1 21H2l7.3-8.3L1.7 3H8l4.4 5.9zm-1.1 16.1h1.7L7.1 4.8H5.3z"/></svg>',
  '噗浪': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#cf682f"/><path fill="#fff" d="M8 6.5c-1.6 1.4-2.3 3.4-2.1 5.6.3 3.4 3 5.8 6.2 5.6 3-.2 5.2-2.6 5-5.4-.2-2.4-2.1-4.1-4.3-3.9-1.9.2-3.2 1.7-3 3.4.1 1.4 1.2 2.3 2.4 2.2 1-.1 1.7-.9 1.6-1.8"/></svg>',
  Pixiv: '<svg viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="5" fill="#0096fa"/><path fill="#fff" d="M13.2 6.2c-2.6 0-4.6 1.2-5.6 2.6V6.5H5.4v11.9h2.3v-4.6c.9 1 2.3 1.6 3.9 1.6 3 0 5.2-2.1 5.2-4.7s-1.6-4.5-3.6-4.5zm-.4 7.3c-1.5 0-2.7-1.2-2.7-2.7s1.2-2.7 2.7-2.7 2.6 1.2 2.6 2.7-1.1 2.7-2.6 2.7z"/></svg>',
  IG: '<svg viewBox="0 0 24 24"><defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#f9ce34"/><stop offset=".5" stop-color="#ee2a7b"/><stop offset="1" stop-color="#6228d7"/></linearGradient></defs><rect x="1" y="1" width="22" height="22" rx="6" fill="url(#igg)"/><rect x="5.5" y="5.5" width="13" height="13" rx="4" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="16.2" cy="7.8" r="1.1" fill="#fff"/></svg>',
  Bluesky: '<svg viewBox="0 0 24 24"><path fill="#1185fe" d="M12 10.8C10.9 8.7 7.9 4.7 5.1 2.7 2.4.8 1.4 1.1 1 1.9.6 2.8.5 5.9.7 7.1c.3 2.2 3.3 3 5.6 2.6.1 0 .2 0 .3 0-.1 0-.2 0-.3.1-3.4.5-6.4 1.8-2.5 6.2 4.3 4.5 6 1.2 6.7-1 .7 2.2 2 5.3 6.6 1 3.6-3.6 1.1-5.7-2.3-6.2-.1 0-.2 0-.3-.1.1 0 .2 0 .3 0 2.3.4 5.3-.4 5.6-2.6.2-1.2.1-4.3-.3-5.2-.4-.8-1.4-1.1-4.1.8-2.8 2-5.8 6-6.9 8.1z"/></svg>'
};
var LINK_GENERIC = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
var LINK_SECOND = { '品書': 1, '預告': 1, '預購/通販': 1 };
function linkLabel(l) { return l === 'X' ? 'X TWITTER' : l; }
function linkButtons(L) {
  var rows = [[], []];
  L.forEach(function (l, i) { rows[LINK_SECOND[l[0]] ? 1 : 0].push(i); });
  var h = '<div class="lgrid">';
  rows.forEach(function (r) {
    if (!r.length) return;
    h += '<div class="lrow">';
    r.forEach(function (i) {
      var lab = L[i][0], ic = LINK_ICON[lab] || LINK_GENERIC;
      h += '<button class="lbtn' + (LINK_SECOND[lab] ? ' org' : '') + '" data-li="' + i + '" onclick="BAOUI.showLink(' + i + ')"><span class="lic">' + ic + '</span><span>' + esc(linkLabel(lab)) + '</span></button>';
    });
    h += '</div>';
  });
  return h + '</div>';
}
// returns embed URL if the link can be shown in an iframe, otherwise null (fallback card)
function embedSrc(u) {
  var m;
  if ((m = u.match(/^https?:\/\/(?:www\.|m\.)?facebook\.com\/(.+)/))) {
    var isPost = /\/posts\/|\/videos\/|permalink|story\.php|\/photos?\/|\/share\//.test(u) || /\/reel\//.test(u);
    return 'https://www.facebook.com/plugins/' + (isPost ? 'post' : 'page') + '.php?href=' + encodeURIComponent(u) + (isPost ? '&width=500&show_text=true' : '&width=500&height=600&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=false&tabs=timeline');
  }
  if ((m = u.match(/^https?:\/\/(?:www\.)?instagram\.com\/([^\/?#]+)\/?(?:[?#].*)?$/)) && !/^(p|reel|explore|accounts)$/.test(m[1])) return 'https://www.instagram.com/' + m[1] + '/embed/';
  if ((m = u.match(/^https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/([^\/?#]+)/))) return 'https://www.instagram.com/p/' + m[1] + '/embed/';
  if ((m = u.match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^\/]+\/status\/(\d+)/))) return 'https://platform.twitter.com/embed/Tweet.html?id=' + m[1] + '&dnt=true';
  if (/^https?:\/\/(?:www\.)?plurk\.com\//.test(u)) return u;
  if (/^https?:\/\/(?:www\.)?(?:pixiv\.net|pixiv\.me|bsky\.app|lit\.link|linktr\.ee|linkgoods\.com|driftking\.tw|tohoorin\.com|myacg\.com\.tw|threads\.com|threads\.net|zuikaku\.jp|x20285\.web\.fc2\.com|(?:www\.)?(?:x|twitter)\.com)\//.test(u) || /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\//.test(u)) return null;
  return u; // personal sites / shops: try direct embed
}
var embedCircle = null;
function showEmbed(c, i) {
  embedCircle = c; var box = document.getElementById('embedBox'); if (!box) return;
  var l = c.L[i], u = l[1], src = embedSrc(u);
  Array.prototype.forEach.call(document.querySelectorAll('#info .lbtn'), function (b) { b.classList.toggle('on', +b.dataset.li === i); });
  var open = '<a class="eopen" href="' + esc(u) + '" target="_blank" rel="noopener">在新分頁開啟 ↗</a>';
  if (src) {
    box.innerHTML = '<div class="ehead"><span>' + esc(linkLabel(l[0])) + '</span>' + open + '</div><iframe class="eframe" src="' + esc(src) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"></iframe>';
  } else {
    box.innerHTML = '<div class="ehead"><span>' + esc(linkLabel(l[0])) + '</span>' + open + '</div><div class="efall">' + (c.img ? '<img src="' + c.img + '" alt="">' : '') + '<div>這個網站不允許嵌入顯示，請用新分頁開啟。</div><a class="efbtn" href="' + esc(u) + '" target="_blank" rel="noopener">在新分頁開啟 ' + esc(linkLabel(l[0])) + '</a></div>';
  }
}
function showInfo(t) {
  var c = t.ci >= 0 ? D.circles[t.ci] : null, el = document.getElementById('info'), h = '';
  h += '<button class="x" onclick="BAOUI.closeInfo()">✕</button>';
  if (c) {
    if (c.img) h += '<img class="thumb" src="' + c.img + '" alt="">';
    h += '<div class="bid">' + esc(c.codes.join('、')) + '</div><div class="nm">' + esc(c.n) + '</div>';
    if (c.p) h += '<div class="pn">筆名：' + esc(c.p) + '</div>';
    var tags = [c.t, c.a, c.th].filter(Boolean); if (tags.length) h += '<div class="tags">' + tags.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>';
  } else h += '<div class="bid">' + t.id + '</div><div class="nm">（表單裡沒有這個攤位的資料）</div>';
  h += '<div class="btns"><button onclick="BAOUI.nav()">🧭 帶我去</button><button onclick="BAOUI.walkThere()">🚶 自動走過去</button><button onclick="BAOUI.share()">🔗 分享</button></div>';
  if (c && c.s) h += '<div class="sale">' + esc(c.s) + '</div>';
  if (c && c.L.length) h += linkButtons(c.L) + '<div class="embed" id="embedBox"></div>';
  el.innerHTML = h; el.classList.add('show');
  if (c && c.L.length) showEmbed(c, 0);
}
function navigateTo(tg, quiet) {
  target = tg; var path = astar(player.x, player.z, tg.x, tg.z);
  if (!path) { toast('找不到路線'); return; }
  path[0] = { x: player.x, z: player.z }; drawRoute(path);
  if (!quiet) toast('路線約 ' + Math.round(routeLen) + ' 公尺，步行約 ' + Math.max(1, Math.round(routeLen / 1.0 / 60 * 10) / 10) + ' 分鐘');
}
function targetOfTable(t) { var f = frontPoint(t, 0.95); return { x: f.x, z: f.z, face: t.yaw, name: t.id }; }
window.BAOUI = {
  showLink: function (i) { if (embedCircle) showEmbed(embedCircle, i); },
  closeInfo: function () { document.getElementById('info').classList.remove('show'); },
  nav: function () { if (!selected) return; navigateTo(targetOfTable(selected)); if (mode === 'orbit') flyTo((player.x + selected.x) / 2, (player.z + selected.z) / 2, Math.max(14, routeLen * 0.8)); },
  walkThere: function () { if (!selected) return; navigateTo(targetOfTable(selected), true); if (mode !== 'walk') setMode('walk'); autoWalk = true; autoIdx = 1; BAOUI.closeInfo(); },
  share: function () { updateHash(); var u = location.href; if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('已複製連結'); }, function () { prompt('複製這個連結', u); }); else prompt('複製這個連結', u); },
  place: function (i) { var p = PLACES[i]; selectedPlace(p); }
};
function selectedPlace(p) { document.getElementById('places').classList.remove('show'); marker.visible = true; marker.position.set(p.x, 2.6, p.z); navigateTo({ x: p.x, z: p.z, name: p.name }); flyTo(p.x, p.z, 14); }
function updateHash() { var h = '#p=' + player.x.toFixed(1) + ',' + player.z.toFixed(1); if (selected) h += '&b=' + selected.id; try { history.replaceState(null, '', h); } catch (e) {} }
var toastT = 0; function toast(s) { var t = document.getElementById('toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2600); }
function toggleSetPos(v) { setPosMode = v; document.getElementById('posBtn').classList.toggle('on', v); if (v) toast('點地板或小地圖，設定你現在的位置'); }

// search
var qEl = document.getElementById('q'), resEl = document.getElementById('res');
function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
qEl.addEventListener('input', function () {
  var q = norm(qEl.value), out = []; resEl.innerHTML = ''; if (!q) { resEl.classList.remove('show'); return; }
  var m = q.toUpperCase().match(/^([A-J])0?(\d{1,2})$/);
  if (m) { var t = TBYID[m[1] + pad(+m[2])]; if (t) out.push([t, 3]); }
  D.circles.forEach(function (c, i) {
    var sc = 0; if (norm(c.n).indexOf(q) >= 0 || norm(c.p).indexOf(q) >= 0) sc = 2; else if (norm(c.codes.join(' ')).indexOf(q) >= 0) sc = 1.5; else if (norm(c.s).indexOf(q) >= 0 || norm(c.th).indexOf(q) >= 0) sc = 1;
    if (sc && c.codes[0] && TBYID[c.codes[0]]) out.push([TBYID[c.codes[0]], sc]);
  });
  out.sort(function (a, b) { return b[1] - a[1]; });
  var seen = {};
  out.filter(function (o) { if (seen[o[0].id]) return false; seen[o[0].id] = 1; return true; }).slice(0, 30).forEach(function (o) {
    var t = o[0], c = t.ci >= 0 ? D.circles[t.ci] : null, d = document.createElement('div');
    d.innerHTML = '<b>' + esc(c ? c.codes.join('、') : t.id) + '</b> ' + esc(c ? c.n : '') + (o[1] === 1 ? ' <small>（販售資訊符合）</small>' : '');
    d.onclick = function () { selectTable(t, true); resEl.classList.remove('show'); qEl.blur(); }; resEl.appendChild(d);
  });
  if (!resEl.children.length) resEl.innerHTML = '<div class="none">找不到符合的攤位</div>';
  resEl.classList.add('show');
});
// v2b: 動漫工會 in search results
qEl.addEventListener('input', function () {
  var q = norm(qEl.value); if (!q || norm('動漫工會').indexOf(q) < 0) return;
  var none = resEl.querySelector('.none'); if (none) none.remove();
  var d = document.createElement('div'); d.innerHTML = '<b>設施</b> 動漫工會 <small>（祭壇旁、螺旋梯右側）</small>';
  d.onclick = function () { resEl.classList.remove('show'); qEl.blur(); var p = PLACES.filter(function (x) { return x.name === '動漫工會'; })[0]; if (p) selectedPlace(p); };
  resEl.insertBefore(d, resEl.firstChild); resEl.classList.add('show');
});
document.getElementById('modeBtn').onclick = function () { setMode(mode === 'walk' ? 'orbit' : 'walk'); };
document.getElementById('posBtn').onclick = function () { toggleSetPos(!setPosMode); };
document.getElementById('placeBtn').onclick = function () { document.getElementById('places').classList.toggle('show'); };
PLACES.forEach(function (p) { if (p.name === '動漫工會') { p.x = P(246, 0).x; p.z = P(0, 545).z; } }); // aisle on the west (window) side
document.getElementById('places').innerHTML = PLACES.map(function (p, i) { return '<div onclick="BAOUI.place(' + i + ')">' + p.name + '</div>'; }).join('');
document.getElementById('clearBtn').onclick = function () { drawRoute(null); target = null; autoWalk = false; marker.visible = false; };
document.getElementById('helpBtn').onclick = function () { document.getElementById('help').classList.toggle('show'); };

// ---------- minimap ----------
var mm = document.getElementById('mm'), mctx = mm.getContext('2d'), mmStatic = document.createElement('canvas');
function mmSize() { var r = mm.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2); mm.width = mmStatic.width = Math.round(r.width * dpr); mm.height = mmStatic.height = Math.round(r.height * dpr); drawMMStatic(); }
function m2(x, z) { return [(x - HALL.x0) / (HALL.x1 - HALL.x0) * mm.width, (z - HALL.z0) / (HALL.z1 - HALL.z0) * mm.height]; }
function drawMMStatic() {
  var g = mmStatic.getContext('2d'), W = mm.width, H = mm.height; g.clearRect(0, 0, W, H);
  g.fillStyle = '#f7f3ee'; g.fillRect(0, 0, W, H); g.strokeStyle = '#9ab'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
  function rr(r, col) { var a = m2(r.x0, r.z0), b = m2(r.x1, r.z1); g.fillStyle = col; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); }
  ZONES.forEach(function (z) { rr(z.r, z.c === 0xffe14a ? '#fff2a0' : z.c === 0x7fe3ee ? '#c9f3f7' : '#d8e5fa'); });
  rr(BLOCKS.stairN, '#c9c9c9'); rr(BLOCKS.stairS, '#c9c9c9'); rr(BLOCKS.elev, '#f0a040'); rr(BLOCKS.altar, '#2bc4c4'); rr(BLOCKS.stage, '#f6b8c4'); SOLID.forEach(function (r) { rr(r, '#8a8a8a'); }); (function(){ var a1 = m2(GUILD.x - 0.3, GUILD.z - 0.45), b1 = m2(GUILD.x + 0.3, GUILD.z + 0.45); rr({x0:GUILD.x-0.3,z0:GUILD.z-0.45,x1:GUILD.x+0.3,z1:GUILD.z+0.45}, '#e58aae'); })(); rr(BLOCKS.trash, '#3fa34d');
  var v = m2(VOID.x, VOID.z); g.fillStyle = '#333'; g.beginPath(); g.ellipse(v[0], v[1], VOID.r / (HALL.x1 - HALL.x0) * W, VOID.r / (HALL.z1 - HALL.z0) * H, 0, 0, 7); g.fill();
  TABLES.forEach(function (t) { var a = L2W(t, -0.45, 0.3), b = L2W(t, 0.45, -0.3); rr({ x0: a.x, z0: a.z, x1: b.x, z1: b.z }, '#e58aae'); });
  g.fillStyle = '#c0172b'; g.font = 'bold ' + Math.round(W / 16) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  [['A', 25, 38], ['B', 93, 103], ['C', 205, 103], ['D', 93, 600], ['E', 205, 600], ['F', 18, 990], ['G', 310, 219], ['G', 300, 808], ['H', 565, 38], ['I', 622, 205], ['J', 718, 205]].forEach(function (s) { var p = P(s[1], s[2]), q2 = m2(p.x, p.z); g.fillText(s[0], q2[0], q2[1]); });
}
function drawMM() {
  var W = mm.width, H = mm.height; mctx.clearRect(0, 0, W, H); mctx.drawImage(mmStatic, 0, 0);
  if (route) { mctx.strokeStyle = '#ff6a00'; mctx.lineWidth = Math.max(2, W / 80); mctx.beginPath(); route.forEach(function (p, i) { var q2 = m2(p.x, p.z); if (i) mctx.lineTo(q2[0], q2[1]); else mctx.moveTo(q2[0], q2[1]); }); mctx.stroke(); }
  if (plan) { mctx.strokeStyle = '#7b2ff7'; mctx.lineWidth = Math.max(2, W / 90); mctx.beginPath(); var first = true; plan.legs.forEach(function (lg) { lg.forEach(function (p) { var q3 = m2(p.x, p.z); if (first) { mctx.moveTo(q3[0], q3[1]); first = false; } else mctx.lineTo(q3[0], q3[1]); }); }); mctx.stroke();
    plan.stops.forEach(function (st) { var q3 = m2(st.pt.x, st.pt.z), rr2 = W / 34; mctx.fillStyle = planCur === st.n - 1 ? '#ffb300' : '#7b2ff7'; mctx.beginPath(); mctx.arc(q3[0], q3[1], rr2, 0, 7); mctx.fill(); mctx.fillStyle = planCur === st.n - 1 ? '#222' : '#fff'; mctx.font = 'bold ' + Math.round(rr2 * 1.3) + 'px ' + FONT; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText(String(st.n), q3[0], q3[1]); }); }
  if (selected) { var s = m2(selected.x, selected.z); mctx.fillStyle = '#ffd23f'; mctx.strokeStyle = '#c00'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(s[0], s[1], W / 40, 0, 7); mctx.fill(); mctx.stroke(); }
  var p = m2(player.x, player.z), r = W / 28, a = player.yaw;
  mctx.save(); mctx.translate(p[0], p[1]); mctx.rotate(-a); mctx.fillStyle = '#2f7cf6'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.moveTo(0, -r * 1.6); mctx.lineTo(r, r); mctx.lineTo(0, r * 0.5); mctx.lineTo(-r, r); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
}
mm.addEventListener('pointerdown', function (e) { e.stopPropagation(); var r = mm.getBoundingClientRect(); var x = HALL.x0 + (e.clientX - r.left) / r.width * (HALL.x1 - HALL.x0), z = HALL.z0 + (e.clientY - r.top) / r.height * (HALL.z1 - HALL.z0); setPlayer(x, z); toggleSetPos(false); toast('已設定你的位置'); if (mode === 'orbit') flyTo(player.x, player.z, 16); });

// ---------- loop ----------
function resize() { var w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); mmSize(); }
window.addEventListener('resize', resize);
var clock = new THREE.Clock(), tt = 0;
function tryMove(dx, dz) { if (free(player.x + dx, player.z)) player.x += dx; if (free(player.x, player.z + dz)) player.z += dz; }

// ---------- 步行模式：畫面縮放（只改鏡頭 FOV，不移動鏡頭）與聚焦攤位擺設物品 ----------
var BASE_FOV = 60, FOV_MIN = 20, FOV_MAX = 75, zoomFov = BASE_FOV, ITEM_PICK_DIST = 8;
function zoomText() { return (Math.tan(BASE_FOV * Math.PI / 360) / Math.tan(zoomFov * Math.PI / 360)).toFixed(1) + '×'; }
function setFov(v) {
  zoomFov = Math.max(FOV_MIN, Math.min(FOV_MAX, v));
  camera.fov = zoomFov; camera.updateProjectionMatrix();
  var b = document.getElementById('zReset'); if (b) b.textContent = zoomText();
}
function zoomBy(k) { setFov(zoomFov * k); }
canvas.addEventListener('wheel', function (e) { if (mode !== 'walk') return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
['gesturestart', 'gesturechange'].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
(function () {
  var css = document.createElement('style');
  css.textContent = '#zoomPad{display:none;position:fixed;right:8px;bottom:calc(40px + env(safe-area-inset-bottom) + min(30vw,230px)*42/36);z-index:5;flex-direction:column;gap:6px}' +
    'body[data-mode=walk] #zoomPad{display:flex}#zoomPad button{width:44px;height:40px;font-size:20px;padding:0;border-radius:10px;border:0;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);cursor:pointer}' +
    '#zoomPad #zReset{font-size:12px;font-weight:700}' +
    '#ifocus{display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));width:min(440px,94vw);max-height:62vh;background:rgba(255,255,255,.97);border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.35);z-index:12;padding:10px;flex-direction:column;gap:8px}' +
    '#ifocus.on{display:flex}#ifocus img{width:100%;max-height:44vh;object-fit:contain;background:#f3f3f3;border-radius:10px}#ifocus .row{display:flex;align-items:center;gap:8px}' +
    '#ifocus .nm{flex:1;font-weight:700;font-size:16px;word-break:break-all}#ifocus .pr{color:#c92a2a;font-weight:700;white-space:nowrap}#ifocus .back{font-size:15px;padding:9px 14px;border:0;border-radius:10px;background:#1c3f8c;color:#fff;cursor:pointer}' +
    'body.focusing #joy{opacity:.35;pointer-events:none}';
  document.head.appendChild(css);
  var zp = document.createElement('div'); zp.id = 'zoomPad';
  zp.innerHTML = '<button id="zIn" title="放大畫面" aria-label="放大畫面">＋</button><button id="zReset" title="恢復原本大小" aria-label="恢復原本大小">1.0×</button><button id="zOut" title="縮小畫面" aria-label="縮小畫面">－</button>';
  document.body.appendChild(zp);
  zp.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  document.getElementById('zIn').onclick = function () { zoomBy(1 / 1.2); };
  document.getElementById('zOut').onclick = function () { zoomBy(1.2); };
  document.getElementById('zReset').onclick = function () { setFov(BASE_FOV); toast('已恢復原本大小'); };
  var fp = document.createElement('div'); fp.id = 'ifocus'; fp.setAttribute('role', 'dialog');
  fp.innerHTML = '<img alt="" hidden><div class="row"><span class="nm"></span><span class="pr" hidden></span><button class="back">↩ 返回</button></div>';
  document.body.appendChild(fp);
  fp.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  fp.querySelector('.back').onclick = function () { endFocus(); };
})();
var focus = null, _fq = new THREE.Quaternion(), _fcam = new THREE.PerspectiveCamera();
function startFocus(h) {
  if (focus || mode !== 'walk') return;
  autoWalk = false; joy.x = joy.y = 0;
  var box = new THREE.Box3().setFromObject(h.object), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  var size = Math.max(sz.x, sz.y, sz.z, 0.05);
  var dir = new THREE.Vector3(camera.position.x - c.x, 0, camera.position.z - c.z); if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1); dir.normalize();
  var d = Math.max(0.3, Math.min(1.6, size * 2.2 / Math.tan(zoomFov * Math.PI / 360) * 0.5));
  var to = new THREE.Vector3(c.x + dir.x * d, Math.max(0.3, c.y + d * 0.35), c.z + dir.z * d);
  _fcam.position.copy(to); _fcam.lookAt(c);
  focus = { t: 0, dir: 1, fp: camera.position.clone(), fq: camera.quaternion.clone(), tp: to, tq: _fcam.quaternion.clone() };
  document.body.classList.add('focusing');
  var fp = document.getElementById('ifocus'), img = fp.querySelector('img'), pr = fp.querySelector('.pr');
  if (h.image) { img.hidden = false; img.onerror = function () { var m = /lh3\.googleusercontent\.com\/d\/([\w-]+)/.exec(img.src); if (m && !img._fb) { img._fb = 1; img.src = 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000'; } else img.hidden = true; }; img._fb = 0; img.src = h.image; img.alt = h.name; } else { img.hidden = true; img.removeAttribute('src'); }
  fp.querySelector('.nm').textContent = h.name + (h.item.r18 ? '（R18）' : '');
  if (h.price != null) { pr.hidden = false; pr.textContent = /^\d+(\.\d+)?$/.test(String(h.price)) ? 'NT$ ' + h.price : String(h.price); } else pr.hidden = true;
  fp.classList.add('on');
}
function endFocus(now) {
  if (!focus) return;
  document.getElementById('ifocus').classList.remove('on');
  if (now) { focus = null; document.body.classList.remove('focusing'); return; }
  if (focus.dir === 1) { focus.dir = -1; focus.t = 1; }
}
function stepFocus(dt) {
  focus.t = Math.max(0, Math.min(1, focus.t + focus.dir * dt / 0.6));
  var k = focus.t * focus.t * (3 - 2 * focus.t);
  camera.position.lerpVectors(focus.fp, focus.tp, k);
  _fq.copy(focus.fq).slerp(focus.tq, k); camera.quaternion.copy(_fq);
  if (focus.dir === -1 && focus.t <= 0) { focus = null; document.body.classList.remove('focusing'); camera.position.set(player.x, EYE, player.z); camera.rotation.set(player.pitch, player.yaw, 0); }
}
function loop() {
  var dt = Math.min(clock.getDelta(), 0.05); tt += dt;
  var f = 0, s = 0, turn = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1; if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
  if (keys.ArrowLeft || keys.KeyQ) turn += 1; if (keys.ArrowRight || keys.KeyE) turn -= 1;
  f -= joy.y; s += joy.x;
  if (focus) { f = 0; s = 0; turn = 0; }
  if ((f || s || turn) && mode === 'orbit' && (keys.KeyW || keys.KeyS || keys.ArrowUp || keys.ArrowDown)) setMode('walk');
  if (f || s || turn) autoWalk = false;
  var sp = (keys.ShiftLeft || keys.ShiftRight) ? 3.2 : 1.6;
  player.yaw += turn * 1.8 * dt;
  if (f || s) { var sy = Math.sin(player.yaw), cy = Math.cos(player.yaw); tryMove((-sy * f + cy * s) * sp * dt, (-cy * f - sy * s) * sp * dt); }
  if (autoWalk && route && !focus) {
    var tp = route[autoIdx]; if (!tp) autoWalk = false; else {
      var dx = tp.x - player.x, dz = tp.z - player.z, d = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz), diff = Math.atan2(Math.sin(want - player.yaw), Math.cos(want - player.yaw));
      player.yaw += diff * Math.min(1, dt * 5); player.pitch += (-0.12 - player.pitch) * dt * 3;
      if (Math.abs(diff) < 0.6) { var stp = Math.min(d, 1.5 * dt); player.x += dx / d * stp; player.z += dz / d * stp; }
      if (d < 0.08) { autoIdx++; if (autoIdx >= route.length) { autoWalk = false; if (target && target.face !== undefined) player.yaw = target.face; toast('到了！'); updateHash(); } }
    }
  }
  avatar.position.set(player.x, 0, player.z); avatar.rotation.y = player.yaw;
  if (mode === 'walk' && focus) stepFocus(dt);
  else if (mode === 'walk') { camera.position.set(player.x, EYE, player.z); camera.rotation.set(player.pitch, player.yaw, 0); }
  else {
    if (fly) { fly.t = Math.min(1, fly.t + dt / 0.7); var k = fly.t * fly.t * (3 - 2 * fly.t); orbit.target.lerpVectors(fly.ft, fly.tt, k); camera.position.lerpVectors(fly.fc, fly.tc, k); if (fly.t >= 1) fly = null; }
    orbit.update();
  }
  var showCeil = camera.position.y < WALL_H + 0.3; window.__CEIL.forEach(function (m) { m.visible = showCeil; });
  if (marker.visible) { marker.position.y = 2.7 + Math.sin(tt * 3) * 0.2; marker.rotation.y += dt * 2; }
  arrowTex.offset.y = (arrowTex.offset.y - dt * 0.8 + 1) % 1; planTex.offset.y = (planTex.offset.y - dt * 0.6 + 1) % 1;
  if (LT) LT.tick();
  renderer.render(scene, camera); drawMM();
  requestAnimationFrame(loop);
}

// ---------- 收藏 / 逛場動線 (v2) ----------
var FAVKEY = 'bao7_favs_v1', favs = [], plan = null, planCur = -1;
try { var _fs = JSON.parse(localStorage.getItem(FAVKEY) || 'null'); if (_fs && Array.isArray(_fs.list)) favs = _fs.list.filter(function (k) { return favTablesOf(k).length; }); } catch (e) {}
function favTablesOf(k) {
  if (k[0] === 'c') { var c = D.circles[+k.slice(1)]; if (!c) return []; return c.codes.map(function (x) { return TBYID[x]; }).filter(Boolean); }
  var t = TBYID[k.slice(1)]; return t ? [t] : [];
}
function favKeyOf(t) { return t.ci >= 0 ? 'c' + t.ci : 't' + t.id; }
function isFav(t) { return favs.indexOf(favKeyOf(t)) >= 0; }
function saveFavs() { try { localStorage.setItem(FAVKEY, JSON.stringify({ v: 1, list: favs })); } catch (e) {} }
function favInfo(k) { var ts = favTablesOf(k), c = ts[0] && ts[0].ci >= 0 ? D.circles[ts[0].ci] : null; return { ts: ts, c: c, codes: c ? c.codes.join('、') : ts[0].id, name: c ? c.n : '（表單裡沒有這個攤位的資料）', img: c ? c.img : '' }; }
function toggleFav(t) {
  var k = favKeyOf(t), i = favs.indexOf(k);
  if (i >= 0) { favs.splice(i, 1); toast('已取消收藏'); } else { favs.push(k); toast('已加入收藏 ⭐（共 ' + favs.length + ' 個）'); }
  saveFavs(); favChanged();
}
function favChanged() {
  var b = document.getElementById('favBtn'); if (b) b.innerHTML = '⭐ 收藏' + (favs.length ? '（' + favs.length + '）' : '');
  if (document.getElementById('fav').classList.contains('show')) renderFav();
  if (selected && document.getElementById('info').classList.contains('show')) updateInfoFav();
  refreshResStars();
  if (plan) drawPlan();
}
function updateInfoFav() { var b = document.getElementById('favInfoBtn'); if (!b || !selected) return; var on = isFav(selected); b.textContent = on ? '★ 已收藏' : '☆ 收藏'; b.classList.toggle('on', on); }
// info panel: wrap
var _showInfo0 = showInfo;
showInfo = function (t) {
  _showInfo0(t);
  var bs = document.querySelector('#info .btns');
  if (bs) { var b = document.createElement('button'); b.id = 'favInfoBtn'; b.className = 'favb'; b.onclick = function () { toggleFav(t); }; bs.appendChild(b); }
  updateInfoFav();
};
// search results: add star buttons
function refreshResStars() {
  Array.prototype.forEach.call(resEl.children, function (d) {
    var id = d.dataset.tid; if (!id || !TBYID[id]) return; var s = d.querySelector('.rstar'); if (!s) return;
    var on = isFav(TBYID[id]); s.textContent = on ? '★' : '☆'; s.classList.toggle('on', on);
  });
}
var _resObs = new MutationObserver(function () {
  var q = norm(qEl.value), out = [];
  if (!q) return;
  var m = q.toUpperCase().match(/^([A-J])0?(\d{1,2})$/);
  if (m) { var t0 = TBYID[m[1] + pad(+m[2])]; if (t0) out.push([t0, 3]); }
  D.circles.forEach(function (c) {
    var sc = 0; if (norm(c.n).indexOf(q) >= 0 || norm(c.p).indexOf(q) >= 0) sc = 2; else if (norm(c.codes.join(' ')).indexOf(q) >= 0) sc = 1.5; else if (norm(c.s).indexOf(q) >= 0 || norm(c.th).indexOf(q) >= 0) sc = 1;
    if (sc && c.codes[0] && TBYID[c.codes[0]]) out.push([TBYID[c.codes[0]], sc]);
  });
  out.sort(function (a, b) { return b[1] - a[1]; });
  var seen = {}, list = out.filter(function (o) { if (seen[o[0].id]) return false; seen[o[0].id] = 1; return true; }).slice(0, 30);
  var kids = Array.prototype.filter.call(resEl.children, function (d) { return !d.classList.contains('none'); });
  if (kids.length !== list.length) return;
  kids.forEach(function (d, i) {
    var t = list[i][0]; d.dataset.tid = t.id;
    if (d.querySelector('.rstar')) return;
    d.classList.add('rrow');
    var s = document.createElement('button'); s.className = 'rstar'; s.setAttribute('aria-label', '收藏');
    s.addEventListener('click', function (e) { e.stopPropagation(); toggleFav(t); });
    s.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    d.appendChild(s);
  });
  refreshResStars();
});
_resObs.observe(resEl, { childList: true });

// path distances using existing grid
var distCache = {};
function pathBetween(a, b) { var p = astar(a.x, a.z, b.x, b.z); if (!p) return null; p[0] = { x: a.x, z: a.z }; return p; }
function pathLen(p) { var L = 0; for (var i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return L; }
function entrPt() { return { x: start0.x, z: start0.z }; }
function drawPlan() {
  clearPlanMeshes();
  if (!favs.length) { plan = null; renderPlanBar(); return; }
  var start = { x: player.x, z: player.z }, legs = [], stops = [], total = 0, prev = start, prevT = null;
  favs.forEach(function (k, idx) {
    var ts = favTablesOf(k), best = null;
    ts.forEach(function (t) { var tg = targetOfTable(t), p = pathBetween(prev, tg); if (!p) return; var L = pathLen(p); if (!best || L < best.L) best = { t: t, tg: tg, p: p, L: L }; });
    if (!best) return;
    legs.push(best.p); total += best.L; stops.push({ k: k, t: best.t, pt: best.tg, leg: best.L, n: stops.length + 1, fromStart: idx === 0 || !prevT });
    prev = best.tg; prevT = best.t;
  });
  plan = { legs: legs, stops: stops, total: total };
  if (planCur >= stops.length) planCur = stops.length - 1;
  var pos = [], uv = [], acc = 0, W = 0.22;
  legs.forEach(function (pts) {
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 1e-3) continue;
      var nx = -dz / L * W, nz = dx / L * W, v0 = acc / 0.8, v1 = (acc + L) / 0.8; acc += L;
      var c = [[a.x - nx, a.z - nz, 0, v0], [a.x + nx, a.z + nz, 1, v0], [b.x + nx, b.z + nz, 1, v1], [b.x - nx, b.z - nz, 0, v1]];
      [0, 2, 1, 0, 3, 2].forEach(function (k) { pos.push(c[k][0], 0.03, c[k][1]); uv.push(c[k][2], c[k][3]); });
    }
  });
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  planMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: planTex, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, transparent: true, opacity: 0.95 }));
  planMesh.renderOrder = 1; scene.add(planMesh);
  stops.forEach(function (s) {
    var cur = planCur === s.n - 1;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: numTex(s.n, cur), depthTest: false }));
    sp.position.set(s.pt.x, 2.3, s.pt.z); sp.scale.set(cur ? 1.6 : 1.2, cur ? 1.6 : 1.2, 1); sp.renderOrder = 5; scene.add(sp); planSprites.push(sp);
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 24), new THREE.MeshBasicMaterial({ color: cur ? 0xffb300 : 0x7b2ff7, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(s.pt.x, 0.05, s.pt.z); scene.add(ring); planSprites.push(ring);
  });
  renderPlanBar(); if (document.getElementById('fav').classList.contains('show')) renderFav();
}
var planMesh = null, planSprites = [];
// v2h: purple 逛場路線 chevrons point along travel (toward the next numbered stop)
var planTex = canvasTex(64, 64, function (g, w, h) { g.fillStyle = '#7b2ff7'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(12, 44); g.lineTo(32, 20); g.lineTo(52, 44); g.stroke(); }, true);
var _numTex = {};
function numTex(n, cur) {
  var key = n + (cur ? 'c' : ''); if (_numTex[key]) return _numTex[key];
  return _numTex[key] = canvasTex(128, 128, function (g) {
    g.fillStyle = cur ? '#ffb300' : '#7b2ff7'; g.strokeStyle = '#fff'; g.lineWidth = 8;
    g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); g.stroke();
    g.fillStyle = cur ? '#222' : '#fff'; g.font = 'bold ' + (n > 99 ? 52 : 66) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 68);
  });
}
function clearPlanMeshes() { if (planMesh) { scene.remove(planMesh); planMesh.geometry.dispose(); planMesh = null; } planSprites.forEach(function (s) { scene.remove(s); if (s.geometry) s.geometry.dispose(); }); planSprites = []; }
function clearPlan() { clearPlanMeshes(); plan = null; planCur = -1; renderPlanBar(); }
// auto sort: nearest-neighbour + 2-opt on walking distances from current position
function autoSortFavs() {
  if (favs.length < 2) { toast('至少要收藏 2 個攤位才能排序'); return; }
  var pts = [{ x: player.x, z: player.z }];
  var cand = favs.map(function (k) { return favTablesOf(k).map(targetOfTable); });
  function dm(a, b) { var best = Infinity; (Array.isArray(a) ? a : [a]).forEach(function (p) { (Array.isArray(b) ? b : [b]).forEach(function (q) { var r = pathBetween(p, q); if (r) best = Math.min(best, pathLen(r)); }); }); return best; }
  var n = favs.length, Dm = [];
  for (var i = 0; i < n; i++) { Dm[i] = []; for (var j = 0; j < n; j++) Dm[i][j] = i === j ? 0 : dm(cand[i], cand[j]); }
  var D0 = cand.map(function (c) { return dm(pts[0], c); });
  var used = {}, order = [], cur = -1;
  for (var s = 0; s < n; s++) { var bi = -1, bd = Infinity; for (var k = 0; k < n; k++) { if (used[k]) continue; var d = cur < 0 ? D0[k] : Dm[cur][k]; if (d < bd) { bd = d; bi = k; } } used[bi] = 1; order.push(bi); cur = bi; }
  function cost(o) { var c = D0[o[0]]; for (var i = 1; i < o.length; i++) c += Dm[o[i - 1]][o[i]]; return c; }
  var before = cost(favs.map(function (_, i) { return i; })), improved = true, guard = 0;
  while (improved && guard++ < 60) { improved = false; for (var a = 0; a < n - 1; a++) for (var b = a + 1; b < n; b++) { var o2 = order.slice(0, a).concat(order.slice(a, b + 1).reverse(), order.slice(b + 1)); if (cost(o2) < cost(order) - 0.01) { order = o2; improved = true; } } }
  favs = order.map(function (i) { return favs[i]; }); saveFavs(); planCur = -1; drawPlan();
  toast('已自動排序：約 ' + Math.round(cost(order)) + ' 公尺' + (before > cost(order) + 0.5 ? '（原本約 ' + Math.round(before) + ' 公尺）' : ''));
}
// panel UI
function renderFav() {
  var list = document.getElementById('favList'); list.innerHTML = '';
  document.getElementById('favCount').textContent = favs.length ? '共 ' + favs.length + ' 個' : '';
  if (!favs.length) list.innerHTML = '<div class="fempty">還沒有收藏的攤位。<br>在搜尋結果按 ☆，或點攤位後在資訊卡按「☆ 收藏」。</div>';
  favs.forEach(function (k, i) {
    var f = favInfo(k), d = document.createElement('div'); d.className = 'fitem'; d.dataset.i = i;
    var st = plan && plan.stops[i] ? plan.stops[i] : null;
    d.innerHTML = '<div class="fdrag" title="按住拖曳排序">≡</div><div class="fnum">' + (i + 1) + '</div>' +
      (f.img ? '<img src="' + f.img + '" alt="">' : '<div class="fnoimg"></div>') +
      '<div class="ftxt"><b>' + esc(f.codes) + '</b><span>' + esc(f.name) + '</span>' + (st ? '<small>從' + (i === 0 ? '你的位置' : '上一站') + '約 ' + Math.round(st.leg) + ' 公尺</small>' : '') + '</div>' +
      '<div class="fact"><button data-a="up"' + (i === 0 ? ' disabled' : '') + '>▲</button><button data-a="down"' + (i === favs.length - 1 ? ' disabled' : '') + '>▼</button><button data-a="del">✕</button></div>';
    d.querySelector('.ftxt').onclick = function () { selectTable(f.ts[0], true); };
    d.querySelector('[data-a=up]').onclick = function () { moveFav(i, i - 1); };
    d.querySelector('[data-a=down]').onclick = function () { moveFav(i, i + 1); };
    d.querySelector('[data-a=del]').onclick = function () { favs.splice(i, 1); saveFavs(); if (planCur >= favs.length) planCur = favs.length - 1; favChanged(); };
    list.appendChild(d);
  });
  var sum = document.getElementById('favSum');
  sum.textContent = plan ? '逛場動線：' + plan.stops.length + ' 站，全程約 ' + Math.round(plan.total) + ' 公尺（從你目前的位置出發）' : '';
  document.getElementById('favPlanBtn').textContent = plan ? '🗺️ 更新逛場路線' : '🗺️ 顯示逛場路線';
}
function moveFav(from, to) { if (to < 0 || to >= favs.length || from === to) return; var k = favs.splice(from, 1)[0]; favs.splice(to, 0, k); saveFavs(); planCur = -1; if (plan) drawPlan(); renderFav(); }
// touch / mouse drag reorder via handle
(function () {
  var list = document.getElementById('favList'), dragI = -1, ph = null;
  list.addEventListener('pointerdown', function (e) {
    var h = e.target.closest ? e.target.closest('.fdrag') : null; if (!h) return;
    var it = h.parentNode; dragI = +it.dataset.i; it.classList.add('dragging');
    try { h.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
  });
  list.addEventListener('pointermove', function (e) {
    if (dragI < 0) return; e.preventDefault();
    var items = Array.prototype.slice.call(list.querySelectorAll('.fitem')), target = dragI;
    for (var j = 0; j < items.length; j++) { var r = items[j].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { target = j; break; } if (j === items.length - 1) target = j; }
    items.forEach(function (x, j) { x.classList.toggle('dropbefore', j === target && target !== dragI && target < dragI); x.classList.toggle('dropafter', j === target && target !== dragI && target > dragI); });
    list.dataset.target = target;
    var lr = list.getBoundingClientRect(); if (e.clientY < lr.top + 30) list.scrollTop -= 8; else if (e.clientY > lr.bottom - 30) list.scrollTop += 8;
  });
  function end() { if (dragI < 0) return; var t = +list.dataset.target; list.querySelectorAll('.fitem').forEach(function (x) { x.classList.remove('dragging', 'dropbefore', 'dropafter'); }); var f = dragI; dragI = -1; if (isFinite(t)) moveFav(f, t); else renderFav(); }
  list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
})();
function renderPlanBar() {
  var bar = document.getElementById('planbar');
  if (!plan) { bar.classList.remove('show'); return; }
  bar.classList.add('show');
  var n = plan.stops.length, txt;
  if (planCur < 0) txt = '逛場動線 ' + n + ' 站・全程約 ' + Math.round(plan.total) + ' 公尺';
  else { var s = plan.stops[planCur], f = favInfo(s.k); txt = '第 ' + s.n + '/' + n + ' 站：' + f.codes + ' ' + f.name + '（此段約 ' + Math.round(s.leg) + ' 公尺）'; }
  document.getElementById('planTxt').textContent = txt;
}
function goStop(i, walk) {
  if (!plan) drawPlan(); if (!plan || !plan.stops.length) return;
  planCur = Math.max(0, Math.min(plan.stops.length - 1, i));
  var s = plan.stops[planCur]; drawPlan();
  selectTable(s.t, false);
  navigateTo(targetOfTable(s.t), true);
  if (walk) { if (mode !== 'walk') setMode('walk'); autoWalk = true; autoIdx = 1; BAOUI.closeInfo(); }
  else if (mode === 'orbit') flyTo((player.x + s.t.x) / 2, (player.z + s.t.z) / 2, Math.max(14, routeLen * 0.8));
  renderPlanBar();
}
Object.assign(window.BAOUI, {
  favPanel: function (v) { var el = document.getElementById('fav'); var on = v === undefined ? !el.classList.contains('show') : v; el.classList.toggle('show', on); document.getElementById('favBtn').classList.toggle('on', on); if (on) { BAOUI.closeInfo(); renderFav(); } },
  favPlan: function () { if (!favs.length) { toast('請先收藏想去的攤位'); return; } planCur = -1; drawPlan(); if (mode === 'orbit') { camera.position.set(0, 46, 34); orbit.target.set(0, 0, 0); } toast('已畫出逛場路線，共 ' + plan.stops.length + ' 站'); },
  favAuto: autoSortFavs,
  favClear: function () { if (!favs.length) return; if (!confirm('要清除全部收藏嗎？')) return; favs = []; saveFavs(); clearPlan(); favChanged(); },
  planNext: function () { goStop(planCur + 1, false); },
  planPrev: function () { goStop(Math.max(0, planCur - 1), false); },
  planWalk: function () { goStop(planCur < 0 ? 0 : planCur, true); },
  planClose: function () { clearPlan(); if (document.getElementById('fav').classList.contains('show')) renderFav(); }
});
document.getElementById('favBtn').onclick = function () { BAOUI.favPanel(); };
// redraw plan when the start position changes
var _setPlayer0 = setPlayer;
setPlayer = function (x, z, yaw) { _setPlayer0(x, z, yaw); if (plan) { planCur = -1; drawPlan(); } };

// ---------- published booth layouts + label toggle ----------
var LT = null;
setLabels(labelsOn);
document.getElementById('lblBtn').onclick = function () { setLabels(!labelsOn); toast(labelsOn ? '已顯示攤位名稱與編號' : '已隱藏攤位名稱與編號'); };
try { saveOriginalTables(); } catch (e) { console.warn('saveOriginalTables', e); }
try { LT = initLayouts({ scene: scene, TABLES: TABLES, TBYID: TBYID, hideTable: hideTable, showTable: showTable, focus: function () { return mode === 'walk' ? { x: player.x, z: player.z } : { x: orbit.target.x, z: orbit.target.z }; } }); } catch (e) { console.warn('layouts disabled', e); }

// ---------- start ----------
(function () {
  var h = location.hash.replace('#', ''), qs = {}; h.split('&').forEach(function (kv) { var a = kv.split('='); if (a[0]) qs[a[0]] = decodeURIComponent(a[1] || ''); });
  if (qs.p) { var a = qs.p.split(',').map(Number); if (a.length === 2 && isFinite(a[0])) { var p = nearestFree(a[0], a[1]); player.x = p.x; player.z = p.z; } }
  var p0 = nearestFree(player.x, player.z); player.x = p0.x; player.z = p0.z;
  resize(); setMode(/walk/.test(location.search) ? 'walk' : 'orbit');
  if (!/walk/.test(location.search)) { camera.position.set(0, 46, 34); orbit.target.set(0, 0, 0); orbit.update(); }
  if (qs.b && TBYID[qs.b.toUpperCase()]) { selectTable(TBYID[qs.b.toUpperCase()], true); BAOUI.nav(); }
  document.getElementById('src').textContent = '資料：' + D.src + '，共 ' + D.circles.length + ' 個社團／' + TABLES.length + ' 張桌';
  loop();
})();
window.__BAO = { TABLES: TABLES, player: player, selectTable: selectTable, setMode: setMode, navigateTo: navigateTo, targetOfTable: targetOfTable, camera: camera, orbit: orbit, setPlayer: setPlayer, favs: function(){return favs;}, plan: function(){return plan;}, route: function(){return route;}, astar: astar, inCtrl: inCtrl };
