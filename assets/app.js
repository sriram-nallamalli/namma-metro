/* Namma Metro, measured: map engine and ride planner. Plain JavaScript, no build step. */
(function () {
  'use strict';
  var RAW = window.NM_DATA;
  var C = { Purple: '#A952A0', Green: '#58BA4B', Yellow: '#F8D730', Pink: '#E0479E', Blue: '#2B74C7' };
  var KN = { Purple: 'ನೇರಳೆ', Green: 'ಹಸಿರು', Yellow: 'ಹಳದಿ', Pink: 'ಗುಲಾಬಿ' };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var VW = RAW.VW, VH = RAW.VH;

  // ---------- data ----------
  var byId = {}, adj = {}, pts = [];
  RAW.S.forEach(function (s) {
    byId[s[0]] = { id: s[0], en: s[1], short: s[2], kn: s[3], knShort: s[4], x: s[5], y: s[6], lines: s[7], ug: s[8] === 1, opened: s[9], lat: s[10], lon: s[11] };
  });
  RAW.E.forEach(function (e) {
    var o = { line: e[2], km: e[3], d: e[4], ug: e[5] === 1, t: e[6] };
    (adj[e[0]] = adj[e[0]] || []).push(Object.assign({ to: e[1] }, o));
    (adj[e[1]] = adj[e[1]] || []).push(Object.assign({ to: e[0] }, o));
  });
  for (var i = 0; i < RAW.P.length; i += 2) pts.push([RAW.P[i], RAW.P[i + 1]]);
  // Station order along each line, so a ride can name its direction ("towards Whitefield") the way platform signs do.
  var ORDER = {};
  (function () {
    var nb = {};
    RAW.E.forEach(function (e) { var g = nb[e[2]] = nb[e[2]] || {}; (g[e[0]] = g[e[0]] || []).push(e[1]); (g[e[1]] = g[e[1]] || []).push(e[0]); });
    Object.keys(nb).forEach(function (L) {
      var g = nb[L], ends = Object.keys(g).filter(function (k) { return g[k].length === 1; });
      if (ends.length !== 2) return;
      var pos = {}, prev = null, cur = ends[0], n = 0;
      while (cur && !(cur in pos)) { pos[cur] = n++; var nx = g[cur].filter(function (k) { return k !== prev; })[0]; prev = cur; cur = nx; }
      ORDER[L] = { pos: pos, ends: ends };
    });
  })();
  // A few points along each line, so the map can name each line where it runs (colour alone fails for some colour-blind riders: Purple and Pink look alike with protanopia).
  var LMID = {};
  RAW.E.forEach(function (e) {
    var n = (e[4].match(/-?[\d.]+/g) || []).map(Number); if (n.length < 4) return;
    var k = Math.floor(n.length / 4) * 2;
    (LMID[e[2]] = LMID[e[2]] || []).push([n[k], n[k + 1]]);
  });
  // Metres per map unit, fitted from the stations' coordinates, so the card can say how far a railway or bus station is.
  var MPU = (function () {
    var ids = Object.keys(byId), n = ids.length, mx = 0, mo = 0, my = 0, ma = 0, sxl = 0, sll = 0;
    ids.forEach(function (k) { var t = byId[k]; mx += t.x / n; mo += t.lon / n; my += t.y / n; ma += t.lat / n; });
    ids.forEach(function (k) { var t = byId[k]; sxl += (t.x - mx) * (t.lon - mo); sll += (t.lon - mo) * (t.lon - mo); });
    return 111320 * Math.cos(ma * Math.PI / 180) / (sxl / sll);
  })();
  function nearbyHtml(t) {
    var near = (RAW.Q || []).filter(function (q) { return q.t === 'rail' || q.t === 'bus'; })
      .map(function (q) { return { q: q, m: Math.hypot(q.x - t.x, q.y - t.y) * MPU }; })
      .filter(function (x) { return x.m <= 700; }).sort(function (a, b) { return a.m - b.m; });
    if (!near.length) return '';
    return '<p class="sect">Trains and buses nearby</p><ul>' + near.map(function (x) {
      var kind = x.q.t === 'rail' ? ' railway station' : /bus station$/i.test(x.q.en) ? '' : ' bus station', name = S.lang === 'kn' && x.q.kn ? '<span lang="kn">' + esc(x.q.kn) + '</span>' : esc(x.q.en);
      return '<li>' + name + kind + ', ' + (x.m < 150 ? 'next to this station' : 'about ' + Math.round(x.m / 100) * 100 + ' m away') + '</li>';
    }).join('') + '</ul><p class="fn">Distances are in a straight line. The walk can be longer.</p>';
  }
  function towards(line, a, b) { var o = ORDER[line]; if (!o || !(a in o.pos) || !(b in o.pos)) return null; return o.pos[b] > o.pos[a] ? o.ends[1] : o.ends[0]; }
  // Last train from station a on this line that still reaches station b, in minutes after midnight.
  function lastDep(day, a, line, b) {
    var o = ORDER[line], f = RAW.FL && RAW.FL[a] && RAW.FL[a][day]; if (!o || !f) return null;
    var pa = o.pos[a], pb = o.pos[b], best = null;
    f.forEach(function (r) {
      if (r[0] !== line || !(r[1] in o.pos)) return;
      var pd = o.pos[r[1]];
      if ((pd - pa) * (pb - pa) > 0 && Math.abs(pd - pa) >= Math.abs(pb - pa) && (best === null || r[3] > best)) best = r[3];
    });
    return best;
  }
  // Latest time to leave the first station and still make every connection, working back from the final leg.
  function lastLeave(legs, day) {
    var need = Infinity, exact = true;
    for (var j = legs.length - 1; j >= 0; j--) {
      var L = legs[j], ld = lastDep(day, L.a, L.line, L.b);
      if (ld === null || L.secs === null) return null;
      var dep = Math.min(ld, need - L.secs / 60);
      if (j === 0) exact = dep === ld;
      need = dep - 2;
    }
    return { t: Math.floor(dep), exact: exact };
  }
  var all = (function () {
    var xs = [], ys = [];
    Object.keys(byId).forEach(function (k) { xs.push(byId[k].x); ys.push(byId[k].y); });
    return [Math.min.apply(null, xs) - 30, Math.min.apply(null, ys) - 30, Math.max.apply(null, xs) + 30, Math.max.apply(null, ys) + 30];
  })();
  var TERMINALS = { whitefield: 1, challaghatta: 1, madavara: 1, 'silk-institute': 1, bommasandra: 1, 'kalena-agrahara': 1, 's-g-palya': 1 };
  var PRESETS = [
    { label: 'Longest ride', a: 'whitefield', b: 'bommasandra', dot: '#2B1840' },
    { label: 'Purple', a: 'whitefield', b: 'challaghatta', dot: C.Purple },
    { label: 'Green', a: 'madavara', b: 'silk-institute', dot: C.Green },
    { label: 'Yellow', a: 'rv-road', b: 'bommasandra', dot: C.Yellow },
    { label: 'Pink', a: 'kalena-agrahara', b: 's-g-palya', dot: C.Pink }
  ];

  function route(a, b) {
    if (a === b) return [];
    var prev = {}; prev[a] = null; var q = [a];
    while (q.length) {
      var u = q.shift();
      (adj[u] || []).forEach(function (n) { if (!(n.to in prev)) { prev[n.to] = Object.assign({ from: u }, n); q.push(n.to); } });
    }
    var steps = [], v = b;
    while (prev[v]) { var p = prev[v]; steps.unshift({ a: p.from, b: v, line: p.line, km: p.km, d: p.d, ug: p.ug, t: p.t }); v = p.from; }
    return steps;
  }
  function fare(n) {
    if (n === 0) return 0;
    var slabs = [[2, 10], [4, 20], [6, 30], [8, 40], [10, 50], [15, 60], [20, 70], [25, 80]];
    for (var j = 0; j < slabs.length; j++) if (n <= slabs[j][0]) return slabs[j][1];
    return 90;
  }
  function clock(m) { var h = Math.floor(m / 60) % 24, mi = m % 60; var ap = h < 12 ? 'am' : 'pm'; var hh = h % 12 || 12; return hh + ':' + (mi < 10 ? '0' : '') + mi + ' ' + ap; }
  var BANDS = [[15, '#100F0F', '#fff'], [30, '#403E3C', '#fff'], [45, '#6F6E69', '#fff'], [60, '#B7B5AC', '#100F0F'], [Infinity, '#E6E4D9', '#100F0F']];
  function band(min) { for (var j = 0; j < BANDS.length; j++) if (min <= BANDS[j][0]) return BANDS[j]; return BANDS[BANDS.length - 1]; }
  function timesFrom(o, hi) {
    var T = {}; T[o] = { s: 0, line: null }; var q = [o];
    while (q.length) {
      var u = q.shift();
      (adj[u] || []).forEach(function (n) {
        if (n.to in T) return;
        var add = n.t;
        if (T[u].line === null) add += RAW.H[n.line][hi] / 2 * 60;
        else if (T[u].line !== n.line) add += (RAW.H[n.line][hi] / 2 + 1.5) * 60;
        T[n.to] = { s: T[u].s + add, line: n.line }; q.push(n.to);
      });
    }
    var out = {}; Object.keys(T).forEach(function (k) { out[k] = Math.round(T[k].s / 60); }); return out;
  }
  var TT = null;
  function fmtMin(m) { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
  function fmtDate(d) {
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var p = d.split('-'); return parseInt(p[2], 10) + ' ' + M[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(v) { return v.toFixed(2).replace(/\.00$/, ''); }

  // ---------- state ----------
  // Station names start in Kannada when the phone or browser is set to Kannada; the switch still changes them.
  var S = { from: 'whitefield', to: 'bommasandra', lang: [].slice.call(navigator.languages || [navigator.language || '']).some(function (l) { return /^kn(-|$)/i.test(l); }) ? 'kn' : 'en', period: 'peak', sel: null, v: { s: 0.5, x: 0, y: 0 }, cw: 0, ch: 0, layers: { fut: true, poi: true, roads: true }, tmap: null, full: false };
  (function readHash() {
    var m = /from=([\w-]+).*to=([\w-]+)/.exec(location.hash || '');
    if (m && byId[m[1]] && byId[m[2]]) { S.from = m[1]; S.to = m[2]; }
  })();

  // ---------- elements ----------
  var $ = function (id) { return document.getElementById(id); };
  var box = $('mapbox'), layer = $('maplayer');
  var gBase = $('g-base'), gRoute = $('g-route'), gStations = $('g-stations'), gLabels = $('g-labels'), gFut = $('g-fut'), gPoi = $('g-poi');

  // ---------- viewport ----------
  function limits() {
    var fit = Math.min(S.cw / (all[2] - all[0]), S.ch / (all[3] - all[1]));
    return { min: fit * 0.85, max: fit * 7 };
  }
  function clampV(v) {
    var L = limits(); var s = Math.max(L.min, Math.min(L.max, v.s));
    var w = VW * s, h = VH * s, m = 80;
    var x = w <= S.cw ? (S.cw - w) / 2 : Math.min(m, Math.max(S.cw - w - m, v.x));
    var y = h <= S.ch ? (S.ch - h) / 2 : Math.min(m, Math.max(S.ch - h - m, v.y));
    return { s: s, x: x, y: y };
  }
  function fitV(b, pad) {
    var p = pad || 48; var L = limits();
    // keep the fitted area clear of the zoom buttons on the right, so end names aren't drawn under them;
    // on a narrow map the side margins shrink to pay for it, so the ride isn't drawn any smaller
    var cr = 56, ph = S.cw < 520 ? 20 : p;
    var s = Math.min((S.cw - 2 * ph - cr) / Math.max(40, b[2] - b[0]), (S.ch - 2 * p) / Math.max(40, b[3] - b[1]));
    s = Math.max(L.min, Math.min(L.max, s));
    return clampV({ s: s, x: (S.cw - cr) / 2 - s * (b[0] + b[2]) / 2, y: S.ch / 2 - s * (b[1] + b[3]) / 2 });
  }
  function routeBox(a, b) {
    var st = route(a, b); var ids = st.length ? [st[0].a].concat(st.map(function (x) { return x.b; })) : [a];
    var xs = ids.map(function (k) { return byId[k].x; }), ys = ids.map(function (k) { return byId[k].y; });
    return [Math.min.apply(null, xs) - 20, Math.min.apply(null, ys) - 20, Math.max.apply(null, xs) + 20, Math.max.apply(null, ys) + 20];
  }
  function setTransform(v, animate) {
    layer.style.transition = animate ? 'transform 480ms cubic-bezier(.2,.7,.2,1)' : 'none';
    layer.style.transform = 'translate(' + v.x + 'px,' + v.y + 'px) scale(' + v.s + ')';
  }
  var live = null;
  function commit(v, animate) { live = null; S.v = v; setTransform(v, animate); drawScaled(); drawLabels(); }
  function cur() { return live || S.v; }
  function zoomAt(px, py, f, animate) {
    var v = cur(); var L = limits(); var s = Math.max(L.min, Math.min(L.max, v.s * f));
    var nv = clampV({ s: s, x: px - (px - v.x) * s / v.s, y: py - (py - v.y) * s / v.s });
    if (animate) commit(nv, true); else { live = nv; setTransform(nv, false); }
  }

  // ---------- drawing ----------
  function el(tag, attrs) { var n = document.createElementNS(SVGNS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function dotR(id) { if (S.tmap) return id === S.tmap ? 8 : 5; return (id === S.from || id === S.to) ? 7 : byId[id].lines.length > 1 ? 5.5 : 3.4; }
  var onRoute = {}, changeIds = {}, steps = [];

  function drawRoute() {
    TT = S.tmap ? timesFrom(S.tmap, S.period === 'peak' ? 0 : 1) : null;
    steps = S.tmap ? [] : route(S.from, S.to);
    onRoute = {}; changeIds = {};
    if (!S.tmap) { onRoute[S.from] = true; onRoute[S.to] = true; } else onRoute[S.tmap] = true;
    steps.forEach(function (x, k) { onRoute[x.a] = true; onRoute[x.b] = true; if (k > 0 && steps[k - 1].line !== x.line) changeIds[x.a] = true; });
    gRoute.textContent = '';
    var casing = el('g', { stroke: '#FFFFFF', 'data-w': '10' }), colour = el('g', { 'data-w': '6' }), ug = el('g', { stroke: '#FFFFFF', 'data-w': '2', 'data-dash': '5 4' });
    steps.forEach(function (x) {
      casing.appendChild(el('path', { d: x.d }));
      colour.appendChild(el('path', { d: x.d, stroke: C[x.line] }));
      if (x.ug) ug.appendChild(el('path', { d: x.d }));
    });
    gRoute.appendChild(casing); gRoute.appendChild(colour); gRoute.appendChild(ug);
    gStations.textContent = '';
    Object.keys(byId).forEach(function (id) {
      var t = byId[id];
      var fill = S.sel === id ? '#2B1840' : '#FFFFFF', op = onRoute[id] ? 1 : 0.7;
      if (TT) { fill = id === S.tmap ? '#FFFFFF' : band(TT[id])[1]; op = 1; }
      var c = el('circle', { cx: t.x, cy: t.y, fill: fill, stroke: '#100F0F', opacity: op, 'data-id': id, tabindex: '-1' });
      var ti = el('title', {}); ti.textContent = t.en + (TT ? ', ' + TT[id] + ' min' : ''); c.appendChild(ti);
      gStations.appendChild(c);
    });
  }
  var ICON = {
    rail: '<rect x="-7.5" y="-7.5" width="15" height="15" rx="3.5" fill="#3D4A5C"/><rect x="-3.6" y="-4.8" width="7.2" height="6.6" rx="1.6" fill="#fff"/><rect x="-2.4" y="-3.6" width="4.8" height="2.2" rx=".5" fill="#3D4A5C"/><path d="M-2.6 2.2 L-4 4.6 M2.6 2.2 L4 4.6" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>',
    bus: '<rect x="-7.5" y="-7.5" width="15" height="15" rx="3.5" fill="#3F6B5A"/><rect x="-4" y="-4.9" width="8" height="8" rx="1.6" fill="#fff"/><rect x="-2.9" y="-3.8" width="5.8" height="2.6" rx=".4" fill="#3F6B5A"/><circle cx="-2.1" cy="1.2" r=".8" fill="#3F6B5A"/><circle cx="2.1" cy="1.2" r=".8" fill="#3F6B5A"/><path d="M-2.6 3.1v1.5M2.6 3.1v1.5" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>',
    air: '<circle r="8" fill="#3D4A5C"/><path d="M0 -5.2 L1 -1.2 L5 0.9 L5 2 L1 1.1 L0.8 3.4 L2 4.4 L2 5 L0 4.4 L-2 5 L-2 4.4 L-0.8 3.4 L-1 1.1 L-5 2 L-5 0.9 L-1 -1.2 Z" fill="#fff"/>',
    mark: '<rect x="-3.6" y="-3.6" width="7.2" height="7.2" transform="rotate(45)" fill="#7C7387" stroke="#fff" stroke-width="1.4"/>'
  };
  var FUT = RAW.F || [], POI = RAW.Q || [], ROADS = RAW.R || [], AIR = RAW.A;
  function drawStatic() {
    var h = '';
    FUT.forEach(function (f) {
      h += '<path d="' + f.d + '" stroke="#FFFFFF" data-w="5.5"/>';
      h += '<path d="' + f.d + '" stroke="' + C[f.line] + '" stroke-opacity=".9" data-w="3" data-dash="5 3.5"/>';
    });
    FUT.forEach(function (f) {
      f.st.forEach(function (t) { h += '<circle cx="' + t.x + '" cy="' + t.y + '" fill="#FFFFFF" stroke="' + C[f.line] + '" data-r="2.8" data-sw="1.5"><title>' + esc(t.en) + ' (being built)</title></circle>'; });
    });
    if (AIR) h += '<g class="k" data-px="' + AIR.x + ' ' + AIR.y + '">' + ICON.air + '<title>Kempegowda International Airport, about ' + AIR.km + ' km further north along the Blue Line</title></g>';
    gFut.innerHTML = h;
    gPoi.innerHTML = POI.map(function (p) { return '<g class="k" data-px="' + p.x + ' ' + p.y + '">' + ICON[p.t] + '<title>' + esc(p.en) + '</title></g>'; }).join('');
    applyLayers();
  }
  function applyLayers() {
    gFut.style.display = S.layers.fut ? '' : 'none';
    gPoi.style.display = S.layers.poi ? '' : 'none';
    ['fut', 'poi', 'roads'].forEach(function (k) { var b = $('ly-' + k); if (b) { b.setAttribute('aria-pressed', S.layers[k]); b.className = S.layers[k] ? 'on' : ''; } });
  }
  function drawScaled() {
    var s = S.v.s;
    [gFut, gBase, gRoute].forEach(function (g) {
      g.querySelectorAll('[data-w]').forEach(function (n) {
        n.setAttribute('stroke-width', parseFloat(n.getAttribute('data-w')) / s);
        var d = n.getAttribute('data-dash'); if (d) n.setAttribute('stroke-dasharray', d.split(' ').map(function (z) { return parseFloat(z) / s; }).join(' '));
      });
    });
    var showFut = s >= 0.6;
    gFut.querySelectorAll('[data-r]').forEach(function (c) { c.style.display = showFut ? '' : 'none'; c.setAttribute('r', parseFloat(c.getAttribute('data-r')) / s); c.setAttribute('stroke-width', parseFloat(c.getAttribute('data-sw')) / s); });
    var k = Math.max(0.75, Math.min(1, 0.55 + s * 0.35));
    document.querySelectorAll('#mapsvg [data-px]').forEach(function (n) { n.setAttribute('transform', 'translate(' + n.getAttribute('data-px') + ') scale(' + (k / s) + ')'); });
    gStations.querySelectorAll('circle').forEach(function (c) {
      var id = c.getAttribute('data-id'); var end = S.tmap ? id === S.tmap : (id === S.from || id === S.to); var ix = byId[id].lines.length > 1;
      c.setAttribute('r', dotR(id) / s); c.setAttribute('stroke-width', (end ? 3 : ix ? 2.2 : 1.4) / s);
    });
  }
  // width of a label in screen pixels: measured with the real font where the browser can, estimated where it can't
  var mctx = null, mcache = {};
  function textW(t, fs, wt, font, guess) {
    if (!t) return 0;
    var k = wt + '|' + font + '|' + t;
    if (mcache[k] == null) {
      if (mctx === null) { try { mctx = typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(1, 1).getContext('2d') || false; } catch (e) { mctx = false; } }
      var m = mctx ? (mctx.font = wt + ' 100px ' + font, mctx.measureText(t).width / 100) : 0;
      mcache[k] = m > 0 ? m : t.length * guess;
    }
    return mcache[k] * fs;
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { mcache = {}; if (S.cw) drawLabels(); });

  function drawLabels() {
    var s = S.v.s, v = S.v;
    var ux0 = -v.x / s, uy0 = -v.y / s, ux1 = (S.cw - v.x) / s, uy1 = (S.ch - v.y) / s;
    var px = function (n) { return n / s; };
    var boxes = [];
    var hit = function (b) { for (var k = 0; k < boxes.length; k++) { var o = boxes[k]; if (!(b[2] <= o[0] || o[2] <= b[0] || b[3] <= o[1] || o[3] <= b[1])) return true; } return false; };
    var lineHits = function (b) { var n = 0, m = px(1.5); for (var k = 0; k < pts.length; k++) { var p = pts[k]; if (p[0] > b[0] - m && p[0] < b[2] + m && p[1] > b[1] - m && p[1] < b[3] + m) { n++; if (n > 4) break; } } return n; };
    var br = box.getBoundingClientRect();
    ['legend', 'card', 'layers', 'ctrls', 'attr'].forEach(function (id) {
      var n = $(id); if (!n || n.hidden) return; var r = n.getBoundingClientRect(); if (!r.width) return;
      boxes.push([ux0 + px(r.left - br.left - 6), uy0 + px(r.top - br.top - 6), ux0 + px(r.right - br.left + 6), uy0 + px(r.bottom - br.top + 6)]);
    });
    var vis = Object.keys(byId).map(function (k) { return byId[k]; }).filter(function (t) { return t.x > ux0 - 5 && t.x < ux1 + 5 && t.y > uy0 - 5 && t.y < uy1 + 5; });
    vis.forEach(function (t) { var r = px(dotR(t.id) + 1.5); boxes.push([t.x - r, t.y - r, t.x + r, t.y + r]); });
    var rank = function (t) { if (S.tmap) return t.id === S.tmap ? 0 : TERMINALS[t.id] ? 2 : t.lines.length > 1 ? 3 : 5; return (t.id === S.from || t.id === S.to) ? 0 : changeIds[t.id] ? 1 : TERMINALS[t.id] ? 2 : t.lines.length > 1 ? 3 : onRoute[t.id] ? 4 : 5; };
    vis.sort(function (a, b) { return rank(a) - rank(b); });
    var kn = S.lang === 'kn'; var cwf = kn ? 0.74 : 0.52;
    var frag = document.createDocumentFragment();
    var font = kn ? "'Noto Sans Kannada', system-ui, sans-serif" : "'Anek Kannada', 'Noto Sans Kannada', system-ui, sans-serif";
    // Name each line on the map once, beside a stretch where no other line runs close by. Placed after the ends and
    // interchanges are named and before the other stations, so a line name wins over a minor station name.
    var tagsDone = false;
    // Other lines' points, including the dashed stretches being built, so a name never sits where two colours meet.
    var OTHER = [];
    Object.keys(LMID).forEach(function (O) { LMID[O].forEach(function (q) { OTHER.push([q[0], q[1], O]); }); });
    if (S.layers.fut) FUT.forEach(function (f) { var n = (f.d.match(/-?[\d.]+/g) || []).map(Number); for (var k = 0; k + 1 < n.length; k += 6) OTHER.push([n[k], n[k + 1], 'fut']); });
    var placeTags = function () {
      tagsDone = true;
      Object.keys(LMID).sort(function (a, b) { return LMID[a].length - LMID[b].length; }).forEach(function (L) {
        if (!C[L] || !KN[L]) return;
        var text = kn ? KN[L] : L, fs = 11, W = text.length * fs * (kn ? 0.74 : 0.56) + 20, H = 16, w = px(W), hg = px(H), gap = px(5);
        var cx = (ux0 + ux1) / 2, cy = (uy0 + uy1) / 2, best = null, inset = px(10);
        LMID[L].forEach(function (m) {
          var far = Infinity;
          OTHER.forEach(function (q) { if (q[2] === L) return; var d = Math.hypot(q[0] - m[0], q[1] - m[1]); if (d < far) far = d; });
          [[0, -(hg / 2 + gap)], [0, hg / 2 + gap], [w / 2 + gap, 0], [-(w / 2 + gap), 0], [w / 2 + gap, -(hg / 2 + gap)], [-(w / 2 + gap), -(hg / 2 + gap)], [w / 2 + gap, hg / 2 + gap], [-(w / 2 + gap), hg / 2 + gap]].forEach(function (o, k) {
            var x = m[0] + o[0], y = m[1] + o[1], b = [x - w / 2, y - hg / 2, x + w / 2, y + hg / 2];
            if (b[0] < ux0 + inset || b[2] > ux1 - inset || b[1] < uy0 + inset || b[3] > uy1 - inset || hit(b)) return;
            var score = Math.min(far / px(1), 90) - lineHits(b) * 3 - Math.hypot(x - cx, y - cy) / px(1) * 0.02 - k * 0.1;
            if (!best || score > best.score) best = { score: score, x: x, y: y, b: b };
          });
        });
        if (!best) return;
        boxes.push(best.b);
        var g = el('g', { class: 'ltag', 'data-line': L, transform: 'translate(' + best.x + ' ' + best.y + ') scale(' + px(1) + ')' });
        g.appendChild(el('rect', { x: -W / 2, y: -H / 2, width: W, height: H, rx: H / 2, fill: '#FFFCF0', stroke: C[L], 'stroke-width': 2 }));
        g.appendChild(el('circle', { cx: -W / 2 + 9, cy: 0, r: 3.5, fill: C[L] }));
        var tt = el('text', { x: -W / 2 + 16, y: 3.8, 'font-family': font, 'font-size': fs, 'font-weight': 650, fill: '#100F0F' });
        if (kn) tt.setAttribute('lang', 'kn');
        tt.textContent = text; g.appendChild(tt);
        frag.appendChild(g);
      });
    };
    vis.forEach(function (t) {
      var rk = rank(t), end = rk === 0, fs = end ? 14 : rk <= 3 ? 12.5 : 12;
      if (rk > 3 && !tagsDone) placeTags();
      var text = kn ? t.knShort : t.short; var mins = TT && t.id !== S.tmap ? ' ' + TT[t.id] + ' min' : '';
      var w = px(textW(text, fs, end ? 700 : rk <= 3 ? 600 : 400, font, cwf) + textW(mins, fs, 700, font, 0.47) + 3), hg = px(fs * 1.15), r = px(dotR(t.id) + 4);
      var cand = [[r, hg * 0.35, 'start'], [-r, hg * 0.35, 'end'], [r * 0.75, -r * 0.75, 'start'], [-r * 0.75, -r * 0.75, 'end'], [r * 0.75, r * 0.75 + hg * 0.7, 'start'], [-r * 0.75, r * 0.75 + hg * 0.7, 'end'], [0, -r - px(2), 'middle'], [0, r + hg * 0.85, 'middle']];
      var best = null;
      cand.forEach(function (c, k) {
        var x = t.x + c[0], y = t.y + c[1];
        var left = c[2] === 'start' ? x : c[2] === 'end' ? x - w : x - w / 2;
        var b = [left, y - hg * 0.8, left + w, y + hg * 0.2];
        var out = (b[0] < ux0 || b[2] > ux1 || b[1] < uy0 || b[3] > uy1) ? 1 : 0;
        var cost = (hit(b) ? 100 : 0) + out * 60 + lineHits(b) * 6 + k * 0.5;
        if (!best || cost < best.cost) best = { cost: cost, b: b, x: x, y: y, a: c[2] };
      });
      if (!(end || best.cost < 20 || (rk <= 2 && best.cost < 100))) return;
      boxes.push(best.b);
      var tx = el('text', { x: best.x, y: best.y, 'text-anchor': best.a, 'font-family': font, 'font-size': px(fs), 'stroke-width': px(3.2), 'font-weight': end ? 700 : rk <= 3 ? 600 : 400, fill: '#100F0F', 'fill-opacity': onRoute[t.id] || rk <= 3 ? 1 : 0.78, class: 'lbl', 'data-id': t.id });
      tx.textContent = text;
      if (mins) { var ts = el('tspan', { 'font-weight': 700, fill: '#403E3C' }); ts.textContent = mins; tx.appendChild(ts); }
      frag.appendChild(tx);
    });
    if (!tagsDone) placeTags();
    var small = function (list, fs, col, wt, prefix) {
      list.forEach(function (p) {
        if (p.x < ux0 || p.x > ux1 || p.y < uy0 || p.y > uy1) return;
        var text = (kn && p.kn) ? p.kn : p.en; var off = px(p.off || 9);
        var w = px(text.length * fs * (kn ? 0.72 : 0.5)), hg = px(fs * 1.15), best = null;
        [[off, hg * 0.35, 'start'], [-off, hg * 0.35, 'end'], [0, -off - px(1), 'middle'], [0, off + hg * 0.8, 'middle']].forEach(function (c, k) {
          var x = p.x + c[0], y = p.y + c[1]; var left = c[2] === 'start' ? x : c[2] === 'end' ? x - w : x - w / 2;
          var b = [left, y - hg * 0.8, left + w, y + hg * 0.2];
          if (b[0] < ux0 || b[2] > ux1 || b[1] < uy0 || b[3] > uy1) return;
          var cost = (hit(b) ? 100 : 0) + lineHits(b) * 8 + k;
          if (!best || cost < best.cost) best = { cost: cost, b: b, x: x, y: y, a: c[2] };
        });
        if (!best || best.cost >= 16) return;
        boxes.push(best.b);
        var tx = el('text', { x: best.x, y: best.y, 'text-anchor': best.a, 'font-family': font, 'font-size': px(fs), 'stroke-width': px(2.8), 'font-weight': wt, fill: col, class: 'lbl ' + (prefix || '') });
        tx.textContent = text; frag.appendChild(tx);
      });
    };
    if (S.layers.fut && AIR) {
      var at = kn ? 'ವಿಮಾನ ನಿಲ್ದಾಣ, ' + AIR.km + ' ಕಿ.ಮೀ.' : 'Airport, ' + AIR.km + ' km on';
      small([{ x: AIR.x, y: AIR.y, en: at, off: 13 }], 12, '#1F5596', 600);
    }
    if (S.layers.poi) {
      POI.forEach(function (p) { var r = px(9); boxes.push([p.x - r, p.y - r, p.x + r, p.y + r]); });
      small(POI.map(function (p) { return { x: p.x, y: p.y, en: p.en, kn: p.kn, off: 11 }; }), 11, '#3D4A5C', 500);
    }
    if (S.layers.fut && s >= 0.6) FUT.forEach(function (f) { small(f.st.map(function (t) { return { x: t.x, y: t.y, en: t.en, off: 6 }; }), 10.5, f.line === 'Blue' ? '#1F5596' : '#A2306E', 500, 'fut'); });
    RAW.L.forEach(function (p) {
      if (p.x < ux0 || p.x > ux1 || p.y < uy0 || p.y > uy1) return;
      var water = p.t !== 'area';
      var text = kn ? p.kn : (water ? p.en : p.en.toUpperCase());
      var fs = water ? 11 : 10;
      var w = px(text.length * fs * (kn ? 0.8 : water ? 0.55 : 0.72)), hg = px(fs * 1.2);
      var b = [p.x - w / 2, p.y - hg * 0.7, p.x + w / 2, p.y + hg * 0.3];
      if (hit(b) || lineHits(b) > 0) return;
      boxes.push(b);
      var tx = el('text', { x: p.x, y: p.y, 'text-anchor': 'middle', 'font-family': font, 'font-size': px(fs), 'stroke-width': px(2.6), 'font-weight': water ? 500 : 600, fill: p.t === 'water' ? '#2C6E85' : p.t === 'park' ? '#46743F' : '#7A817D', 'letter-spacing': water || kn ? 0 : px(1.2), class: 'lbl place' });
      tx.textContent = text; frag.appendChild(tx);
    });
    if (S.layers.roads) ROADS.forEach(function (r) {
      var text = kn ? r.kn : r.en; var fs = 10.5; var w = px(text.length * fs * (kn ? 0.72 : 0.52)), hg = px(fs * 1.1);
      var placed = 0;
      r.a.forEach(function (a) {
        if (placed >= 2 || a[0] < ux0 || a[0] > ux1 || a[1] < uy0 || a[1] > uy1) return;
        var rad = a[2] * Math.PI / 180, cx = Math.abs(Math.cos(rad)), sy = Math.abs(Math.sin(rad));
        var hw = (w * cx + hg * sy) / 2, hh = (w * sy + hg * cx) / 2;
        var b = [a[0] - hw, a[1] - hh, a[0] + hw, a[1] + hh];
        if (b[0] < ux0 || b[2] > ux1 || b[1] < uy0 || b[3] > uy1 || hit(b)) return;
        if (lineHits([a[0] - w / 3, a[1] - hg / 3, a[0] + w / 3, a[1] + hg / 3]) > 0) return;
        boxes.push(b); placed++;
        var tx = el('text', { x: a[0], y: a[1], dy: '.35em', transform: 'rotate(' + a[2] + ' ' + a[0] + ' ' + a[1] + ')', 'text-anchor': 'middle', 'font-family': font, 'font-size': px(fs), 'stroke-width': px(2.6), 'font-weight': 500, 'letter-spacing': kn ? 0 : px(0.4), fill: '#8B8F99', class: 'lbl road' });
        tx.textContent = text; frag.appendChild(tx);
      });
    });
    gLabels.textContent = ''; gLabels.appendChild(frag);
  }

  // ---------- panel ----------
  function nm(t) { return S.lang === 'kn' ? t.kn : t.en; }
  function alt(t) { return S.lang === 'kn' ? t.en : t.kn; }
  // names carry their language, so screen readers switch voice and Kannada gets its own line height
  function nmH(t) { return '<span lang="' + S.lang + '">' + esc(nm(t)) + '</span>'; }
  function termH(t) { return '<span lang="' + S.lang + '">' + esc(S.lang === 'kn' ? t.knShort : t.short) + '</span>'; }
  var DAYS = [['monday', 'on Mondays'], ['weekday', 'Tuesday to Saturday'], ['sunday', 'on Sundays']];
  function lastHtml(legs) {
    var got = DAYS.map(function (d) { return { d: d, r: lastLeave(legs, d[0]) }; }).filter(function (x) { return x.r; });
    if (!got.length) return '';
    var groups = [];
    got.forEach(function (x) { var g = groups[groups.length - 1]; if (g && g.r.t === x.r.t && g.r.exact === x.r.exact) g.ds.push(x.d); else groups.push({ r: x.r, ds: [x.d] }); });
    var when = function (ds) { if (ds.length === 3) return 'every day'; if (ds.length === 2 && ds[0][0] === 'monday') return 'Monday to Saturday'; return ds.map(function (d) { return d[1]; }).join(' and '); };
    var parts = groups.map(function (g) { return (g.r.exact ? 'by ' : 'by about ') + clock(g.r.t) + ' ' + when(g.ds); });
    var list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
    return '<b>Last train</b>Leave ' + termH(byId[S.from]) + ' ' + list + '.' +
      (legs.length > 1 ? ' This includes time to change trains.' : '') + ' From the timetable data of 5 December 2026. Check station notices on festival days.';
  }
  function altH(t) { return '<span class="alt" lang="' + (S.lang === 'kn' ? 'en' : 'kn') + '">' + esc(alt(t)) + '</span>'; }
  var optionsLang = null;
  function drawPanel() {
    // presets
    $('presets').innerHTML = PRESETS.map(function (p, k) {
      var act = (p.a === S.from && p.b === S.to) || (p.b === S.from && p.a === S.to);
      return '<button type="button" class="chip' + (act ? ' on' : '') + '" aria-pressed="' + act + '" data-preset="' + k + '"><span class="dot" style="background:' + p.dot + '"></span>' + p.label + '</button>';
    }).join('');
    // selects
    if (optionsLang !== S.lang) {
      var opts = Object.keys(byId).map(function (k) { return byId[k]; }).sort(function (a, b) { return nm(a).localeCompare(nm(b)); })
        .map(function (t) { return '<option value="' + t.id + '">' + esc(nm(t)) + '</option>'; }).join('');
      $('sel-from').innerHTML = opts; $('sel-to').innerHTML = opts; $('sel-from').lang = $('sel-to').lang = S.lang; optionsLang = S.lang;
    }
    $('sel-from').value = S.from; $('sel-to').value = S.to;
    // numbers
    var n = steps.length; var km = steps.reduce(function (t, x) { return t + x.km; }, 0);
    var changes = Object.keys(changeIds).length;
    var legs = [];
    steps.forEach(function (x) { var l = legs[legs.length - 1]; var t = x.t === null || x.t === undefined ? null : x.t; if (l && l.line === x.line) { l.n++; l.b = x.b; l.secs = l.secs === null || t === null ? null : l.secs + t; } else legs.push({ line: x.line, n: 1, a: x.a, b: x.b, secs: t }); });
    var f = fare(n);
    $('o-km').textContent = km.toFixed(1); $('o-stops').textContent = n; $('o-changes').textContent = changes;
    $('o-fare').textContent = n ? '₹' + f : '–';
    $('o-fare-note').textContent = n ? 'Smart card ₹' + money(f * 0.95) + ' at peak, ₹' + money(f * 0.9) + ' off-peak and Sundays' : 'Pick two different stations';
    var secs = steps.reduce(function (t, x) { return (t === null || x.t === null || x.t === undefined) ? null : t + x.t; }, 0);
    var hi = S.period === 'peak' ? 0 : 1;
    if (n === 0) { $('o-time').textContent = '0 min'; $('o-time-note').textContent = 'on the train'; $('o-total').textContent = '0 min'; $('o-total-note').textContent = ''; }
    else if (secs === null) { $('o-time').textContent = 'No data'; $('o-time-note').textContent = 'not in the timetable feed'; $('o-total').textContent = 'No data'; $('o-total-note').textContent = ''; }
    else {
      $('o-time').textContent = fmtMin(secs / 60); $('o-time-note').textContent = 'on the train';
      var wait = legs.reduce(function (t, l) { return t + RAW.H[l.line][hi] / 2; }, 0) + changes * 1.5;
      $('o-total').textContent = fmtMin(secs / 60 + wait);
      $('o-total-note').textContent = 'with average waits' + (changes ? ' and ' + changes + (changes > 1 ? ' changes' : ' change') : '');
    }
    ['peak', 'off'].forEach(function (k) { var b = $('p-' + k); var on = (S.period === 'peak') === (k === 'peak'); b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); });
    ['en', 'kn'].forEach(function (k) { var b = $('l-' + k); var on = S.lang === k; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on); });
    var longest = (S.from === 'whitefield' && S.to === 'bommasandra') || (S.to === 'whitefield' && S.from === 'bommasandra');
    $('o-rank').textContent = longest ? 'This is the longest ride on the network.' : '';
    $('o-last').innerHTML = n ? lastHtml(legs) : '';
    // strip
    var ids = n ? [steps[0].a].concat(steps.map(function (x) { return x.b; })) : [S.from];
    var run = 0, keys = {}, compact = ids.length > 10 && !S.full;
    keys[0] = 1; keys[ids.length - 1] = 1;
    for (var q = 1; q < n; q++) if (steps[q - 1].line !== steps[q].line) keys[q] = 1;
    var rows = [], hidden = 0;
    ids.forEach(function (id, k) {
      if (k > 0) run += steps[k - 1].km;
      var inL = k > 0 ? steps[k - 1].line : null, outL = k < n ? steps[k].line : null;
      var isChange = inL && outL && inL !== outL; var t = byId[id];
      var big = k === 0 || k === ids.length - 1 || isChange;
      var dir = outL && (k === 0 || isChange) ? towards(outL, id, ids[k + 1]) : null;
      var toward = dir ? ' towards ' + termH(byId[dir]) : '';
      var row; var note = k === 0 && outL ? 'Board the ' + outL + ' Line' + toward : (isChange ? 'Change to the ' + outL + ' Line' + toward : (k === ids.length - 1 && k > 0 ? 'Get off here' : ''));
      row = '<li><span class="rail"><span style="background:' + (inL ? C[inL] : 'transparent') + '"></span><i class="' + (big ? 'big' : '') + '"></i><span style="background:' + (outL ? C[outL] : 'transparent') + '"></span></span>' +
        '<span class="nm' + (big ? ' b' : '') + '">' + nmH(t) + (t.ug ? '<span class="tag">underground</span>' : '') +
        altH(t) + (note ? '<span class="note">' + note + '</span>' : '') + '</span>' +
        '<span class="km">' + run.toFixed(1) + '</span></li>';
      if (compact && !keys[k]) { hidden++; return; }
      if (hidden) { rows.push('<li class="gap" aria-hidden="true"><span class="rail" style="color:' + C[inL] + '"><span></span></span><span class="nm">' + hidden + (hidden > 1 ? ' stations' : ' station') + '</span></li>'); hidden = 0; }
      rows.push(row);
    });
    $('strip').innerHTML = rows.join('');
    var more = $('strip-more'); more.hidden = ids.length <= 10;
    more.textContent = S.full ? 'Show only where to board and change' : 'Show all ' + ids.length + ' stations';
    // card
    var c = $('card'), lg = $('legend');
    if (S.sel) {
      var t = byId[S.sel];
      var facts = [t.ug ? 'Underground station' : 'Elevated or at ground level', 'Open since ' + fmtDate(t.opened)];
      if (t.lines.length > 1) facts.push('Change here between ' + t.lines.join(' and '));
      c.innerHTML = '<div class="card-h"><div><div class="card-n">' + nmH(t) + '</div><div class="card-a">' + altH(t) + '</div></div>' +
        '<button type="button" class="x" data-act="close" aria-label="Close station details"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
        '<div class="chips">' + t.lines.map(function (l) { return '<span class="pill"><span class="dot" style="background:' + C[l] + '"></span>' + (S.lang === 'kn' ? '<span lang="kn">' + KN[l] + ' ಮಾರ್ಗ</span>' : l + ' Line') + '</span>'; }).join('') + '</div>' +
        '<ul>' + facts.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' + nearbyHtml(t) + crowdHtml(t.id) + trainsHtml(t.id) +
        '<div class="card-b"><button type="button" class="pri" data-act="start">Start here</button><button type="button" class="sec2" data-act="end">End here</button><button type="button" class="sec2 full" data-act="tmap">Travel times from here</button></div>';
      c.hidden = false; lg.hidden = true;
    } else { c.hidden = true; lg.hidden = !!S.tmap; }
    var tm = $('tmap');
    if (S.tmap && !S.sel) {
      tm.innerHTML = '<b>Travel times from ' + esc(byId[S.tmap].short) + '</b>' + (S.period === 'peak' ? 'Weekday peak' : 'Off-peak') + ', with average waits and changes' +
        '<div class="bands">' + BANDS.map(function (b, j) { return '<span style="background:' + b[1] + ';color:' + b[2] + '">' + (j === 0 ? 'up to 15' : b[0] === Infinity ? '60+' : 'to ' + b[0]) + '</span>'; }).join('') + '</div>' +
        '<div class="row"><span>Minutes. Tap a station to plan that ride.</span><button type="button" id="tmap-x">Close</button></div>';
      tm.hidden = false;
    } else tm.hidden = true;
  }

  function crowdHtml(id) {
    var r = RAW.RD && RAW.RD[id];
    if (!r) return '<p class="sect">Riders</p><p class="fn">No counts yet. This station opened after September 2025.</p>';
    var h = r.slice(3), mx = Math.max.apply(null, h), pk = h.indexOf(mx), bars = '';
    for (var j = 4; j < 24; j++) bars += '<i class="' + (j === pk ? 'pk' : '') + '" style="height:' + Math.max(2, h[j] / mx * 100).toFixed(0) + '%" title="' + clock(j * 60) + ': ' + h[j].toLocaleString('en-IN') + '"></i>';
    return '<p class="sect">Riders on a typical weekday, Sept 2025</p><p class="fn" style="color:var(--ink-2)">About <b>' + (Math.round(r[0] / 100) * 100).toLocaleString('en-IN') + '</b> people tap in here. Busiest hour ' + clock(pk * 60).replace(':00', '') + ' to ' + clock((pk + 1) * 60).replace(':00', '') + '.</p>' +
      '<div class="spark" role="img" aria-label="Riders by hour, busiest at ' + clock(pk * 60) + '">' + bars + '</div><div class="spark-x"><span>4 am</span><span>noon</span><span>11 pm</span></div>';
  }
  function trainsHtml(id) {
    var f = RAW.FL && RAW.FL[id]; if (!f || !f.weekday) return '';
    var rows = f.weekday.slice().sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).map(function (r) {
      return '<tr><td><span class="dot" style="background:' + C[r[0]] + ';margin-right:6px"></span>To ' + esc(byId[r[1]].short) + '</td><td>' + clock(r[2]) + ' to ' + clock(r[3]) + '</td></tr>';
    }).join('');
    var first = function (k) { return f[k] ? Math.min.apply(null, f[k].map(function (r) { return r[2]; })) : null; };
    var su = first('sunday'), mo = first('monday'), wk = first('weekday'), notes = [];
    if (mo !== null && mo < wk) notes.push('Mondays from ' + clock(mo));
    if (su !== null) notes.push('Sundays from ' + clock(su));
    return '<p class="sect">First and last trains, Tuesday to Saturday</p><table>' + rows + '</table>' + (notes.length ? '<p class="fn">' + notes.join('. ') + '. From the timetable feed; check station notices on festival days.</p>' : '');
  }
  function status(msg) { $('status').textContent = msg; }
  function km(a, b) { var R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r; var x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function locate() {
    var b = $('near');
    if (!navigator.geolocation) { status('This browser cannot share your location. Pick your station from the list.'); return; }
    b.setAttribute('aria-busy', 'true'); status('Finding your nearest station…');
    navigator.geolocation.getCurrentPosition(function (p) {
      b.removeAttribute('aria-busy');
      var me = { lat: p.coords.latitude, lon: p.coords.longitude }, best = null;
      Object.keys(byId).forEach(function (k) { var d = km(me, byId[k]); if (!best || d < best.d) best = { id: k, d: d }; });
      var to = S.to === best.id ? S.from : S.to; S.tmap = null; go(best.id, to);
      status('Nearest station: ' + byId[best.id].en + ', about ' + best.d.toFixed(1) + ' km away in a straight line.' + (best.d > 15 ? ' You seem to be outside the metro area.' : '') + ' Your location stays on this device.');
    }, function (e) {
      b.removeAttribute('aria-busy');
      status(e.code === 1 ? 'Location is turned off for this site. Pick your station from the list.' : 'Could not get your location. Pick your station from the list.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
  }
  function share() {
    var url = location.origin + location.pathname + '#from=' + S.from + '&to=' + S.to;
    var n = steps.length, text = byId[S.from].short + ' to ' + byId[S.to].short + ' on Namma Metro: ' + n + ' stops, ₹' + fare(n) + ' token.';
    if (navigator.share) { navigator.share({ title: 'Namma Metro ride', text: text, url: url }).catch(function () { /* cancelled */ }); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { status('Link copied. It opens this ride.'); }, function () { status(url); });
    else status(url);
  }
  function renderAll() { drawRoute(); drawScaled(); drawLabels(); drawPanel(); }
  function go(a, b) {
    S.from = a; S.to = b; S.sel = null; S.tmap = null;
    try { history.replaceState(null, '', '#from=' + a + '&to=' + b); } catch (e) { /* ignore */ }
    drawRoute(); drawPanel(); commit(fitV(routeBox(a, b), 56), true);
  }

  var PHONE = matchMedia('(max-width: 760px)');
  var SMOOTH = function () { return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'; };

  // ---------- events ----------
  $('presets').addEventListener('click', function (e) { var b = e.target.closest('[data-preset]'); if (!b) return; var p = PRESETS[+b.getAttribute('data-preset')]; go(p.a, p.b); });
  $('sel-from').addEventListener('change', function (e) { go(e.target.value, S.to); });
  $('sel-to').addEventListener('change', function (e) { go(S.from, e.target.value); });
  $('swap').addEventListener('click', function () { go(S.to, S.from); });
  $('p-peak').addEventListener('click', function () { S.period = 'peak'; if (S.tmap) { drawRoute(); drawScaled(); drawLabels(); } drawPanel(); });
  $('p-off').addEventListener('click', function () { S.period = 'off'; if (S.tmap) { drawRoute(); drawScaled(); drawLabels(); } drawPanel(); });
  $('l-en').addEventListener('click', function () { S.lang = 'en'; drawPanel(); drawLabels(); });
  $('l-kn').addEventListener('click', function () { S.lang = 'kn'; drawPanel(); drawLabels(); });
  ['fut', 'poi', 'roads'].forEach(function (k) { var b = $('ly-' + k); if (b) b.addEventListener('click', function () { S.layers[k] = !S.layers[k]; applyLayers(); drawLabels(); }); });
  $('z-in').addEventListener('click', function () { zoomAt(S.cw / 2, S.ch / 2, 1.6, true); });
  $('z-out').addEventListener('click', function () { zoomAt(S.cw / 2, S.ch / 2, 1 / 1.6, true); });
  $('z-ride').addEventListener('click', function () { commit(fitV(routeBox(S.from, S.to), 56), true); });
  $('z-all').addEventListener('click', function () { commit(fitV(all, 24), true); });
  $('card').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return; var a = b.getAttribute('data-act'); var id = S.sel;
    if (a === 'close') { S.sel = null; drawRoute(); drawScaled(); drawPanel(); drawLabels(); }
    else if (a === 'start' || a === 'end') {
      if (a === 'start') go(id, S.to === id ? S.from : S.to); else go(S.from === id ? S.to : S.from, id);
      // on a phone the answer sits above the map
      if (PHONE.matches) document.querySelector('.res').scrollIntoView({ block: 'start', behavior: SMOOTH() });
    }
    else if (a === 'tmap') { S.tmap = id; S.sel = null; drawRoute(); drawScaled(); drawPanel(); drawLabels(); commit(fitV(all, 24), true); }
  });
  $('tmap').addEventListener('click', function (e) { if (e.target.id === 'tmap-x') { S.tmap = null; drawRoute(); drawScaled(); drawPanel(); drawLabels(); } });
  $('strip-more').addEventListener('click', function () { S.full = !S.full; drawPanel(); });
  $('near').addEventListener('click', locate);
  $('share').addEventListener('click', share);
  var hn = $('hero-near'); if (hn) hn.addEventListener('click', function () { $('plan').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); locate(); });

  var ptrs = new Map(), g = null, lastDrag = 0;
  function local(e) { var r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function restart() { var st = new Map(); ptrs.forEach(function (p, k) { st.set(k, { x: p.x, y: p.y }); }); g = { start: st, v0: cur(), moved: g ? g.moved : false }; }
  box.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button, .card, a, #layers')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var p = local(e); p.touch = e.pointerType === 'touch';
    ptrs.set(e.pointerId, p); g = null; restart(); g.moved = false;
  });
  box.addEventListener('pointermove', function (e) {
    if (!ptrs.has(e.pointerId) || !g) return;
    var was = ptrs.get(e.pointerId), np = local(e); np.touch = was.touch;
    ptrs.set(e.pointerId, np);
    var ids = Array.from(ptrs.keys());
    if (ids.length === 1) {
      var p = ptrs.get(ids[0]), p0 = g.start.get(ids[0]); if (!p0) return;
      var dx = p.x - p0.x, dy = p.y - p0.y;
      if (!g.moved && Math.hypot(dx, dy) < 5) return;
      // on a phone one finger scrolls the page, so the map can't trap it; two fingers move the map
      if (p.touch) { if (Math.hypot(dx, dy) > 10) hint('Use two fingers to move the map'); return; }
      if (!g.moved) { g.moved = true; box.classList.add('dragging'); try { box.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      live = clampV({ s: g.v0.s, x: g.v0.x + dx, y: g.v0.y + dy }); setTransform(live, false);
    } else {
      var a = ptrs.get(ids[0]), b = ptrs.get(ids[1]), a0 = g.start.get(ids[0]), b0 = g.start.get(ids[1]);
      if (!a0 || !b0) { restart(); return; }
      g.moved = true;
      var d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1, d1 = Math.hypot(b.x - a.x, b.y - a.y);
      var L = limits(), s = Math.max(L.min, Math.min(L.max, g.v0.s * d1 / d0));
      var m0x = (a0.x + b0.x) / 2, m0y = (a0.y + b0.y) / 2, m1x = (a.x + b.x) / 2, m1y = (a.y + b.y) / 2;
      live = clampV({ s: s, x: m1x - (m0x - g.v0.x) * s / g.v0.s, y: m1y - (m0y - g.v0.y) * s / g.v0.s }); setTransform(live, false);
    }
  });
  function up(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    var moved = g && g.moved;
    if (ptrs.size === 0) { box.classList.remove('dragging'); if (moved) { lastDrag = Date.now(); if (live) commit(live, false); } g = null; }
    else restart();
  }
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('dblclick', function (e) { if (e.target.closest('button, .card')) return; var p = local(e); zoomAt(p.x, p.y, 1.8, true); });
  var wheelT = null, hintT = null;
  function hint(msg) { var h = $('hint'); if (h.textContent !== msg) h.textContent = msg; h.hidden = false; clearTimeout(hintT); hintT = setTimeout(function () { h.hidden = true; }, 1500); }
  // stop the page scrolling while two fingers move the map
  box.addEventListener('touchmove', function (e) { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  box.addEventListener('wheel', function (e) {
    if (!(e.ctrlKey || e.metaKey)) { hint('Hold Ctrl (or ⌘) and scroll to zoom'); return; }
    e.preventDefault(); var p = local(e);
    zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0025), false);
    clearTimeout(wheelT); wheelT = setTimeout(function () { if (live) commit(live, false); }, 160);
  }, { passive: false });
  $('mapsvg').addEventListener('click', function (e) {
    var n = e.target.closest('[data-id]'); if (!n || Date.now() - lastDrag < 300) return;
    var id = n.getAttribute('data-id');
    if (S.tmap && id !== S.tmap) { go(S.tmap, id); return; }
    S.sel = id; drawRoute(); drawScaled(); drawPanel(); drawLabels();
    // on a phone the station card sits under the map, so bring its top into view
    if (PHONE.matches) $('card').scrollIntoView({ block: 'nearest', behavior: SMOOTH() });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !S.sel && S.tmap) { S.tmap = null; drawRoute(); drawScaled(); drawPanel(); drawLabels(); return; } if (e.key === 'Escape' && S.sel) { S.sel = null; drawRoute(); drawScaled(); drawPanel(); drawLabels(); } });

  function measure(first) {
    var r = box.getBoundingClientRect();
    if (!first && Math.abs(r.width - S.cw) < 1 && Math.abs(r.height - S.ch) < 1) return;
    S.cw = r.width; S.ch = r.height;
    commit(first ? fitV(routeBox(S.from, S.to), 40) : clampV(S.v), false);
  }
  drawStatic(); drawRoute(); drawPanel();
  measure(true);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(function () { measure(false); }).observe(box);
  else window.addEventListener('resize', function () { measure(false); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { drawLabels(); });

  // section menu: mark the section in view
  var jl = document.querySelectorAll('#jump a');
  if ('IntersectionObserver' in window && jl.length) {
    var vis = {};
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { vis[x.target.id] = x.isIntersecting; });
      var cur = null; jl.forEach(function (a) { var id = a.getAttribute('href').slice(1); if (!cur && vis[id]) cur = a; });
      jl.forEach(function (a) { var on = a === cur; a.classList.toggle('on', on); if (on) { a.setAttribute('aria-current', 'true'); if (a.scrollIntoView && a.parentNode.scrollWidth > a.parentNode.clientWidth) a.parentNode.scrollLeft = a.offsetLeft - 24; } else a.removeAttribute('aria-current'); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    jl.forEach(function (a) { var s = document.getElementById(a.getAttribute('href').slice(1)); if (s) io.observe(s); });
  }
  // offline copy
  if ('serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* offline support is optional */ }); });
})();
