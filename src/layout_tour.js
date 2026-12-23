// 攤位擺設整合：讀取攤主在攤位資料庫「已公開」的擺設，換掉該攤位原本的桌子與掛軸縮圖
import * as THREE from 'three';
import { makeLayoutBuilder } from './layout_builder.js';
import MAP from './layout_map.json';

// 可設定：攤位資料庫 API 與場次代碼。攤位號 → 攤主ID 的對應在 layout_map.json（由攤位資料庫場次 BA7 產生）
export var LAYOUT_CFG = {
  api: 'https://script.google.com/macros/s/AKfycbz-aO4HjQMeIFYgEjtP5KPTbNE8d7c9ObP9oK5Y_dfh6Mz6xs4GTbMzKIGe2HUbM3Sm/exec',
  event: MAP.event, radius: 16, maxParallel: 2, ttl: 30 * 60 * 1000
};
var CACHE_KEY = 'bao7.layoutPub.v1', AGE_KEY = 'bao7.age18';
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

function resolveDrive(st) { // 與攤位資料庫 layout.html 的 resolveDrive 相同
  function url(id) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1000'; }
  (st.items || []).forEach(function (it) {
    if (!it.img) return;
    ['src', 'cut'].forEach(function (k) { if (it.img[k] && /^drive:/.test(it.img[k])) it.img[k] = url(it.img[k].slice(6)); });
  });
  if (st.table && st.table.clothImg && /^drive:/.test(st.table.clothImg)) st.table.clothImg = url(st.table.clothImg.slice(6));
  return st;
}

// ---------- 示範用假資料（只在 ?layoutDemo=1 出現，不會寫進試算表） ----------
function demoLayouts() {
  function it(o) { o.id = 'demo_' + Math.random().toString(36).slice(2, 8); if (o.rot == null) o.rot = 0; if (o.z == null) o.z = 1; return o; }
  var full = { schema: 'booth-layout/v1', meta: { editor: 'demo' }, table: { preset: 'full', w: 180, d: 60, color: '#2b4c7e' }, items: [
    it({ type: 'backposter', x: 120, y: 72, w: 59.4, h: 8, ht: 84.1, top: 185, color: '#f4a261', label: '示範 新刊海報' }),
    it({ type: 'book', x: 70, y: 128, w: 18.2, h: 25.7, color: '#f6d365', label: '新刊A', qty: 6, price: '150', shopUrl: 'https://example.com/shop' }),
    it({ type: 'book', x: 95, y: 128, w: 18.2, h: 25.7, color: '#a0c4ff', label: '新刊B', qty: 4, price: '免費', shopUrl: 'javascript:alert(1)' }),
    it({ type: 'book', x: 120, y: 128, w: 18.2, h: 25.7, color: '#ffadad', label: 'R18 新刊', qty: 5, r18: true }),
    it({ type: 'tableposter', x: 175, y: 95, w: 29.7, h: 6, ht: 42, top: 62, color: '#adb5bd', label: '價目表' }),
    it({ type: 'acstand', x: 150, y: 125, w: 8, h: 15, color: '#a0e7e5', label: '立牌' }),
    it({ type: 'acstand', x: 162, y: 125, w: 8, h: 15, color: '#cdb4db', label: '立牌' }),
    it({ type: 'cointray', x: 55, y: 95, w: 24, h: 12, color: '#9aa0a8' }),
    it({ type: 'tiered', x: 190, y: 120, w: 30, h: 20, tiers: 3, pitch: 14, color: '#3f3d3c' })
  ] };
  var half = { schema: 'booth-layout/v1', meta: { editor: 'demo' }, table: { preset: 'half', w: 90, d: 60, color: '#7a3e6c' }, items: [
    it({ type: 'wirenet', x: 75, y: 88, w: 45, h: 5, ht: 60, tilt: 10, color: '#2b2b2e' }),
    it({ type: 'book', x: 55, y: 128, w: 18.2, h: 25.7, color: '#ffd6a5', label: '示範本', qty: 3 }),
    it({ type: 'postcard', x: 80, y: 130, w: 10, h: 14.8, color: '#ffd6e0', label: '明信片' }),
    it({ type: 'rack', x: 97, y: 110, w: 25, h: 18, ht: 15, color: '#c7cbd1' }),
    it({ type: 'menu', x: 45, y: 100, w: 21, h: 29.7, color: '#f8f9fa', label: '品項表' })
  ] };
  return [['A01', full], ['B05', half]];
}

export function initLayouts(ctx) {
  var build = makeLayoutBuilder(THREE);
  var DEMO = /[?&]layoutDemo=1/.test(location.search);
  var owners = MAP.owners || {}, byOwner = {};
  Object.keys(owners).forEach(function (b) { if (!ctx.TBYID[b]) return; (byOwner[owners[b]] = byOwner[owners[b]] || []).push(ctx.TBYID[b]); });
  var cache = {}; try { cache = JSON.parse(lsGet(CACHE_KEY) || '{}') || {}; } catch (e) { cache = {}; }
  var applied = {}, pending = {}, failed = {}, inflight = 0, pickables = [], lastTick = 0, ageAsked = false, waitAge = [];
  var age = lsGet(AGE_KEY); // 'y' | 'n' | null

  function hasR18(st) { return (st.items || []).some(function (i) { return i.r18; }); }
  function center(tables) {
    var t0 = tables[0], ok = tables.every(function (t) { return Math.abs(t.yaw - t0.yaw) < 0.01 && Math.hypot(t.x - t0.x, t.z - t0.z) < 2.2; });
    var use = ok ? tables : [t0], x = 0, z = 0; use.forEach(function (t) { x += t.x; z += t.z; });
    return { x: x / use.length, z: z / use.length, yaw: t0.yaw, tables: use };
  }
  // 攤數：優先用場地資料裡該社團的攤位清單 codes（來自攤位整理表單），沒有才數這個攤主的攤位數；桌子一律 90×攤數 × 60 cm
  function boothCount(tables) {
    var D = window.BAO, n = 0;
    tables.forEach(function (t) { var c = D && D.circles && t.ci >= 0 ? D.circles[t.ci] : null; if (c && c.codes && c.codes.length > n) n = c.codes.length; });
    return Math.max(1, n || tables.length);
  }
  function fitTable(st, n) {
    var tb = st.table || (st.table = { preset: 'half', w: 90, d: 60, color: '#3d5a80' });
    var W = 90 * n, Dd = 60, ow = +tb.w || 90, od = +tb.d || 60;
    if (Math.abs(ow - W) < 0.01 && Math.abs(od - Dd) < 0.01) return;
    var dx = (W - ow) / 2, dy = (Dd - od) / 2; // 物品座標以桌面範圍為基準，桌子改尺寸時讓物品相對桌子中心不動
    (st.items || []).forEach(function (it) { if (typeof it.x === 'number') it.x += dx; if (typeof it.y === 'number') it.y += dy; });
    if (tb.clothW == null || Math.abs(tb.clothW - ow) < 0.01) tb.clothW = W;
    if (tb.clothD == null || Math.abs(tb.clothD - od) < 0.01) tb.clothD = Dd;
    tb.w = W; tb.d = Dd;
  }
  function apply(owner, st, demo) {
    var tables = byOwner[owner]; if (!tables || !st) return;
    if (applied[owner]) { ctx.scene.remove(applied[owner].group); }
    var r18 = hasR18(st);
    if (r18 && age === null) { if (waitAge.indexOf(owner) < 0) waitAge.push(owner); askAge(); }
    var c = center(tables), src = resolveDrive(JSON.parse(JSON.stringify(st))), data = JSON.parse(JSON.stringify(src));
    fitTable(data, boothCount(c.tables));
    var res; try { res = build(data, { r18: age === 'y', onAsync: rebuildSoon }); } catch (e) { console.warn('layout build failed', owner, e); return; }
    if (!res) return;
    var g = res.group;
    g.scale.setScalar(0.01); g.position.set(c.x, 0, c.z); g.rotation.y = c.yaw;
    ctx.scene.add(g);
    var pbs = [];
    if (applied[owner] && applied[owner].pbs) applied[owner].pbs.forEach(function (o) { var k = pickables.indexOf(o); if (k >= 0) pickables.splice(k, 1); });
    c.tables.forEach(function (t) {
      ctx.hideTable(t.i);
      var pb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.6).translate(0, 0.4, 0), new THREE.MeshBasicMaterial());
      pb.visible = false; pb.position.set(t.x, 0, t.z); pb.rotation.y = t.yaw; pb.userData.ti = t.i; pb.updateMatrixWorld(); pickables.push(pb); pbs.push(pb);
    });
    applied[owner] = { group: g, st: src, demo: demo, pbs: pbs };
  }
  function save() { lsSet(CACHE_KEY, JSON.stringify(cache)); }
  // 圖片輪廓（依圖片外形）載入完成後，重建已套用的擺設（取代模擬頁的 rebuildItems）
  var rebuildT = 0;
  function rebuildSoon() { clearTimeout(rebuildT); rebuildT = setTimeout(function () { Object.keys(applied).forEach(function (o) { apply(o, applied[o].st, applied[o].demo); }); }, 300); }
  // ---------- 點選擺設物品（聚焦用） ----------
  function driveId(u) { var m = /^drive:([\w-]+)/.exec(u || '') || /lh3\.googleusercontent\.com\/d\/([\w-]+)/.exec(u || '') || /drive\.google\.com\/(?:thumbnail|uc|open)\?(?:[^#]*&)?id=([\w-]+)/.exec(u || ''); return m ? m[1] : null; }
  function itemImage(it) {
    if (!it.img) return '';
    var src = it.img.src || '', id = it.img.srcDriveId || driveId(src);
    if (id) return 'https://lh3.googleusercontent.com/d/' + id + '=w1000';
    return /^(https?:|data:image\/)/.test(src) ? src : '';
  }
  // 通販網址只允許 http:// 或 https:// 開頭的有效網址，其他（例如 javascript:）一律略過
  function safeShopUrl(u) {
    u = String(u == null ? '' : u).trim();
    if (!/^https?:\/\//i.test(u)) return '';
    try { var x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : ''; } catch (e) { return ''; }
  }
  function pickItem(ray, maxDist) {
    var groups = []; Object.keys(applied).forEach(function (o) { var g = applied[o].group; g.children.forEach(function (ch) { if (ch.userData.isItem) groups.push(ch); }); });
    if (!groups.length) return null;
    var hits = ray.intersectObjects(groups, true);
    for (var i = 0; i < hits.length; i++) {
      var h = hits[i], o = h.object; if (o.userData.noPick || o.isSprite) continue;
      if (h.distance > maxDist) return null;
      while (o && !o.userData.isItem) o = o.parent;
      if (!o) continue;
      var it = o.userData.item;
      if (it.r18 && age !== 'y') { askAge(); return null; }
      return { item: it, object: o, name: it.label || build.catName(it.type), price: it.price != null && String(it.price).trim() !== '' ? it.price : null, shopUrl: safeShopUrl(it.shopUrl), image: itemImage(it), distance: h.distance };
    }
    return null;
  }
  function fetchOwner(owner) {
    pending[owner] = 1; inflight++;
    var url = LAYOUT_CFG.api + '?action=layoutPublic&event=' + encodeURIComponent(LAYOUT_CFG.event) + '&ownerId=' + encodeURIComponent(owner) + '&_=' + Date.now(); // cache-buster
    var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) throw new Error('bad');
      var L = j.data && j.data.layout && Array.isArray(j.data.layout.items) ? j.data.layout : null;
      cache[owner] = { t: Date.now(), L: L }; save();
      if (L) apply(owner, L, false); else if (refreshing && applied[owner] && ctx.showTable) removeApplied(owner);
    }).catch(function () { failed[owner] = 1; }).then(function () { clearTimeout(to); inflight--; delete pending[owner]; if (refreshing && refreshLeft) refreshLeft(); });
  }
  // ---------- 🔄 更新場景 ----------
  var refreshing = false, refreshQueue = [], refreshCoolUntil = 0;
  function removeApplied(owner) {
    var a = applied[owner]; if (!a) return;
    ctx.scene.remove(a.group); (a.pbs || []).forEach(function (o) { var k = pickables.indexOf(o); if (k >= 0) pickables.splice(k, 1); });
    if (ctx.showTable) (a.pbs || []).forEach(function (o) { if (o.userData.ti !== undefined) ctx.showTable(o.userData.ti); });
    delete applied[owner];
  }
  function refreshLeft() {
    while (refreshQueue.length && inflight < LAYOUT_CFG.maxParallel) fetchOwner(refreshQueue.shift());
    if (!refreshQueue.length && inflight === 0) { refreshing = false; setRefreshUi('done'); }
  }
  function refresh() {
    if (DEMO) { toastMsg('示範模式的擺設是假資料，不需要更新'); return; }
    if (refreshing) return;
    if (Date.now() < refreshCoolUntil) { toastMsg('請稍等 ' + Math.ceil((refreshCoolUntil - Date.now()) / 1000) + ' 秒再更新'); return; }
    refreshCoolUntil = Date.now() + 10000;
    cache = {}; try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
    failed = {};
    var f = ctx.focus();
    refreshQueue = Object.keys(byOwner).filter(function (o) { return !pending[o] && byOwner[o].some(function (t) { return Math.hypot(t.x - f.x, t.z - f.z) < LAYOUT_CFG.radius; }); });
    refreshing = true; setRefreshUi('busy');
    refreshQueue.slice().forEach(function () {});
    if (!refreshQueue.length && inflight === 0) { refreshing = false; setRefreshUi('done'); return; }
    refreshLeft();
  }
  // 只讀附近的攤位，最多同時 2 個請求；結果快取 30 分鐘，失敗就安靜維持原本的顯示
  function tick() {
    var now = performance.now(); if (now - lastTick < 800) return; lastTick = now;
    if (DEMO || inflight >= LAYOUT_CFG.maxParallel || !LAYOUT_CFG.api) return;
    var f = ctx.focus(), best = null, bd = 1e9;
    for (var o in byOwner) {
      if (pending[o] || failed[o]) continue;
      var c = cache[o]; if (c && Date.now() - c.t < LAYOUT_CFG.ttl) continue;
      var t = byOwner[o][0], d = Math.hypot(t.x - f.x, t.z - f.z);
      if (d < LAYOUT_CFG.radius && d < bd) { bd = d; best = o; }
    }
    if (best) fetchOwner(best);
  }

  // ---------- 年齡確認（頁面內視窗，不用 confirm()，嵌入 Google 協作平台也能用） ----------
  function askAge() {
    if (ageAsked) return;
    var pg = document.getElementById('pilotGate'); if (pg && pg.classList.contains('show')) { setTimeout(askAge, 400); return; } // 試行版說明視窗開著時先等它關閉，避免重疊
    ageAsked = true;
    var css = document.createElement('style');
    css.textContent = '#ageGate{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}#ageGate .box{background:#fff;border-radius:14px;max-width:360px;width:100%;padding:18px;font-size:15px;line-height:1.6;box-shadow:0 8px 30px rgba(0,0,0,.3)}#ageGate h3{margin:0 0 8px;font-size:18px}#ageGate .row{display:flex;gap:8px;margin-top:14px}#ageGate button{flex:1;min-height:46px;font-size:16px;border:0;border-radius:10px;font-weight:700;cursor:pointer}#ageGate .y{background:#d6336c;color:#fff}#ageGate .n{background:#eee;color:#222}';
    document.head.appendChild(css);
    var el = document.createElement('div'); el.id = 'ageGate';
    el.innerHTML = '<div class="box" role="dialog" aria-modal="true"><h3>🔞 年齡確認</h3>附近有攤位的擺設包含 R18 物品。你已經滿 18 歲了嗎？<br><small style="color:#666">選「未滿 18 歲」會隱藏 R18 物品。這個選擇會記在這台裝置。</small><div class="row"><button class="n" type="button">未滿 18 歲</button><button class="y" type="button">已滿 18 歲</button></div></div>';
    document.body.appendChild(el);
    function done(v) { age = v; lsSet(AGE_KEY, v); el.remove(); var list = waitAge.slice(); waitAge = []; list.forEach(function (o) { if (applied[o]) apply(o, applied[o].st, applied[o].demo); }); }
    el.querySelector('.y').onclick = function () { done('y'); };
    el.querySelector('.n').onclick = function () { done('n'); };
  }

  // ---------- 🔄 更新場景按鈕 ----------
  var refreshBtn = null, toastEl = null, toastTimer = 0;
  function toastMsg(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(70px + env(safe-area-inset-top));z-index:40;background:rgba(0,0,0,.78);color:#fff;font-size:14px;font-weight:700;padding:7px 14px;border-radius:999px;pointer-events:none;opacity:0;transition:opacity .25s'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.style.opacity = '1'; clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.style.opacity = '0'; }, 1800);
  }
  function setRefreshUi(state) {
    if (!refreshBtn) return;
    if (state === 'busy') { refreshBtn.disabled = true; refreshBtn.innerHTML = '<span class="lspin"></span> 更新中'; }
    else { refreshBtn.innerHTML = '🔄 更新場景'; if (state === 'done') toastMsg('已更新'); setTimeout(function () { if (!refreshing && refreshBtn) refreshBtn.disabled = false; }, 10000); }
  }
  (function () {
    var css = document.createElement('style');
    css.textContent = '#layoutRefreshBtn:disabled{opacity:.6;cursor:default}.lspin{display:inline-block;width:12px;height:12px;border:2px solid #999;border-top-color:#1c3f8c;border-radius:50%;vertical-align:-2px;animation:lspin .8s linear infinite}@keyframes lspin{to{transform:rotate(360deg)}}';
    document.head.appendChild(css);
    var host = document.getElementById('btns'); if (!host) return;
    refreshBtn = document.createElement('button'); refreshBtn.className = 'btn'; refreshBtn.id = 'layoutRefreshBtn';
    refreshBtn.textContent = '🔄 更新場景'; refreshBtn.title = '清除擺設快取，重新讀取附近攤位已公開的擺設';
    var lbl = document.getElementById('lblBtn'); if (lbl && lbl.parentNode === host) host.insertBefore(refreshBtn, lbl.nextSibling); else host.appendChild(refreshBtn);
    refreshBtn.onclick = function () { refresh(); };
  })();
  // 已快取的公開擺設先直接套用（不發請求）
  if (DEMO) {
    var bar = document.createElement('div');
    bar.textContent = '示範模式：A01–A02、B05 的攤位擺設是假資料，只用來展示效果';
    bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom));z-index:30;background:#d6336c;color:#fff;font-size:13px;font-weight:700;padding:6px 12px;border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,.25);pointer-events:none;max-width:92vw;text-align:center';
    document.body.appendChild(bar);
    demoLayouts().forEach(function (p) { var o = owners[p[0]]; if (o) apply(o, p[1], true); });
  } else {
    Object.keys(cache).forEach(function (o) { var c = cache[o]; if (c && c.L && byOwner[o]) apply(o, c.L, false); });
  }
  return { tick: tick, pickables: pickables, applied: applied, pickItem: pickItem, refresh: refresh };
}
