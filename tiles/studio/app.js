/* ARQR360 Tile & Floor Studio: the app. */
(function () {
  'use strict';
  var E = window.ARQRTileEngine;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var BASE = '/tiles/';
  /* A store's own range: ?shop=<name> loads its catalogue from the ARQR tile store; ?shop=preview is a range
     being set up on /tiles/connect, held in this browser only. ?embed=1 is the Studio opened over a shop's page. */
  var STORE = 'https://tiles.34-132-149-182.sslip.io';
  var QS = new URLSearchParams(location.search), SHOP = (QS.get('shop') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60) || null, EMBED = QS.get('embed') === '1';
  // this page's address, keeping the store (and the embed) whatever else changes
  function here(q, share) { var a = []; if (SHOP) a.push('shop=' + SHOP); if (EMBED && !share) a.push('embed=1'); if (q) a.push(q); return location.pathname + (a.length ? '?' + a.join('&') : ''); }
  // US stores price and measure in square feet
  var FT = 10.7639;
  function sqft() { return !!(S.shop && S.shop.unit === 'sqft'); }
  function UL() { return sqft() ? 'sq ft' : 'm²'; }
  function perU(v) { return sqft() ? v / FT : v; }
  function areaTxt(m2) { return sqft() ? Math.round(m2 * FT) : Math.round(m2 * 10) / 10; }
  function abs(u) { return /^(https?:|blob:|data:)/.test(u) ? u : STORE + '/' + u; }
  function texUrl(p) { return p.tex ? abs(p.tex) : BASE + 'products/' + p.id + '/tex.webp'; }
  function thumbUrl(p) { if (typeof p === 'string') p = S.byId[p] || { id: p }; return p.thumb ? abs(p.thumb) : BASE + 'products/' + p.id + '/thumb.webp'; }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // a store's own currency (EUR, GBP...), written the way its shoppers write it: € 37,99 in the Netherlands
  var money = function (n) {
    var cur = (S.shop && S.shop.currency) || 'USD', lang = (S.shop && S.shop.lang) || 'en', v = Math.round(n * 100) / 100;
    try { return new Intl.NumberFormat(lang === 'en' ? (cur === 'GBP' ? 'en-GB' : cur === 'EUR' ? 'en-IE' : 'en-US') : lang + '-' + (lang === 'nl' ? 'NL' : lang.toUpperCase()),
      { style: 'currency', currency: cur, minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v); }
    catch (e) { return '$' + v.toFixed(2).replace(/\.00$/, ''); }
  };
  // the store never says what its price buys: shown exactly as the store shows it, with no 'per m²' made up
  function shownPrice(p) { var w = p.shown; return w && w.v > 0 ? money(w.v) + (w.u ? ' / ' + w.u : '') : ''; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('arqr.tiles.' + k) || 'null'); localStorage.setItem('arqr.tiles.' + k, JSON.stringify(v)); } catch (e) { return null; } }
  function toast(t) { var el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('on'); }, Math.max(2400, String(t).length * 60)); }   // long messages stay long enough to read
  function busy(on, text, sub) { $('#busy').hidden = !on; if (text) $('#busyText').textContent = text; $('#busySub').textContent = sub || ''; }
  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }

  var CAT = { all: 'All', tile: 'Tiles', wood: 'Wood', laminate: 'Laminate', vinyl: 'Vinyl', carpet: 'Carpet', paint: 'Paint' };
  var LAYOUT_NAMES = { straight: 'Straight', brick: 'Brick ½', third: 'Offset ⅓', diagonal: 'Diagonal', vertical: 'Vertical', herringbone: 'Herringbone', chevron: 'Chevron', basket: 'Basket', hex: 'Hexagon', random: 'Random', laid: 'As laid' };
  var GROUTS = ['#F4F1EA', '#E6E1D8', '#CFC8BC', '#A9A49B', '#7C7770', '#4B4844', '#2B2927', '#D9C7A7', '#B79C7A'];
  var SURF_NAMES = { floor: 'Floor', wall: 'Wall', wall2: 'Second wall', splash: 'Splashback', shower: 'Shower wall' };

  var S = {
    products: [], byId: {}, rooms: [], room: null, sel: 'floor', looks: {}, compare: null, tool: 'persp',
    favs: store('favs') || [], designs: store('designs') || [], quote: store('quote') || [], cat: 'all', roomCat: 'all'
  };
  var engine, texCache = {};

  /* ================================================================ data */
  function demoRange() { return fetch(BASE + 'products.json?v=4').then(function (r) { return r.json(); }); }
  function loadCatalogue() {
    if (SHOP === 'preview') return previewCatalogue().catch(function () { SHOP = null; return demoRange(); });
    if (SHOP) return fetch(STORE + '/shops/' + SHOP + '.json').then(function (r) { if (!r.ok) throw new Error('no shop'); return r.json(); })
      .then(function (d) { S.shop = d; brand(d); return d.products; })
      .catch(function () { track('error', 'store catalogue would not load'); SHOP = null; setTimeout(function () { toast('That store could not be found, so this is the demo range.'); }, 800); return demoRange(); });
    return demoRange();
  }
  function previewCatalogue() {
    return new Promise(function (res, rej) {
      var rq = indexedDB.open('arqr-tiles', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onerror = rej;
      rq.onsuccess = function () {
        var g = rq.result.transaction('kv').objectStore('kv').get('preview');
        g.onerror = rej;
        g.onsuccess = function () {
          var d = g.result; if (!d || !d.products || !d.products.length) return rej(new Error('no preview'));
          S.shop = d; brand(d);
          res(d.products.map(function (p) { var q = Object.assign({}, p); q.tex = URL.createObjectURL(p.texBlob); q.thumb = URL.createObjectURL(p.thumbBlob); delete q.texBlob; delete q.thumbBlob; return q; }));
        };
      };
    });
  }
  // the product a shopper came from waits at the top of the start screen
  function trying() {
    var p = S.byId[S.pending], el = $('#trying'); if (!el) return;
    if (!p) { el.hidden = true; return; }
    el.innerHTML = '<img src="' + thumbUrl(p) + '" alt=""><div><small>You\'re trying</small><b>' + esc(p.name) + '</b></div>';
    el.hidden = false;
  }
  // ?inline=1: the Sample Studio built into the /tiles page. No close button; links leave the frame.
  if (QS.get('inline') === '1') { document.body.classList.add('embed', 'inline'); $$('a[href]').forEach(function (l) { l.target = '_top'; }); }
  // on the /tiles page the Studio speaks to stores: paste your store link, or try the sample rooms
  if (QS.get('inline') === '1') {
    var sl = document.querySelector('.start-left');
    if (sl) {
      sl.innerHTML = '<h1>Paste your store link</h1>' +
        '<form class="link-row" id="inlineLink"><input id="inlineUrl" type="text" inputmode="url" autocomplete="url" placeholder="yourshop.com/collections/tiles" aria-label="Your store link" required>' +
        '<button class="btn" type="submit">Try your tiles free</button></form>' +
        '<button class="btn line wide" id="inlineDemo" type="button">Try the Sample Studio</button>';
      $('#inlineLink').addEventListener('submit', function (e) {
        e.preventDefault(); var u = $('#inlineUrl').value.trim(); if (!u) return;
        window.top.location.href = '/tiles/connect/?fresh=1&url=' + encodeURIComponent(u);
      });
      $('#inlineDemo').addEventListener('click', function () { var r = S.rooms.filter(function (x) { return x.id === 'living-cg'; })[0] || S.rooms[0]; if (r) openDemo(r); });
    }
  }
  if (EMBED) {
    document.body.classList.add('embed');
    var xb = document.createElement('button'); xb.className = 'embed-close'; xb.type = 'button'; xb.setAttribute('aria-label', 'Close'); xb.innerHTML = '&times;';
    xb.addEventListener('click', function () { try { parent.postMessage({ arqr: 'close' }, '*'); } catch (e) {} });
    document.body.appendChild(xb);
  }
  function langSwitch(home, now) {
    var to = now === 'en' ? home : 'en', names = { en: 'English', nl: 'Nederlands', de: 'Deutsch', fr: 'Français' };
    ['.top', '.etop'].forEach(function (sel) {
      var h = document.querySelector(sel); if (!h || h.querySelector('.langbtn')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'langbtn'; b.setAttribute('data-no-tr', '');
      b.textContent = to.toUpperCase(); b.title = names[to] || to; b.setAttribute('aria-label', names[to] || to);
      b.addEventListener('click', function () {
        try { localStorage.setItem('arqr-lang', to); } catch (e) {}
        var u = new URL(location.href); u.searchParams.set('lang', to); location.href = u.toString();
      });
      if (sel === '.etop') { var bk = h.querySelector('#backBtn'); h.insertBefore(b, bk ? bk.nextSibling : h.firstChild); }
      else h.appendChild(b);
    });
  }
  function brand(d) {
    if (d.colour) { document.documentElement.style.setProperty('--accent', d.colour); document.documentElement.style.setProperty('--accent-d', d.colour); }
    if (d.site && !/^https?:\/\//.test(d.site)) d.site = 'https://' + d.site;      // 'shop.nl' alone would be a page on our own site
    $$('.brand').forEach(function (b) {
      b.innerHTML = (d.logo ? '<img class="brand-logo" src="' + esc(d.logo) + '" alt="' + esc(d.name || '') + '" style="height:30px;max-width:160px;object-fit:contain;margin-right:10px;vertical-align:middle">' : '') +
        '<b' + (d.logo ? ' style="position:absolute;left:-9999px"' : '') + '>' + esc(d.name || 'Your store') + '</b><em>Tile &amp; Floor Studio</em>';
      var im = b.querySelector('.brand-logo');
      if (im) im.onerror = function () { im.style.display = 'none'; var bb = b.querySelector('b'); if (bb) bb.removeAttribute('style'); };
      if (d.site) b.href = d.site; else b.removeAttribute('href');
    });
    var saved = ''; try { saved = localStorage.getItem('arqr-lang') || ''; } catch (e) {}
    var lang = QS.get('lang') || saved || d.lang || 'en';
    if (window.ARQRi18n && lang !== 'en') ARQRi18n.start(lang);
    if (d.lang && d.lang !== 'en') langSwitch(d.lang, lang);
    document.title = 'Tile & Floor Studio · ' + (d.name || 'Your store');
    var g = $('.top .ghost'); if (g) { if (d.site) { g.textContent = 'Back to the shop'; g.href = d.site; } else g.hidden = true; }
  }
  Promise.all([loadCatalogue(), fetch(BASE + 'rooms/rooms.json?v=2').then(function (r) { return r.json(); })])
    .then(function (d) {
      S.products = d[0]; S.products.forEach(function (p) { S.byId[p.id] = p; });
      catChips();
      S.rooms = d[1];
      startScreen();
      var q = new URLSearchParams(location.search);
      if (q.get('send')) return phoneSender(q.get('send'));
      roomStrip();
      if (q.get('room')) { var r = S.rooms.filter(function (x) { return x.id === q.get('room'); })[0]; if (r) openDemo(r, q.get('s'), q.get('p')); }
      else if (q.get('p') && EMBED) { /* opened from a product page: choose a room first, product waits */ S.pending = q.get('p'); trying(); }
      else if (SHOP && !EMBED && QS.get('inline') !== '1') {
        // a store's own Studio opens straight into a room with one of its floors already laid, not on a grid of empty rooms
        var first = (q.get('p') && S.byId[q.get('p')]) || S.products.filter(function (x) { return (x.surfaces || []).indexOf('floor') >= 0; })[0] || S.products[0];
        var room = S.rooms.filter(function (x) { return x.id === 'living-cg'; })[0] || S.rooms[0];
        if (first && room) openDemo(room, null, first.id);
      }
      if (EMBED) track('button', q.get('p') || '');               // they clicked See it in a room on a product page
      if (q.get('kiosk')) kiosk();
    })
    .catch(function (e) { console.error(e); track('error', 'studio would not load'); toast('Could not load. Refresh the page.'); });

  /* ================================================================ start screen */
  function startScreen() {
    var cats = ['all'].concat(S.rooms.map(function (r) { return r.category; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
    var names = { all: 'All', living: 'Living', dining: 'Dining', kitchen: 'Kitchen', bathroom: 'Bathroom', bedroom: 'Bedroom', hallway: 'Hallway', outdoor: 'Outdoor' };
    $('#roomChips').innerHTML = cats.map(function (c) { return '<button type="button" data-c="' + c + '" class="' + (c === S.roomCat ? 'on' : '') + '">' + esc(names[c] || c) + ' <small>(' + (c === 'all' ? S.rooms.length : S.rooms.filter(function (r) { return r.category === c; }).length) + ')</small></button>'; }).join('');
    $('#rooms').innerHTML = S.rooms.filter(function (r) { return S.roomCat === 'all' || r.category === S.roomCat; }).map(function (r) {
      return '<button class="room" type="button" data-room="' + r.id + '"><img src="' + BASE + 'rooms/' + r.id + '/thumb.webp" alt="" loading="lazy"><span>' + esc(r.label) + '</span></button>';
    }).join('');
  }
  $('#roomChips').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.roomCat = b.dataset.c; startScreen(); });
  // the row of rooms under the picture: switch room in one tap and keep the tile that is on the floor
  function roomStrip() {
    $('#roomStrip').innerHTML = (true ? '<button class="rs own" type="button" data-own="1"><i class="ownpic"><svg viewBox="0 0 24 24" fill="none"><path d="M4 8h3l2-3h6l2 3h3v11H4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" stroke="currentColor" stroke-width="1.8"/></svg></i><span>Your own photo</span></button>' : '') + S.rooms.map(function (r) {
      return '<button class="rs" type="button" data-room="' + r.id + '" title="' + esc(r.label) + '"><img src="' + BASE + 'rooms/' + r.id + '/thumb.webp" alt="" loading="lazy"><span>' + esc(r.label) + '</span></button>';
    }).join('');
  }
  function markStrip() {
    Array.prototype.forEach.call(document.querySelectorAll('#roomStrip .rs'), function (b) {
      var on = !!(S.room && (b.dataset.room === S.room.id || (b.dataset.own && S.room.id === 'upload'))); b.classList.toggle('on', on);
      if (on) { var st = b.parentNode; st.scrollLeft = b.offsetLeft - (st.clientWidth - b.offsetWidth) / 2; st.scrollTop = b.offsetTop - st.offsetTop - (st.clientHeight - b.offsetHeight) / 2; }
    });
  }
  $('#roomStrip').addEventListener('click', function (e) {
    var b = e.target.closest('.rs'); if (b && b.dataset.own) { warmAI(); track('own-photo', ''); $('#file').click(); return; }
    if (!b || (S.room && S.room.id === b.dataset.room)) return;
    var cur = S.looks && (S.looks.floor || S.looks[S.sel]), pid = cur && cur.id;
    openDemo(S.rooms.filter(function (r) { return r.id === b.dataset.room; })[0], null, pid);
  });
  $('#rooms').addEventListener('click', function (e) { var b = e.target.closest('.room'); if (!b) return; openDemo(S.rooms.filter(function (r) { return r.id === b.dataset.room; })[0]); });

  // No room photos (6 Dec 2026): shoppers pick one of the real sample rooms. On the plain Studio (no store), a store
  // owner pastes their store link instead and sees their own tiles in these rooms (the connect page reads them).
  if (!SHOP && !EMBED && QS.get('inline') !== '1') {
    $('#linkForm').hidden = false; $('#linkTip').hidden = false; $('#pickTip').hidden = true;
    $('.start-left h1').innerHTML = 'Paste your store link.<br>See your own tiles here.';
    $('#linkForm').addEventListener('submit', function (e) {
      e.preventDefault(); var u = $('#linkUrl').value.trim(); if (!u) return;
      location.href = '/tiles/connect/?fresh=1&url=' + encodeURIComponent(u);
    });
  }

  // Room photos again (17 Dec 2026): a store's shoppers can use their own room; the room AI is back on a free GPU.
  if (SHOP) {
    $('#ownPhoto').hidden = false;
    $('#pickTip').textContent = 'Or pick one of our rooms, then tap any product to see it on the whole floor or wall.';
    var drop = $('#drop');
    drop.addEventListener('click', function () { $('#file').click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') $('#file').click(); });
    ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { var f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) openUpload(f); });
    $('#camera').addEventListener('change', function (e) { if (e.target.files[0]) openUpload(e.target.files[0]); e.target.value = ''; });
    $('#phoneBtn').addEventListener('click', phoneReceiver);
  }
  // 17 Dec 2026: the website's own demo rooms take a visitor's photo too (the "Your own photo" tile in the room row)
  // 18 Dec 2026: the /tiles page's built-in Sample Studio (?inline=1) replaces the start area, and with it this input: a
  // missing input threw here and stopped the whole studio (tiles did nothing). It is made when it is not there.
  if (!$('#file')) { var fi = document.createElement('input'); fi.type = 'file'; fi.id = 'file'; fi.accept = 'image/*'; fi.hidden = true; document.body.appendChild(fi); }
  $('#file').addEventListener('change', function (e) { if (e.target.files[0]) openUpload(e.target.files[0]); e.target.value = ''; });

  /* ================================================================ rooms */
  function showEditor() { $('#start').hidden = true; $('#editor').hidden = false; if (!engine) engine = new E.Engine($('#view')); }
  $('#backBtn').addEventListener('click', function () { $('#editor').hidden = true; $('#start').hidden = false; history.replaceState(null, '', here('')); });

  function grow(c, r) {
    var o = document.createElement('canvas'); o.width = c.width; o.height = c.height; var g = o.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = 'lighten';
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) g.drawImage(c, dx, dy);
    return o;
  }
  function canvasFrom(img, w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); return c; }

  function openDemo(r, sState, pid) {
    showEditor(); busy(true, 'Opening the room…');
    var d = BASE + 'rooms/' + r.id + '/';
    var jobs = [loadImg(d + 'photo.webp')];
    (r.surfaces || [{ name: 'floor', mask: 'floor.png' }]).forEach(function (s) { jobs.push(loadImg(d + (s.mask || s.name + '.png'))); });
    var nS = (r.surfaces || [1]).length;
    if (r.rendered) { jobs.push(loadImg(d + 'shade.webp')); jobs.push(loadImg(d + 'gloss.webp')); }   // a built room: its exact light and reflections
    var mi = jobs.length; (r.mirrors || []).forEach(function (m) { jobs.push(loadImg(d + m.mask)); });   // what a mirror shows of each surface
    Promise.all(jobs).then(function (im) {
      var photo = im[0], W = photo.naturalWidth, H = photo.naturalHeight;
      var surfs = (r.surfaces || [{ name: 'floor', kind: 'floor' }]).map(function (s, i) {
        var mc = r.rendered ? canvasFrom(im[i + 1], W, H) : grow(canvasFrom(im[i + 1], W, H), 2), kind = s.kind || (s.name === 'floor' ? 'floor' : 'wall');
        return { name: s.name, label: s.label, kind: kind, maskCanvas: mc, Hm: s.Hm || null, quad: s.Hm ? null : (s.quad || autoQuad(mc, kind)), width: s.width || 3.0, scale: 1 };
      });
      setRoom({ id: r.id, label: r.label, demo: true, photo: canvasFrom(photo, W, H), W: W, H: H, surfaces: surfs,
                pre: r.rendered ? { shade: im[nS + 1], gloss: im[nS + 2] } : null,
                mirrors: (r.mirrors || []).map(function (m, i) { return { of: m.of, Hm: m.Hm, maskCanvas: canvasFrom(im[mi + i], W, H) }; }) });
      if (sState) applyState(sState);
      else defaultLooks(pid || S.pending);
      S.pending = null;
      history.replaceState(null, '', here('room=' + r.id)); track('room', r.id); markStrip();
      busy(false);
    }).catch(function (e) { console.error(e); track('error', 'room would not open: ' + (r && r.id)); busy(false); toast('Could not open that room.'); });
  }

  function openUpload(file) {
    var was = S.room && S.looks && (S.looks.floor || S.looks[S.sel]), keepId = was && was.id;   // the tile they were looking at goes on their own room
    // 17 Dec 2026: a step-by-step note of what this upload did on the shopper's phone (timings and sizes; never the photo)
    var t0 = performance.now(), D = [], sent = false;
    function step(x) { D.push(((performance.now() - t0) / 1000).toFixed(1) + 's ' + x); }
    function report() {
      if (sent || !SHOP) return; sent = true;
      try { fetch(STORE + '/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ shop: SHOP, type: 'diag', item: D.join(' | ') }) }).catch(function () {}); } catch (e) {}
    }
    step('file ' + (file.type || '?') + ' ' + Math.round(file.size / 1024) + 'KB ' + innerWidth + 'x' + innerHeight);
    setTimeout(function () { step('still waiting'); report(); }, 120000);
    showEditor(); busy(true, 'Reading your photo…');
    var url = URL.createObjectURL(file);
    loadImg(url).then(function (img) {
      var k = Math.min(1, 1650 / Math.max(img.naturalWidth, img.naturalHeight));
      var W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
      var photo = canvasFrom(img, W, H);
      step('photo ' + img.naturalWidth + 'x' + img.naturalHeight);
      busy(true, 'Finding your floor and walls…', 'Your photo is processed securely and never stored.');
      warmAI();
      var lens = window.ARQRGeom ? ARQRGeom.focalFromFile(file, W, H) : Promise.resolve(null);
      return Promise.all([parseRoom(photo), lens]).then(function (r) {
        var P = r[0], m = P && masksFrom(P, W, H), geo = null;
        step('ai ' + (P ? 'ok' : 'FAILED') + ' floor ' + !!(m && m.floor) + ' wall ' + !!(m && m.wall) + ' lens ' + (r[1] ? Math.round(r[1]) : 'none') + ' ids ' + idsSrc + ' floorpx ' + (P && P.ids ? Math.round(100 * P.ids.filter(function (v) { return v === 3 || ADE.ground.indexOf(v) >= 0; }).length / P.ids.length) + '%' : '-'));
        if (m && m.found && window.ARQRGeom) {
          try { geo = ARQRGeom.solveAuto(P.depth, { floor: m.floor, wall: m.wall }, W, H, { photo: photo, f: r[1] || undefined }); } catch (e) { console.warn('room measure failed', e); }
          // a door in the photo (about 2.05 m tall) corrects the guessed camera height, so every tile is its true size
          try {
            var ds = geo && ARQRGeom.doorScale && ARQRGeom.doorScale(geo, P.ids, P.w, P.h, W, H);
            if (ds && Math.abs(ds.k - 1) > 0.02) {
              var g2 = ARQRGeom.solve(P.depth, { floor: m.floor, wall: m.wall }, W, H, { f: geo.f, camH: geo.camH * ds.k });
              if (g2) { g2.scaleFrom = 'door'; geo = g2; }
            }
          } catch (e) { console.warn('door check failed', e); }
        }
        var surfs = geo ? measuredSurfaces(geo, m, W, H) : null, noFloor = !!(m && !m.found && m.wall);
        if (noFloor) surfs = [{ name: 'wall', kind: 'wall', maskCanvas: m.wall, quad: autoQuad(m.wall, 'wall'), width: 3.0, scale: 1 }];
        if (!surfs) {
          var fm = m && m.found ? m.floor : guessFloor(W, H);
          surfs = [{ name: 'floor', kind: 'floor', maskCanvas: fm, quad: autoQuad(fm, 'floor'), width: 3.0, scale: 1 }];
          if (m && m.wall) surfs.push({ name: 'wall', kind: 'wall', maskCanvas: m.wall, quad: autoQuad(m.wall, 'wall'), width: 3.0, scale: 1 });
        }
        if (P) surfs.forEach(function (sf) { if (sf.kind === 'wall') straightenCeiling(sf.maskCanvas, P); });
        if (P) { var flr = surfs.filter(function (sf) { return sf.kind === 'floor'; })[0]; surfs.forEach(function (sf) { if (sf.kind === 'wall') { try { straightenFloorLine(sf.maskCanvas, flr && flr.maskCanvas, P); } catch (e) { console.warn('floor line', e); } } }); }
        if (P && m && m.found) { try { surfs = addZones(surfs, P, W, H, geo); } catch (e) { console.warn('zones', e); } }
        setRoom({ id: 'upload', label: 'Your room', demo: false, photo: photo, W: W, H: H, surfaces: surfs, geo: geo });
        history.replaceState(null, '', here('')); markStrip();
        step('surfaces ' + surfs.map(function (x) { return x.name; }).join(',') + ' measured ' + !!geo);       // not the sample room's link any more (a refresh or share would open that)
        defaultLooks(S.pending || keepId); step('tile ' + (S.pending || keepId || 'none')); S.pending = null;
        setTimeout(function () { var c = $('#view').getBoundingClientRect(); step('shown ' + Math.round(c.width) + 'x' + Math.round(c.height)); report(); }, 2000);
        busy(false); track('upload', geo ? 'measured' : m && m.found ? 'found' : 'manual');
        var doubts = []; if (P && m && m.found) { try { doubts = findDoubts(P, W, H); } catch (e) { console.warn('doubts', e); } }
        if (doubts.length) askAbout(doubts);
        else if (m && m.found) toast('Floor and walls selected. Missed a spot? Use "Edit area" to fix it in seconds.');
        else if (noFloor) toast('No floor in this photo, so your tiles are shown on the walls. For the floor, take a photo with more floor in it.');
        else { toast('Tap your floor to select it.'); openEdit(); }
      });
    }).catch(function (e) { console.error(e); step('ERROR ' + String((e && (e.message || e.type)) || e).slice(0, 200)); report(); busy(false); toast('That photo could not be opened.'); });
  }
  // new surfaces for the open room, keeping what the shopper already chose
  function swapSurfaces(surfs) {
    var R = S.room, old = S.looks, wallLook = old.wall;
    R.surfaces.forEach(function (s) { engine.free(s.tex); });
    engine.free(R.tex.shade); engine.free(R.tex.gloss);
    R.surfaces = surfs;
    var lm = lightMaps(R); R.tex.shade = engine.texFrom(lm.shade); R.tex.gloss = engine.texFrom(lm.gloss);
    surfs.forEach(function (s) { s.tex = engine.texFrom(s.maskCanvas); });
    var looks = {};
    surfs.forEach(function (s) { var l = old[s.name] || (s.kind !== 'floor' ? wallLook : null); if (l) looks[s.name] = JSON.parse(JSON.stringify(l)); });
    S.looks = looks;
    if (!surfs.some(function (s) { return s.name === S.sel; })) S.sel = surfs[0].name;
    surfacesBar(); renderList(); layoutPane(); details(); render();
  }
  // a JPEG copy of the photo for the GPU, small enough for slow phone connections
  function jpegCopy(photo, w) {
    var k = Math.min(1, w / Math.max(photo.width, photo.height)), c = document.createElement('canvas');
    c.width = Math.round(photo.width * k); c.height = Math.round(photo.height * k);
    c.getContext('2d').drawImage(photo, 0, 0, c.width, c.height);
    return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.86); });
  }

  /* The room is read on our GPU server (roomseg on Modal): a strong room-parsing AI
     (OneFormer, ADE20K) finds floor, walls and every object; a depth AI measures the
     room. Nothing is stored. It wakes up when the shopper reaches for a photo. */
  var PARSER = 'https://ehtishampayoneer--arqr-roomseg-parser-web.modal.run', warmed = false;
  function warmAI() { if (warmed) return; warmed = true; fetch(PARSER + '/warm').catch(function () { warmed = false; }); }
  ['#drop', '#cameraBtn', '#phoneBtn'].forEach(function (sel) {
    var el = document.querySelector(sel); if (!el) return;
    ['pointerdown', 'focusin', 'dragenter', 'mouseenter'].forEach(function (ev) { el.addEventListener(ev, warmAI, { passive: true }); });
  });
  function parseRoom(photo) {
    var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 90000);
    return jpegCopy(photo, 1280).then(function (blob) {
      return fetch(PARSER + '/parse', { method: 'POST', body: blob, headers: { 'Content-Type': 'image/jpeg' }, signal: ctl && ctl.signal });
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return null;
      // 17 Dec 2026: Safari's fingerprinting protection adds noise to pixels read back from a canvas, which turned
      // class 6 (paving) into 5 or 7 and left a half-see-through, speckled floor on iPhones. The ids now come as plain
      // zlib bytes; the PNG is only a fallback, and then lone values are snapped back to their class.
      return idsFrom(j).then(function (ids) {
        var raw = atob(j.depth), n = j.dw * j.dh, D = new Float32Array(n), span = j.dmax - j.dmin;
        for (var q = 0; q < n; q++) D[q] = j.dmin + (raw.charCodeAt(2 * q) | (raw.charCodeAt(2 * q + 1) << 8)) / 65535 * span;
        var P = { ids: ids, w: j.w, h: j.h, depth: { w: j.dw, h: j.dh, data: D } };
        // floor and walls come with their edges already refined on the server
        return Promise.all([j.floor && loadImg('data:image/png;base64,' + j.floor), j.wall && loadImg('data:image/png;base64,' + j.wall)]).then(function (im2) {
          P.floorImg = im2[0]; P.wallImg = im2[1]; return P;
        });
      });
    }).catch(function (e) { console.warn('room parser unavailable', e); return null; }).then(function (v) { clearTimeout(timer); return v; });
  }
  var idsSrc = '';
  function idsFrom(j) {
    var n = j.w * j.h;
    if (j.labels_z && window.DecompressionStream) {
      var bin = atob(j.labels_z), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var st = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
      return new Response(st).arrayBuffer().then(function (b) {
        var ids = new Uint8Array(b); if (ids.length !== n) throw new Error('labels size'); idsSrc = 'plain';
        return ids;
      }).catch(function () { return idsFromPng(j); });
    }
    return idsFromPng(j);
  }
  function idsFromPng(j) {
    idsSrc = 'png';
    return loadImg('data:image/png;base64,' + j.labels).then(function (im) {
      var c = canvasFrom(im, j.w, j.h), d = c.getContext('2d').getImageData(0, 0, j.w, j.h).data, n = j.w * j.h, ids = new Uint8Array(n), cnt = new Uint32Array(256);
      for (var i = 0; i < n; i++) { ids[i] = d[i * 4]; cnt[ids[i]]++; }
      // noise: a rare value next to a common one is that common class
      var map = new Uint8Array(256);
      for (var v = 0; v < 256; v++) {
        map[v] = v;
        if (cnt[v] > n * 0.002) continue;
        var best = v, bc = cnt[v];
        for (var dv = -3; dv <= 3; dv++) { var w2 = v + dv; if (w2 >= 0 && w2 < 256 && cnt[w2] > bc) { bc = cnt[w2]; best = w2; } }
        map[v] = best;
      }
      for (i = 0; i < n; i++) ids[i] = map[ids[i]];
      return ids;
    });
  }
  // ADE20K ids -> a smooth mask at photo size
  var ADE = { wall: 0, floor: 3, ceiling: 5, ground: [6, 11, 13, 52, 54] };   // road, sidewalk, earth, path, runway
  function idMask(P, ids, W, H) {
    var c = document.createElement('canvas'); c.width = P.w; c.height = P.h;
    var g = c.getContext('2d'), id = g.createImageData(P.w, P.h), hit = 0;
    for (var i = 0; i < P.w * P.h; i++) { var on = ids.indexOf(P.ids[i]) >= 0; if (on) hit++; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = on ? 255 : 0; id.data[i * 4 + 3] = 255; }
    g.putImageData(id, 0, 0);
    var out = document.createElement('canvas'); out.width = W; out.height = H;
    var o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, W, H);
    return hit > P.w * P.h * 0.01 ? out : null;
  }
  function softMask(im, W, H) {
    if (!im) return null;
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, W, H);
    var d = g.getImageData(0, 0, W, H).data, n = 0; for (var i = 0; i < d.length; i += 64) if (d[i] > 127) n++;
    return n > W * H / 16 * 0.01 ? c : null;
  }
  function masksFrom(P, W, H) {
    var floor = P.floorImg ? softMask(P.floorImg, W, H) : idMask(P, [ADE.floor], W, H);
    if (!floor) floor = idMask(P, [ADE.floor].concat(ADE.ground), W, H);   // a patio, terrace or drive: its ground is the floor
    var wall = P.wallImg ? softMask(P.wallImg, W, H) : idMask(P, [ADE.wall], W, H);
    return { floor: floor, wall: wall, found: !!floor };
  }
  /* Where a wall meets the ceiling the line is always straight. The AI's edge there can
     wobble, so: find the columns where the wall's top edge touches ceiling, fit one straight
     line through them, and snap the edge to it. Curtains or cabinets that reach the ceiling
     are left alone (their edge does not touch ceiling). */
  /* Where a wall meets the floor the line is straight too. Behind shower glass or under clutter the AI's edge
     can step up and down, so the same straight-line fit is used at the bottom of each wall: above the line is
     wall, below it is floor (the floor's own selection is filled in to the line, so no gap is left). Objects
     standing there are never painted over. */
  function straightenFloorLine(c, fc, P) {
    if (!P || !P.ids) return;
    var W = c.width, H = c.height, g = c.getContext('2d'), id = g.getImageData(0, 0, W, H), d = id.data;
    var fg = fc && fc.getContext('2d'), fid = fg && fg.getImageData(0, 0, W, H), fd = fid && fid.data;
    function lab(x, y) { return P.ids[Math.min(P.h - 1, Math.floor(y * P.h / H)) * P.w + Math.min(P.w - 1, Math.floor(x * P.w / W))]; }
    var pts = [], bots = new Int32Array(W).fill(-1), below = new Uint8Array(W), probe = Math.max(4, Math.round(H / 150));
    for (var x = 0; x < W; x++) {
      for (var y = H - 1; y >= 0; y--) if (d[(y * W + x) * 4] > 127) { bots[x] = y; break; }
      if (bots[x] < 0 || bots[x] + probe >= H) continue;
      var Lb = lab(x, bots[x] + probe);
      if (Lb === ADE.floor || Lb === 58) { below[x] = 1; if (x % 2 === 0) pts.push([x, bots[x]]); }
    }
    if (pts.length < 40) return;
    var best = null, bestN = 0, tol = Math.max(3, H / 300), seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var it = 0; it < 300; it++) {
      var p1 = pts[(rnd() * pts.length) | 0], p2 = pts[(rnd() * pts.length) | 0]; if (Math.abs(p1[0] - p2[0]) < W * 0.05) continue;
      var a = (p2[1] - p1[1]) / (p2[0] - p1[0]), b = p1[1] - a * p1[0], n = 0;
      for (var k = 0; k < pts.length; k++) if (Math.abs(a * pts[k][0] + b - pts[k][1]) < tol) n++;
      if (n > bestN) { bestN = n; best = [a, b]; }
    }
    if (!best || bestN < pts.length * 0.4) return;
    var Sx = 0, Sy = 0, Sxx = 0, Sxy = 0, m = 0, x0 = W, x1 = 0;
    pts.forEach(function (q) { if (Math.abs(best[0] * q[0] + best[1] - q[1]) < tol) { Sx += q[0]; Sy += q[1]; Sxx += q[0] * q[0]; Sxy += q[0] * q[1]; m++; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; } });
    var A = (m * Sxy - Sx * Sy) / (m * Sxx - Sx * Sx), B = (Sy - A * Sx) / m;
    if (!isFinite(A)) return;
    var band = Math.max(12, Math.round(H / 35));
    for (x = Math.max(0, x0 - 4); x <= Math.min(W - 1, x1 + 4); x++) {
      if (!below[x] || Math.abs(bots[x] - (A * x + B)) > band) continue;
      var yl = A * x + B;
      for (y = Math.max(0, Math.floor(yl - band)); y < Math.min(H, Math.ceil(yl + band)); y++) {
        var L = lab(x, y); if (L !== ADE.floor && L !== ADE.wall && L !== 58) continue;     // never paint over an object
        var cov = Math.max(0, Math.min(1, yl + 0.5 - y)), i = (y * W + x) * 4, v = Math.round(255 * cov);
        d[i] = d[i + 1] = d[i + 2] = v;                                     // above the line: wall
        if (fd) { var fv = Math.max(fd[i], 255 - v); fd[i] = fd[i + 1] = fd[i + 2] = fv; }   // below it: floor
      }
    }
    g.putImageData(id, 0, 0);
    if (fg) fg.putImageData(fid, 0, 0);
  }
  function straightenCeiling(c, P) {
    if (!P || !P.ids) return;
    var W = c.width, H = c.height, g = c.getContext('2d'), id = g.getImageData(0, 0, W, H), d = id.data;
    function lab(x, y) { return P.ids[Math.min(P.h - 1, Math.floor(y * P.h / H)) * P.w + Math.min(P.w - 1, Math.floor(x * P.w / W))]; }
    var pts = [], tops = new Int32Array(W).fill(-1), ceilAbove = new Uint8Array(W), probe = Math.max(4, Math.round(H / 150));
    for (var x = 0; x < W; x++) {
      for (var y = 0; y < H; y++) if (d[(y * W + x) * 4] > 127) { tops[x] = y; break; }
      if (tops[x] > probe && lab(x, tops[x] - probe) === ADE.ceiling) { ceilAbove[x] = 1; if (x % 2 === 0) pts.push([x, tops[x]]); }
    }
    if (pts.length < 40) return;
    // robust straight line y = a x + b
    var best = null, bestN = 0, tol = Math.max(3, H / 300), seed = 1;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var it = 0; it < 300; it++) {
      var p1 = pts[(rnd() * pts.length) | 0], p2 = pts[(rnd() * pts.length) | 0]; if (Math.abs(p1[0] - p2[0]) < W * 0.05) continue;
      var a = (p2[1] - p1[1]) / (p2[0] - p1[0]), b = p1[1] - a * p1[0], n = 0;
      for (var k = 0; k < pts.length; k++) if (Math.abs(a * pts[k][0] + b - pts[k][1]) < tol) n++;
      if (n > bestN) { bestN = n; best = [a, b]; }
    }
    if (!best || bestN < pts.length * 0.5) return;
    var Sx = 0, Sy = 0, Sxx = 0, Sxy = 0, m = 0, x0 = W, x1 = 0;
    pts.forEach(function (q) { if (Math.abs(best[0] * q[0] + best[1] - q[1]) < tol) { Sx += q[0]; Sy += q[1]; Sxx += q[0] * q[0]; Sxy += q[0] * q[1]; m++; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; } });
    var A = (m * Sxy - Sx * Sy) / (m * Sxx - Sx * Sx), B = (Sy - A * Sx) / m;
    if (!isFinite(A)) return;
    var band = Math.max(12, Math.round(H / 40));
    for (x = Math.max(0, x0 - 4); x <= Math.min(W - 1, x1 + 4); x++) {
      if (!ceilAbove[x] || Math.abs(tops[x] - (A * x + B)) > band) continue;
      var yl = A * x + B;
      for (y = Math.max(0, Math.floor(yl - band)); y < Math.min(H, Math.ceil(yl + band)); y++) {
        var L = lab(x, y); if (L !== ADE.ceiling && L !== ADE.wall) continue;      // never paint over an object
        var cov = Math.max(0, Math.min(1, y + 0.5 - yl + 0.5)), i = (y * W + x) * 4;
        var v = Math.round(255 * cov); d[i] = d[i + 1] = d[i + 2] = v;     // above the line: ceiling; below: wall
      }
    }
    g.putImageData(id, 0, 0);
  }
  /* Kitchens and bathrooms on a customer's photo: the band of wall just above the worktop
     becomes the Splashback (up to 65 cm, or up to the wall cabinets / hood, measured in real
     centimetres on the wall's plane so its top edge is straight), and wall or floor seen
     through shower glass becomes the Shower wall / Shower floor. */
  var WORKTOP = [70, 45], BASE_UNIT = [10, 47, 71, 118, 129, 99], ABOVE_STOP = [10, 24, 133, 124, 118], GLASS = 58;
  function addZones(surfs, P, W, H, geo) {
    // distance from the camera at a pixel (only when the room was measured)
    function zAt(x, y) {
      if (!geo) return null; var dp = P.depth, i = Math.min(dp.h - 1, Math.floor(y * dp.h / H)) * dp.w + Math.min(dp.w - 1, Math.floor(x * dp.w / W)), d = dp.data[i];
      return d > geo.t ? geo.S / (d - geo.t) : null;
    }
    function lab(x, y) { return P.ids[Math.min(P.h - 1, Math.floor(y * P.h / H)) * P.w + Math.min(P.w - 1, Math.floor(x * P.w / W))]; }
    var out = [], extra = [], n = W * H, minPx = n * 0.004;
    function split(s, test, name, label, kind) {        // move the pixels `test` picks from s into a new surface
      var c = s.maskCanvas, g = c.getContext('2d'), id = g.getImageData(0, 0, W, H), d = id.data;
      var nc = document.createElement('canvas'); nc.width = W; nc.height = H; var ng = nc.getContext('2d'), nid = ng.createImageData(W, H), nd = nid.data, cnt = 0;
      for (var i = 0; i < n; i++) { nd[i * 4 + 3] = 255; if (d[i * 4] > 0 && test(i)) { nd[i * 4] = nd[i * 4 + 1] = nd[i * 4 + 2] = d[i * 4]; if (d[i * 4] > 127) cnt++; } }
      if (cnt < minPx) return;
      for (i = 0; i < n; i++) if (nd[i * 4] > 0) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0;
      g.putImageData(id, 0, 0); ng.putImageData(nid, 0, 0);
      extra.push({ name: name, label: label, kind: kind, maskCanvas: nc, Hm: s.Hm, quad: s.quad, width: s.width, scale: 1 });
    }
    function inv(M) { return E.inv3(M); }
    var nSplash = 0, nShower = 0;
    surfs.forEach(function (s) {
      out.push(s);
      if (s.kind === 'floor') {
        split(s, function (i) { return lab(i % W, (i / W) | 0) === GLASS; }, 'shower_floor', 'Shower floor', 'floor');
        return;
      }
      if (s.kind !== 'wall') return;
      // splashback band, column by column
      var band = new Uint8Array(n), Hi = s.Hm ? inv(s.Hm) : null;
      function v(x, y) { if (!Hi) return null; var w = Hi[2][0] * x + Hi[2][1] * y + Hi[2][2]; return (Hi[1][0] * x + Hi[1][1] * y + Hi[1][2]) / w; }
      var md = s.maskCanvas.getContext('2d').getImageData(0, 0, W, H).data, any = 0;
      for (var x = 0; x < W; x += 1) {
        var yc = -1;
        // the top of a worktop (or of a base unit, sink or hob the AI named instead) with wall just above
        var top = function (L) { return WORKTOP.indexOf(L) >= 0 || (Hi && BASE_UNIT.indexOf(L) >= 0); };
        for (var y = H - 1; y > 0; y--) { if (top(lab(x, y)) && md[((y - 1) * W + x) * 4] > 0) { yc = y; break; } }
        if (yc < 0) continue;
        while (yc > 0 && top(lab(x, yc - 1))) yc--;
        // only at worktop height: that rules out wall cabinets and tall units
        if (Hi) { var hv = v(x, yc); if (hv === null || hv < 0.7 || hv > 1.1) continue; }
        // a worktop against the wall is as far away as the wall just above it; an island is nearer
        var zc = zAt(x, Math.min(H - 1, yc + 4)), zw = zAt(x, Math.max(0, yc - 4));
        if (zc !== null && zw !== null && Math.abs(zc - zw) / zw > 0.12) continue;
        var v0 = v(x, yc), maxPx = Math.round(H * 0.22);
        for (y = yc - 1; y >= Math.max(0, yc - maxPx); y--) {
          if (ABOVE_STOP.indexOf(lab(x, y)) >= 0) break;
          if (v0 !== null) { var vv = v(x, y); if (vv !== null && Math.abs(vv - v0) > 0.65) break; }
          if (md[(y * W + x) * 4] > 0) { band[y * W + x] = 1; any++; }
        }
      }
      if (any > minPx) { split(s, function (i) { return band[i] === 1; }, nSplash ? 'splash' + (nSplash + 1) : 'splash', nSplash ? 'Splashback ' + (nSplash + 1) : 'Splashback', 'splash'); nSplash++; }
      // wall behind shower glass
      var before = extra.length;
      split(s, function (i) { return lab(i % W, (i / W) | 0) === GLASS; }, nShower ? 'shower' + (nShower + 1) : 'shower', nShower ? 'Shower wall ' + (nShower + 1) : 'Shower wall', 'shower');
      if (extra.length > before) nShower++;
    });
    return out.concat(extra);
  }

  function guessFloor(W, H) {
    var f = document.createElement('canvas'); f.width = W; f.height = H; var g = f.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, H * 0.62, W, H * 0.38); return f;
  }

  /* Measured surfaces: the floor and each wall get their true perspective from the
     depth AI and the photo's straight lines (geom.js), so tiles sit right with no dragging. */
  function measuredSurfaces(geo, m, W, H) {
    var surfs = [{ name: 'floor', kind: 'floor', maskCanvas: m.floor, Hm: geo.floor.Hm, quad: null, width: 3.0, scale: 1 }];
    if (!m.wall || !geo.walls.length) return surfs;
    var cx = W / 2, cy = H / 2, f = geo.f;
    var wd = m.wall.getContext('2d').getImageData(0, 0, W, H).data;
    function assign(walls) {
      var own = new Int8Array(W * H).fill(-1), cnt = walls.map(function () { return 0; });
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
        var i = y * W + x; if (wd[i * 4] < 128) continue;
        var rx = (x + 0.5 - cx) / f, ry = (y + 0.5 - cy) / f, bi = -1, bz = Infinity;
        for (var j = 0; j < walls.length; j++) { var n = walls[j].n, den = n[0] * rx + n[1] * ry + n[2]; if (den <= 1e-6) continue; var z = walls[j].d / den; if (z < bz) { bz = z; bi = j; } }
        own[i] = bi; if (bi >= 0) cnt[bi]++;
      }
      return { own: own, cnt: cnt };
    }
    var walls = geo.walls.slice(), a = assign(walls);
    var keep = walls.filter(function (w, j) { return a.cnt[j] > W * H * 0.02; });      // a sliver is not worth a tab
    if (!keep.length) return surfs;
    if (keep.length !== walls.length) { walls = keep; a = assign(walls); }
    var order = walls.map(function (w, j) { return j; }).sort(function (p, q) { return a.cnt[q] - a.cnt[p]; });
    var used = {};
    order.forEach(function (j, k) {
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var g = c.getContext('2d'), id = g.createImageData(W, H);
      for (var i = 0; i < W * H; i++) { var v = a.own[i] === j ? wd[i * 4] : 0; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
      g.putImageData(id, 0, 0);
      var base = { back: 'Back wall', left: 'Left wall', right: 'Right wall' }[walls[j].side] || 'Wall';
      used[base] = (used[base] || 0) + 1;
      surfs.push({ name: k ? 'wall' + (k + 1) : 'wall', label: used[base] > 1 ? base + ' ' + used[base] : base, kind: 'wall', maskCanvas: c, Hm: walls[j].Hm, quad: null, width: 3.0, scale: 1 });
    });
    return surfs;
  }

  /* first guess at the floor's perspective: the floor's far edge and the
     bottom of the photo, as a trapezoid the shopper can then fine-tune */
  function autoQuad(mask, kind) {
    var W = mask.width, H = mask.height, d = mask.getContext('2d').getImageData(0, 0, W, H).data;
    var minY = H, maxY = 0, minX = W, maxX = 0, sx = 0, n = 0;
    for (var y = 0; y < H; y += 4) for (var x = 0; x < W; x += 4) if (d[(y * W + x) * 4] > 128) { if (y < minY) minY = y; if (y > maxY) maxY = y; if (x < minX) minX = x; if (x > maxX) maxX = x; sx += x; n++; }
    if (!n) { minY = H * 0.6; maxY = H; minX = 0; maxX = W; sx = W / 2; n = 1; }
    var cx = sx / n;
    if (kind === 'wall') return [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];
    var top = minY + (maxY - minY) * 0.12, tw = W * 0.32;
    return [[cx - tw, top], [cx + tw, top], [cx + W * 0.95, H * 1.05], [cx - W * 0.95, H * 1.05]];
  }

  /* ================================================================ perspective */
  /* quad = image corners of a real rectangle: far-left, far-right, near-right,
     near-left. Its true width/depth ratio follows from where its sides meet
     (Zhang & He); then a homography maps metres on the surface to pixels. */
  function rectAspect(q, W, H) {
    var u0 = W / 2, v0 = H / 2;
    var m1 = [q[0][0], q[0][1], 1], m2 = [q[1][0], q[1][1], 1], m3 = [q[3][0], q[3][1], 1], m4 = [q[2][0], q[2][1], 1];
    function cr(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dt(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var k2 = dt(cr(m1, m4), m3) / dt(cr(m2, m4), m3), k3 = dt(cr(m1, m4), m2) / dt(cr(m3, m4), m2);
    var n2 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 * m2[2] - m1[2]], n3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 * m3[2] - m1[2]];
    var f2 = -((n2[0] * n3[0] - (n2[0] * n3[2] + n2[2] * n3[0]) * u0 + n2[2] * n3[2] * u0 * u0) + (n2[1] * n3[1] - (n2[1] * n3[2] + n2[2] * n3[1]) * v0 + n2[2] * n3[2] * v0 * v0)) / (n2[2] * n3[2]);
    var fDefault = 0.78 * Math.max(W, H);
    var f = (isFinite(f2) && f2 > Math.pow(0.45 * Math.max(W, H), 2) && f2 < Math.pow(3 * Math.max(W, H), 2)) ? Math.sqrt(f2) : fDefault;
    function quadf(n) { // n^T A n, A = K^-T K^-1
      var a = n[0] - u0 * n[2], b = n[1] - v0 * n[2];
      return (a * a + b * b) / (f * f) + n[2] * n[2];
    }
    var ar = Math.sqrt(quadf(n2) / quadf(n3));   // width / depth
    if (!isFinite(ar) || ar <= 0) ar = 1;
    return Math.max(0.15, Math.min(6, ar));
  }
  function surfaceH(s, W, H) {
    if (s.Hm && !s.quad) {   // measured from the photo's own lines: metres -> pixels, scaled by the tile-scale slider
      var k = s.scale || 1, M = s.Hm;
      var Hs = [[M[0][0] * k, M[0][1] * k, M[0][2]], [M[1][0] * k, M[1][1] * k, M[1][2]], [M[2][0] * k, M[2][1] * k, M[2][2]]];
      return { H: Hs, Hi: E.inv3(Hs), wm: 3, dm: 3 };
    }
    var q = s.quad, ar = rectAspect(q, W, H);
    var wm = (s.width || 3) * (s.scale || 1), dm = wm / ar;
    var Hm = E.homography([[0, 0], [wm, 0], [wm, dm], [0, dm]], q);   // metres -> pixels
    return { H: Hm, Hi: E.inv3(Hm), wm: wm, dm: dm };
  }

  /* ================================================================ light and reflections from the photo */
  function lightMaps(room) {
    var W = room.W, H = room.H, k = Math.min(1, 640 / W), w = Math.round(W * k), h = Math.round(H * k);
    var pc = canvasFrom(room.photo, w, h), pd = pc.getContext('2d').getImageData(0, 0, w, h).data;
    var L = new Float32Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var r = Math.pow(pd[i * 4] / 255, 2.2), g = Math.pow(pd[i * 4 + 1] / 255, 2.2), b = Math.pow(pd[i * 4 + 2] / 255, 2.2);
      L[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    var shade = new Float32Array(w * h).fill(0.5), cover = new Float32Array(w * h);
    // where the walls are, spread a little: floor within a few centimetres of a wall
    var wallM = new Float32Array(w * h);
    room.surfaces.forEach(function (s) {
      if (s.kind === 'floor') return;
      var wd = canvasFrom(s.maskCanvas, w, h).getContext('2d').getImageData(0, 0, w, h).data;
      for (var q = 0; q < w * h; q++) if (wd[q * 4] > 127) wallM[q] = 1;
    });
    var wallNear = blur(wallM, w, h, Math.max(2, Math.round(w * 0.012)));
    room.surfaces.forEach(function (s) {
      var md = canvasFrom(s.maskCanvas, w, h).getContext('2d').getImageData(0, 0, w, h).data, M = new Float32Array(w * h), LM = new Float32Array(w * h);
      for (var i = 0; i < w * h; i++) M[i] = md[i * 4] / 255;
      var Ls = s.kind !== 'floor' ? twoTone(s, L, M, w, h, k, room) : L;
      for (i = 0; i < w * h; i++) LM[i] = Ls[i] * M[i];
      // an area of one polished dark material (a marble-clad box) mirrors the room: keep only its broad light
      // 17 Dec 2026: on a shopper's own photo the old floor's pattern (paving bricks, old tiles) came through the new
      // tiles at 1.8% blur. Floors keep only broad light (6%); contact shadows still come from the narrow band below.
      var own = !room.pre && s.kind === 'floor';
      var rad = Math.max(3, Math.round(w * (s.smoothLight ? 0.07 : own ? 0.06 : 0.018))), r2 = Math.max(1, Math.round(w * 0.004));
      var bm = blur(M, w, h, rad), bl = blur(LM, w, h, rad);
      var bmN = own ? blur(M, w, h, Math.max(3, Math.round(w * 0.012))) : bm;
      var sm = blur(M, w, h, r2), sl = blur(LM, w, h, r2);
      var vals = []; for (i = 0; i < w * h; i += 7) if (M[i] > 0.6) vals.push(bl[i] / Math.max(bm[i], 1e-4));
      vals.sort(function (a, b) { return a - b; });
      var med = vals.length ? vals[Math.floor(vals.length * 0.6)] : 0.3;
      var base = s.kind === 'floor' ? 0.84 : 0.76;
      for (i = 0; i < w * h; i++) if (M[i] > 0.01) {
        var E1 = Math.min(1.6, Math.max(0.15, (bl[i] / Math.max(bm[i], 1e-4)) / med * base));
        // near furniture and skirting keep the photo's sharp contact shadows; in the open
        // floor the old pattern stays filtered out
        var near = s.smoothLight ? 0 : Math.min(1, Math.max(0, (1 - bmN[i]) * 5));
        if (near > 0) { var ratio = Math.min(1, (sl[i] / Math.max(sm[i], 1e-4)) / Math.max(1e-4, bl[i] / Math.max(bm[i], 1e-4))); E1 *= Math.max(0.55, 1 - near * (1 - Math.pow(ratio, 1.2))); }   // a contact shadow; never as dark as a black border inlay
        // floor right against a wall: a dark border strip there (black inlay, skirting) is not shadow
        if (s.kind === 'floor' && wallNear[i] > 0.02) E1 = Math.max(E1, base * 0.8);
        // shade is stored as sRGB of E/2: the shader doubles it back
        if (M[i] >= cover[i]) { shade[i] = E1 / 2; cover[i] = M[i]; }
      }
    });
    var sc = document.createElement('canvas'); sc.width = w; sc.height = h;
    var sg = sc.getContext('2d'), sd = sg.createImageData(w, h);
    for (i = 0; i < w * h; i++) { var v = Math.round(Math.pow(Math.min(1, shade[i]), 1 / 2.2) * 255); sd.data[i * 4] = sd.data[i * 4 + 1] = sd.data[i * 4 + 2] = v; sd.data[i * 4 + 3] = 255; }
    sg.putImageData(sd, 0, 0);
    // reflections: every floor pixel mirrors what stands on the floor above it
    var fl = room.surfaces.filter(function (s) { return s.kind === 'floor'; })[0];
    var gc = document.createElement('canvas'); gc.width = w; gc.height = h;
    if (fl) {
      var fm = canvasFrom(fl.maskCanvas, w, h).getContext('2d').getImageData(0, 0, w, h).data;
      var gd = gc.getContext('2d').createImageData(w, h);
      // walls are being re-tiled, so the floor must not mirror the old wall in the photo; furniture it still mirrors
      var wm = new Uint8Array(w * h);
      room.surfaces.forEach(function (s2) {
        if (s2.kind === 'floor') return;
        var wd2 = canvasFrom(s2.maskCanvas, w, h).getContext('2d').getImageData(0, 0, w, h).data;
        for (var q = 0; q < w * h; q++) if (wd2[q * 4] > 127) wm[q] = 1;
      });
      for (var x = 0; x < w; x++) {
        var base = -1;
        for (var y = 0; y < h; y++) {
          var j = y * w + x, isF = fm[j * 4] > 140;
          if (!isF) { base = y; continue; }
          if (base < 0) continue;
          var sy = 2 * base - y; if (sy < 0 || wm[sy * w + x]) continue;
          // fade with distance from what is reflected; applied in linear light, stored as sRGB
          var fade = Math.pow(Math.exp(-(y - base) / (h * 0.3)), 1 / 2.2);
          var si = (sy * w + x) * 4;
          gd.data[j * 4] = pd[si] * fade; gd.data[j * 4 + 1] = pd[si + 1] * fade; gd.data[j * 4 + 2] = pd[si + 2] * fade; gd.data[j * 4 + 3] = 255;
        }
      }
      var g2 = gc.getContext('2d'); g2.putImageData(gd, 0, 0);
      var gb = document.createElement('canvas'); gb.width = w; gb.height = h; var gbx = gb.getContext('2d');
      gbx.filter = 'blur(1.6px)'; gbx.drawImage(gc, 0, 0); gc = gb;
    }
    return { shade: sc, gloss: gc };
  }
  /* A wall in two materials (black marble to dado height, white above; tiles below, paint above) is not a
     wall in shadow. Its darker part is found by brightness, and it counts as a second material only when the
     split follows a height on the wall: then the darker part is brightened to match, so a new tile is not
     darkened there. Sunlight and shadows do not follow a height line, so they are kept. */
  function twoTone(s, L, M, w, h, k, room) {
    if (!s.Hm) return L;
    var Hi = surfaceH(s, room.W, room.H).Hi, n = w * h, i;
    var rz = Math.max(2, Math.round(w * 0.012)), zl0 = new Float32Array(n);
    for (i = 0; i < n; i++) zl0[i] = L[i] * M[i];
    var zm = blur(M, w, h, rz), zl = blur(zl0, w, h, rz), lg = new Float32Array(n), vv = new Float32Array(n), pts = [];
    for (i = 0; i < n; i++) {
      if (M[i] < 0.6) continue;
      lg[i] = Math.log(Math.max(1e-4, zl[i] / Math.max(zm[i], 1e-4)));
      var x = (i % w) / k, y = ((i / w) | 0) / k, d = Hi[2][0] * x + Hi[2][1] * y + Hi[2][2];
      vv[i] = (Hi[1][0] * x + Hi[1][1] * y + Hi[1][2]) / d;
      if (i % 3 === 0) pts.push(i);
    }
    if (pts.length < 200) return L;
    // two brightness levels (Otsu)
    var sorted = pts.map(function (q) { return lg[q]; }).sort(function (a, b) { return a - b; }), N = sorted.length, best = -1, t = 0, mLo = 0, mHi = 0, fLo = 0;
    var pre = [0]; for (i = 0; i < N; i++) pre.push(pre[i] + sorted[i]);
    for (var qn = 1; qn < 40; qn++) {
      var c = Math.floor(N * qn / 40), lo = pre[c] / c, hi = (pre[N] - pre[c]) / (N - c), wl = c / N, bv = wl * (1 - wl) * (hi - lo) * (hi - lo);
      if (bv > best) { best = bv; t = sorted[c]; mLo = lo; mHi = hi; fLo = wl; }
    }
    if (mHi - mLo < Math.log(2.2) || fLo < 0.08 || fLo > 0.92) return L;
    // does the split follow height on the wall?
    var vmin = Infinity, vmax = -Infinity;
    pts.forEach(function (q) { if (vv[q] < vmin) vmin = vv[q]; if (vv[q] > vmax) vmax = vv[q]; });
    if (!(vmax - vmin > 0.3)) return L;
    var B = 24, cnt = new Float32Array(B), low = new Float32Array(B);
    pts.forEach(function (q) { var bi = Math.min(B - 1, Math.floor((vv[q] - vmin) / (vmax - vmin) * B)); cnt[bi]++; if (lg[q] < t) low[bi]++; });
    var pure = 0, tot = 0;
    for (i = 0; i < B; i++) { if (!cnt[i]) continue; var f = low[i] / cnt[i]; tot += cnt[i]; if (f < 0.18 || f > 0.82) pure += cnt[i]; }
    if (pure / tot < 0.75) return L;
    // the darker material keeps only its broad light: polished black marble mirrors the room, and those
    // reflections are not light that falls on the new tile
    var gain = Math.exp(mHi - mLo), out = new Float32Array(L), Z = new Float32Array(n), ZL = new Float32Array(n);
    for (i = 0; i < n; i++) if (M[i] > 0.01 && lg[i] < t && lg[i] !== 0) Z[i] = 1;
    // right at the join the averaged brightness is in between: a dark pixel next to the dark material is that material
    var near = blur(Z, w, h, rz);
    for (i = 0; i < n; i++) if (M[i] > 0.01 && !Z[i] && near[i] > 0.04 && Math.log(Math.max(1e-4, L[i])) < t) Z[i] = 1;
    for (i = 0; i < n; i++) if (Z[i]) ZL[i] = L[i];
    var R = Math.max(6, Math.round(w * 0.06)), bz = blur(Z, w, h, R), bzl = blur(ZL, w, h, R);
    for (i = 0; i < n; i++) if (Z[i]) out[i] = bzl[i] / Math.max(bz[i], 1e-4) * gain;
    return out;
  }
  function blur(a, w, h, r) {   // separable box blur, three passes ~ gaussian
    var t = new Float32Array(a), u = new Float32Array(a.length);
    for (var p = 0; p < 2; p++) {
      for (var y = 0; y < h; y++) { var acc = 0, o = y * w; for (var x = -r; x < w; x++) { if (x + r < w) acc += t[o + x + r]; if (x - r - 1 >= 0) acc -= t[o + x - r - 1]; if (x >= 0) u[o + x] = acc / (2 * r + 1); } }
      for (x = 0; x < w; x++) { acc = 0; for (y = -r; y < h; y++) { if (y + r < h) acc += u[(y + r) * w + x]; if (y - r - 1 >= 0) acc -= u[(y - r - 1) * w + x]; if (y >= 0) t[y * w + x] = acc / (2 * r + 1); } }
    }
    return t;
  }

  /* ================================================================ room state */
  function setRoom(room) {
    if (S.ask && S.ask.room !== room) { S.ask = null; $('#ask').hidden = true; }
    if (S.room) { engine.free(S.room.tex.photo); engine.free(S.room.tex.shade); engine.free(S.room.tex.gloss); S.room.surfaces.forEach(function (s) { engine.free(s.tex); }); (S.room.mirrors || []).forEach(function (m) { engine.free(m.tex); }); }
    S.room = room; S.looks = {}; S.compare = null; S.sel = room.surfaces[0].name;
    var lm = room.pre ? room.pre : lightMaps(room);
    room.tex = { photo: engine.texFrom(room.photo), shade: engine.texFrom(lm.shade), gloss: engine.texFrom(lm.gloss) };
    room.surfaces.forEach(function (s) { s.tex = engine.texFrom(s.maskCanvas); });
    (room.mirrors || []).forEach(function (m) { m.tex = engine.texFrom(m.maskCanvas); });
    $('#editBtn').hidden = false;
    surfacesBar(); renderList(); layoutPane(); details(); render();
    $('#compareBtn').classList.remove('on'); $('#split').hidden = true;
  }
  function use(kind) { return kind === 'floor' ? 'floor' : 'wall'; }
  function curSurf() { return S.room.surfaces.filter(function (s) { return s.name === S.sel; })[0]; }
  function defaultLooks(pid) {
    var p = pid && S.byId[pid];
    // 17 Dec 2026: an uploaded photo always gets a tile at once (the demo had none chosen yet, so the old floor stayed)
    if (!p && S.room && S.room.id === 'upload') p = S.products.filter(function (x) { return (x.surfaces || []).indexOf('floor') >= 0; })[0] || S.products[0];
    if (p) { var s = S.room.surfaces.filter(function (x) { return p.surfaces.indexOf(use(x.kind)) >= 0; })[0]; if (s) { S.sel = s.name; choose(p); } }
    surfacesBar(); render();
  }
  function lookFor(p, prev) {
    prev = prev || {};
    var lay = p.layouts.indexOf(prev.layout) >= 0 ? prev.layout : p.layouts[0];
    var l = { id: p.id, layout: lay, rotation: prev.rotation || 0, groutColor: (p.grout && p.grout.color) || '#E6E1D8', groutWidth: p.grout ? p.grout.width : 0 };
    if (prev.mix && prev.mixId !== p.id && mixFits(p, S.byId[prev.mixId])) { l.mix = prev.mix; l.mixId = prev.mixId; l.mixK = prev.mixK; if (l.mix === 'chequer' && !/^(straight|diagonal)$/.test(l.layout)) l.layout = 'straight'; }
    return l;
  }
  function choose(p) {
    if (!$('#editBar').hidden) $('#doneEdit').click();
    var prev = S.looks[S.sel];
    if (S.compare && S.compare.picking) { S.compare.left = lookFor(p, prev); S.compare.picking = false; updateCompareTags(); }
    else S.looks[S.sel] = lookFor(p, prev);
    loadTex(p).then(function () { render(); });
    track('product', p.id);
    surfacesBar(); renderList(); layoutPane(); details();
  }
  function loadTex(p) {
    if (texCache[p.id]) return Promise.resolve(texCache[p.id]);
    return loadImg(texUrl(p)).then(function (im) { texCache[p.id] = engine.texFrom(im, true, null, p.kind === 'laid'); jointFor(p, im); return texCache[p.id]; });
  }

  /* 27 Dec 2026: cream joints vanish between cream or white tiles, and then every size looks like one plain floor.
     Where the tile is that pale and the shopper has not picked a joint colour, the joints go a shade darker. */
  function jointFor(p, im) {
    if (p.kind === 'laid' || !p.grout || p.grout.color !== '#E6E1D8' || p.jointSeen) return;
    p.jointSeen = 1;
    try {
      var c = document.createElement('canvas'); c.width = c.height = 8; var g = c.getContext('2d'); g.drawImage(im, 0, 0, 8, 8);
      var d = g.getImageData(0, 0, 8, 8).data, t = [0, 0, 0]; for (var i = 0; i < 256; i += 4) { t[0] += d[i] / 64; t[1] += d[i + 1] / 64; t[2] += d[i + 2] / 64; }
      if (Math.abs(0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2] - 225) > 38) return;
      p.grout.color = '#A9A49B';
      Object.keys(S.looks).forEach(function (k) { var l = S.looks[k]; if (l && l.id === p.id && l.groutColor === '#E6E1D8' && !l.ownJoint) l.groutColor = '#A9A49B'; });
      layoutPane();
    } catch (e) {}
  }

  /* ================================================================ render */
  var raf = 0;
  function render() { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
  function draw() {
    var R = S.room; if (!R) return;
    var passes = [];
    R.surfaces.forEach(function (s) {
      var g = surfaceH(s, R.W, R.H);
      function pass(look, side) {
        if (!look) return; var p = S.byId[look.id]; if (!p || !texCache[p.id]) { if (p) loadTex(p).then(render); return; }
        var k = s.scale || 1, hgt = s.kind !== 'floor' && s.Hm && look.height ? look.height / k : null;
        var pb = look.mix && S.byId[look.mixId];
        if (pb && !texCache[pb.id]) { loadTex(pb).then(render); pb = null; }
        function put(mask, Hi, gloss, extra) {
          var o = { mask: mask, Hi: Hi, product: p, atlas: texCache[p.id], look: look, useGloss: gloss, side: side };
          for (var k2 in extra) o[k2] = extra[k2];
          if (!pb) { passes.push(o); return; }
          var share = look.mix === 'chequer' ? 0.5 : (look.mixK || 0.5), b = {};
          o.mix = 1; o.mixMode = look.mix; o.mixK = share; passes.push(o);
          for (k2 in o) b[k2] = o[k2];
          b.mix = 2; b.atlas = texCache[pb.id]; b.product = Object.assign({}, pb, { size: p.size }); passes.push(b);
        }
        put(s.tex, g.Hi, s.kind === 'floor', { vmax: hgt });
        if (hgt && look.above) {                       // paint on the wall above the tiles
          var pa = S.byId[look.above];
          if (pa && texCache[pa.id]) passes.push({ mask: s.tex, Hi: g.Hi, product: pa, atlas: texCache[pa.id], look: { id: pa.id, layout: 'laid', rotation: 0 }, useGloss: false, side: side, vmin: hgt });
          else if (pa) loadTex(pa).then(render);
        }
        // a mirror in the room shows the same product, seen back to front
        (R.mirrors || []).forEach(function (m) {
          if (m.of !== s.name) return;
          var gm = surfaceH({ Hm: m.Hm, scale: s.scale }, R.W, R.H);
          put(m.tex, gm.Hi, false, {});
        });
      }
      if (S.compare && s.name === S.sel) { pass(S.compare.left, 'left'); pass(S.looks[s.name], 'right'); }
      else pass(S.looks[s.name]);
    });
    engine.render({ w: R.W, h: R.H, photo: R.tex.photo, shade: R.tex.shade, gloss: R.tex.gloss, passes: passes, split: S.compare ? S.compare.split : 0.5 });
    fitCanvas();
    overlay();
    var l = S.looks[S.sel], p = l && S.byId[l.id];
    $('#current').innerHTML = (curSurf().label || SURF_NAMES[S.sel] || S.sel) + ': ' + (p ? '<b>' + esc(p.name) + '</b>' + (mixOf(l) ? ' + <b>' + esc(mixOf(l).name) + '</b>' : '') + ' · ' + esc(LAYOUT_NAMES[l.layout] || '') + (mixOf(l) ? (l.mix === 'chequer' ? ', chequerboard' : ', mixed') : '') : 'original');
  }
  function fitCanvas() {
    var wrap = $('#canvasWrap'), R = S.room, cw = wrap.clientWidth, ch = wrap.clientHeight;
    var k = Math.min(cw / R.W, ch / R.H), w = Math.floor(R.W * k), h = Math.floor(R.H * k);
    [$('#view'), $('#overlay')].forEach(function (c) { c.style.width = w + 'px'; c.style.height = h + 'px'; });
    var ov = $('#overlay'); if (ov.width !== R.W) { ov.width = R.W; ov.height = R.H; }
    var sp = $('#split');
    if (S.compare) { var r = $('#view').getBoundingClientRect(), wr = wrap.getBoundingClientRect(); sp.style.left = (r.left - wr.left + r.width * S.compare.split) + 'px'; sp.style.top = (r.top - wr.top) + 'px'; sp.style.height = r.height + 'px'; sp.style.bottom = 'auto'; }
  }
  window.addEventListener('resize', function () { if (S.room) render(); });
  // phones: search and filters fold away behind a magnifier, so the photo keeps the screen
  (function () {
    var b = $('#findBtn'); if (!b) return;
    b.addEventListener('click', function () {
      var on = $('#panel').classList.toggle('showfind'); b.classList.toggle('on', on);
      if (on) { var t = document.querySelector('.ptabs button[data-tab="products"]'); if (t) t.click(); setTimeout(function () { $('#q').focus(); }, 50); }
      setTimeout(function () { if (S.room) render(); }, 30);
    });
  })();
  (function () {
    var b = $('#bigBtn'); if (!b) return;
    b.addEventListener('click', function () {
      var on = document.body.classList.toggle('bigview');
      b.setAttribute('aria-label', on ? 'Smaller picture' : 'Bigger picture'); b.classList.toggle('on', on);
      track('bigview', on ? 'on' : 'off'); setTimeout(function () { if (S.room) render(); }, 30);
    });
  })();

  /* ================================================================ surfaces bar */
  function surfacesBar() {
    if (!S.room) return;
    $('#surfaces').innerHTML = S.room.surfaces.map(function (s) {
      var l = S.looks[s.name];
      return '<button type="button" role="tab" data-s="' + s.name + '" class="' + (s.name === S.sel ? 'on' : '') + '"><i style="' + (l ? 'background-image:url(' + thumbUrl(l.id) + ')' : '') + '"></i>' + esc(s.label || SURF_NAMES[s.name] || s.name) + '</button>';
    }).join('');
  }
  $('#surfaces').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.sel = b.dataset.s; if (S.compare) toggleCompare(); surfacesBar(); renderList(); layoutPane(); details(); if ($('#canvasWrap').classList.contains('editing')) { setTool(S.tool); undoState(); } render(); });
  // tap the photo to pick the surface under your finger
  $('#canvasWrap').addEventListener('click', function (e) {
    if (!S.room || $('#canvasWrap').classList.contains('editing')) return;
    var p = toImg(e); if (!p) return;
    var hit = S.room.surfaces.filter(function (s) { return s.maskCanvas.getContext('2d').getImageData(p[0] | 0, p[1] | 0, 1, 1).data[0] > 128; })[0];
    if (hit && hit.name !== S.sel) { S.sel = hit.name; surfacesBar(); renderList(); layoutPane(); details(); render(); toast((hit.label || SURF_NAMES[hit.name] || hit.name) + ' selected'); }
  });
  function toImg(e) {
    var r = $('#view').getBoundingClientRect(); if (!r.width) return null;
    var x = (e.clientX - r.left) / r.width * S.room.W, y = (e.clientY - r.top) / r.height * S.room.H;
    return (x < 0 || y < 0 || x > S.room.W || y > S.room.H) ? null : [x, y];
  }

  /* ================================================================ product list */
  (function () {
    catChips();
  })();
  // only the categories this range has (rebuilt once the range has loaded)
  function catChips() {
    $('#catChips').innerHTML = Object.keys(CAT).filter(function (c) { return c === 'all' || S.products.some(function (p) { return p.category === c; }); }).map(function (c) { return '<button type="button" data-c="' + c + '" class="' + (c === 'all' ? 'on' : '') + '">' + CAT[c] + '</button>'; }).join('');
  }
  (function () {
  })();
  $('#catChips').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.cat = b.dataset.c; $$('#catChips button').forEach(function (x) { x.classList.toggle('on', x === b); }); renderList(); });
  ['#q', '#fColour', '#fFinish', '#fSort'].forEach(function (s) { $(s).addEventListener('input', renderList); });
  function renderList() {
    if (!S.products.length) return;
    var cols = S.products.map(function (p) { return p.colour; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort();
    if ($('#fColour').options.length === 1) $('#fColour').insertAdjacentHTML('beforeend', cols.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join(''));
    var kind = S.room ? use(curSurf().kind) : 'floor';
    var q = $('#q').value.trim().toLowerCase(), col = $('#fColour').value, fin = $('#fFinish').value, sort = $('#fSort').value;
    var list = S.products.filter(function (p) {
      return p.surfaces.indexOf(kind) >= 0 && (S.cat === 'all' || p.category === S.cat) && (!col || p.colour === col) && (!fin || p.finish === fin) &&
        (!q || (p.name + ' ' + p.collection + ' ' + p.colour + ' ' + p.category).toLowerCase().indexOf(q) >= 0);
    });
    list.sort(function (a, b) { return sort === 'price' ? a.price - b.price : sort === '-price' ? b.price - a.price : a.name.localeCompare(b.name); });
    var cur = S.room && S.looks[S.sel] && S.looks[S.sel].id;
    $('#plist').innerHTML = list.length ? list.map(function (p) { return card(p, p.id === cur); }).join('') : '<p class="empty">Nothing matches. Try another colour or category.</p>';
  }
  function card(p, on) {
    var fav = S.favs.indexOf(p.id) >= 0;
    return '<div class="prod' + (on ? ' on' : '') + '" data-p="' + p.id + '" role="button" tabindex="0">' +
      thumb(p) +
      '<button class="heart' + (fav ? ' on' : '') + '" type="button" data-fav="' + p.id + '" aria-label="Save to favourites"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" stroke="#191919" stroke-width="1.8" stroke-linejoin="round"/></svg></button>' +
      '<div class="meta"><b>' + esc(p.name) + '</b><small>' + (p.collection ? esc(p.collection) + ' · ' : '') + sizeTxt(p) + '</small>' + (p.price > 0 ? '<div class="price">' + money(perU(p.price)) + ' / ' + UL() + '</div>' : shownPrice(p) ? '<div class="price">' + shownPrice(p) + '</div>' : '') + '</div></div>';
  }
  /* 27 Dec 2026: every tile was a square in the list, a 2 x 6 too: a long tile now shows as rows of its own shape, joined */
  function thumb(p) {
    var img = '<img src="' + thumbUrl(p) + '" alt="" loading="lazy"', r = Math.max(p.size[0], p.size[1]) / Math.max(0.1, Math.min(p.size[0], p.size[1]));
    if (p.kind === 'laid' || p.category === 'paint' || r < 1.1 || (p.layouts || [])[0] === 'hex') return img + '>';
    var n = Math.min(12, Math.ceil(r)), out = ''; for (var i = 0; i < n; i++) out += img + ' style="aspect-ratio:' + r.toFixed(3) + '">';
    return '<span class="rows">' + out + '</span>';
  }
  function dims(z, name) {        // a shop that sells by the square foot reads its tiles in inches
    var q = z.map(function (v) { return Math.round(v / 2.54 * 4) / 4; });
    if (S.shop && S.shop.unit === 'sqft' && !/\d\s?(cm|mm)\b/i.test(name || '') && q.every(function (v, i) { return v > 0 && Math.abs(v * 2.54 - z[i]) < 0.12; })) return num(q[0]) + ' × ' + num(q[1]) + ' in';
    return num(z[0]) + ' × ' + num(z[1]) + ' cm';
  }
  function sizeTxt(p) { if (p.category === 'paint') return '2.5 L tin'; return p.kind === 'laid' ? (p.category === 'carpet' ? '4 m roll' : CAT[p.category] ? (p.category === 'tile' ? (p.one ? dims(p.one, p.name) : 'laid tile') : 'plank') : '') : dims(p.size, p.name); }
  function num(v) { return S.shop && /^(nl|de|fr)$/.test(S.shop.lang) ? String(v).replace('.', ',') : String(v); }   // 59,3 in Dutch
  document.addEventListener('click', function (e) {
    var h = e.target.closest('[data-fav]'); if (h) { e.stopPropagation(); fav(h.dataset.fav); return; }
    var c = e.target.closest('.prod'); if (c && S.room) { choose(S.byId[c.dataset.p]); }
  });
  function fav(id) {
    var i = S.favs.indexOf(id); if (i >= 0) S.favs.splice(i, 1); else { S.favs.push(id); track('favourite', id); }
    store('favs', S.favs); renderList(); savedPane(); toast(i >= 0 ? 'Removed from favourites' : 'Saved to favourites');
  }

  /* ================================================================ tabs */
  $('.ptabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || !b.dataset.tab) return; tab(b.dataset.tab); });
  function tab(t) { $$('.ptabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); }); $$('.pbody').forEach(function (p) { p.hidden = p.dataset.pane !== t; }); if (t === 'saved') savedPane(); if (t === 'details') details(); }

  /* ================================================================ pattern & grout */
  function layoutPane() {
    var l = S.room && S.looks[S.sel], p = l && S.byId[l.id];
    if (!p) { $('#layouts').innerHTML = '<p class="empty">Choose a product first.</p>'; $('#groutBox').hidden = true; $('#layoutHint').textContent = ''; return; }
    var all = p.kind === 'laid' ? ['laid'] : ['straight', 'brick', 'third', 'diagonal', 'vertical', 'herringbone', 'chevron', 'basket', 'hex'];
    $('#layouts').innerHTML = all.map(function (k) { var ok = p.layouts.indexOf(k) >= 0; return '<button type="button" data-l="' + k + '"' + (ok ? '' : ' disabled') + ' class="' + (l.layout === k ? 'on' : '') + '"><canvas width="128" height="88" data-icon="' + k + '"></canvas>' + LAYOUT_NAMES[k] + '</button>'; }).join('');
    $$('#layouts canvas').forEach(function (c) { icon(c, c.dataset.icon); });
    $('#rot').value = l.rotation; $('#rotOut').textContent = l.rotation + '°';
    mixPane(l, p);
    $('#groutBox').hidden = p.kind === 'laid';
    $('#grouts').innerHTML = GROUTS.map(function (g) { return '<button type="button" data-g="' + g + '" style="background:' + g + '" class="' + (l.groutColor.toLowerCase() === g.toLowerCase() ? 'on' : '') + '" aria-label="Grout ' + g + '"></button>'; }).join('') +
      '<label title="Any colour"><input type="color" id="gcustom" value="' + l.groutColor + '"></label>';
    $('#gw').value = l.groutWidth; $('#gwOut').textContent = l.groutWidth + ' mm';
    var s0 = curSurf(), wallish = s0.kind !== 'floor' && !!s0.Hm && p.category !== 'paint';
    $('#wallBox').hidden = !wallish;
    if (wallish) {
      $$('#heightSeg button').forEach(function (b) { b.classList.toggle('on', +b.dataset.h === (l.height || 0)); });
      $('#aboveBox').hidden = !l.height;
      $('#aboveSw').innerHTML = '<button type="button" class="keep' + (!l.above ? ' on' : '') + '" data-p="" title="Keep the wall as it is" aria-label="Keep the wall as it is"></button>' +
        S.products.filter(function (q) { return q.category === 'paint'; }).map(function (q) { return '<button type="button" data-p="' + q.id + '" title="' + esc(q.name) + '" aria-label="' + esc(q.name) + '" style="background-image:url(' + thumbUrl(q) + ');background-size:cover" class="' + (l.above === q.id ? 'on' : '') + '"></button>'; }).join('');
    }
    $('#layoutHint').textContent = p.category === 'paint' ? 'A flat matt paint finish. The room\'s own light and shadows stay on it.' : p.kind === 'laid' ? 'This is a photo-scan of the real floor as laid. Turn it to run the planks or tiles another way.' :
      p.layouts.length < 5 ? 'Patterns that suit a ' + p.size[0] + ' × ' + p.size[1] + ' cm tile are switched on. Long tiles also take herringbone.' : '';
  }
  function icon(c, k) {
    var i, g = c.getContext("2d"), W = c.width, H = c.height; g.fillStyle = "#EDE7DD"; g.fillRect(0, 0, W, H); g.strokeStyle = '#8D8478'; g.lineWidth = 2;
    function R(x, y, w, h) { g.strokeRect(x, y, w, h); }
    var s = 22;
    if (k === 'straight' || k === 'laid') for (var y = 0; y < H; y += s) for (var x = 0; x < W; x += s) R(x, y, s, s);
    else if (k === 'brick' || k === 'third') for (y = 0, i = 0; y < H; y += s / 2, i++) for (x = -s * 2; x < W; x += s * 2) R(x + (i * (k === 'brick' ? s : s * 2 / 3)) % (s * 2), y, s * 2, s / 2);
    else if (k === 'vertical') for (x = 0; x < W; x += s / 2) for (y = 0; y < H; y += s * 2) R(x, y, s / 2, s * 2);
    else if (k === 'diagonal') { g.save(); g.translate(W / 2, H / 2); g.rotate(Math.PI / 4); for (y = -80; y < 80; y += s) for (x = -80; x < 80; x += s) R(x, y, s, s); g.restore(); }
    else if (k === 'herringbone') { var L = 24, w = 8; for (var a = -10; a < 14; a++) for (var b2 = -4; b2 < 4; b2++) { var ox = (a + b2 * 3) * w, oy = (a - b2 * 3) * w; R(ox, oy, L, w); R(ox, oy + w, w, L); } }
    else if (k === 'chevron') { g.beginPath(); for (y = -40; y < H + 40; y += 12) for (x = 0; x < W; x += 24) { g.moveTo(x, y + 12); g.lineTo(x + 12, y); g.lineTo(x + 24, y + 12); } g.stroke(); for (x = 0; x < W; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } }
    else if (k === 'basket') for (y = 0; y < H; y += s) for (x = 0; x < W; x += s) { if (((x + y) / s) % 2) { R(x, y, s / 2, s); R(x + s / 2, y, s / 2, s); } else { R(x, y, s, s / 2); R(x, y + s / 2, s, s / 2); } }
    else if (k === 'hex') { var r = 11; for (y = 0, i = 0; y < H + r; y += r * 1.5, i++) for (x = (i % 2) * r * 0.866; x < W + r; x += r * 1.732) { g.beginPath(); for (var t = 0; t < 6; t++) { var an = Math.PI / 6 + t * Math.PI / 3; g.lineTo(x + r * Math.cos(an), y + r * Math.sin(an)); } g.closePath(); g.stroke(); } }
  }
  function setLook(k, v) { var l = S.looks[S.sel]; if (!l) return; l[k] = v; render(); }
  /* ---- two tiles in one pattern: a chequerboard, or a random mix. The second tile takes the
     first one's size and grout, so it has to be the same size. */
  function mixOf(l) { var b = l && l.mix && S.byId[l.mixId]; return b && mixFits(S.byId[l.id], b) ? b : null; }
  function mixFits(a, b) { return !!(a && b && a.id !== b.id && a.kind === 'tile' && b.kind === 'tile' && Math.max(a.size[0], a.size[1]) === Math.max(b.size[0], b.size[1]) && Math.min(a.size[0], a.size[1]) === Math.min(b.size[0], b.size[1])); }
  function mixChoices(p) {
    var kind = curSurf().kind === 'floor' ? 'floor' : 'wall';
    return S.products.filter(function (q) { return mixFits(p, q) && q.surfaces.indexOf(kind) >= 0; })
      .sort(function (a, b) { return (a.colour === p.colour) - (b.colour === p.colour); });   // other colours first: a mix is about contrast
  }
  function mixPane(l, p) {
    var box = $('#mixBox'), opts = p.kind === 'tile' ? mixChoices(p) : [];
    box.hidden = p.kind !== 'tile' || p.category === 'paint';
    if (box.hidden) return;
    var cheqOk = p.layouts.indexOf('straight') >= 0;
    $$('#mixSeg button').forEach(function (b) { b.classList.toggle('on', (b.dataset.m || '') === (l.mix || '')); b.disabled = !!b.dataset.m && (!opts.length || (b.dataset.m === 'chequer' && !cheqOk)); });
    $('#mixMore').hidden = !l.mix;
    if (!opts.length) { $('#mixMore').hidden = false; $('#mixSw').innerHTML = ''; $('#mixShare').hidden = true; $('#mixHint').textContent = 'No other tile in the range comes in ' + p.size[0] + ' × ' + p.size[1] + ' cm, so this one can\'t be mixed.'; return; }
    if (!l.mix) return;
    $('#mixShare').hidden = l.mix !== 'random';
    $$('#mixShare button').forEach(function (b) { b.classList.toggle('on', +b.dataset.k === (l.mixK || 0.5)); });
    $('#mixSw').innerHTML = opts.map(function (q) { return '<button type="button" data-p="' + q.id + '" title="' + esc(q.name) + '" aria-label="' + esc(q.name) + '" style="background-image:url(' + thumbUrl(q) + ')" class="' + (l.mixId === q.id ? 'on' : '') + '"></button>'; }).join('');
    var b = S.byId[l.mixId];
    $('#mixHint').textContent = b ? 'With ' + b.name + '. Both are ' + p.size[0] + ' × ' + p.size[1] + ' cm, so they share one grid.' : '';
  }
  $('#mixSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return; var l = S.looks[S.sel], p = l && S.byId[l.id]; if (!p) return;
    l.mix = b.dataset.m || null;
    if (l.mix) {
      if (!mixFits(p, S.byId[l.mixId])) l.mixId = mixChoices(p)[0].id;
      if (l.mix === 'random' && !l.mixK) l.mixK = 0.5;
      if (l.mix === 'chequer' && !/^(straight|diagonal)$/.test(l.layout)) l.layout = 'straight';
      loadTex(S.byId[l.mixId]).then(render);
    }
    track('mix', l.mix || 'none'); layoutPane(); details(); render();
  });
  $('#mixShare').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; setLook('mixK', +b.dataset.k); layoutPane(); details(); });
  $('#mixSw').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var q = S.byId[b.dataset.p];
    loadTex(q).then(render); setLook('mixId', q.id); layoutPane(); details();
  });
  $('#heightSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; setLook('height', +b.dataset.h || 0); layoutPane(); details(); });
  $('#aboveSw').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var id = b.dataset.p || null;
    if (id && !texCache[id]) loadTex(S.byId[id]).then(render);
    setLook('above', id); layoutPane();
  });
  $('#layouts').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || b.disabled) return; var l = S.looks[S.sel]; if (l && l.mix === 'chequer' && !/^(straight|diagonal)$/.test(b.dataset.l)) { l.mix = 'random'; l.mixK = l.mixK || 0.5; toast('A chequerboard needs a straight or diagonal grid, so this is now a random mix.'); } setLook('layout', b.dataset.l); layoutPane(); details(); });
  $('#rot').addEventListener('input', function (e) { $('#rotOut').textContent = e.target.value + '°'; setLook('rotation', +e.target.value); });
  $$('.quick button').forEach(function (b) { b.addEventListener('click', function () { setLook('rotation', +b.dataset.r); layoutPane(); }); });
  $('#grouts').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; setLook('ownJoint', 1); setLook('groutColor', b.dataset.g); layoutPane(); });
  $('#grouts').addEventListener('input', function (e) { if (e.target.id === 'gcustom') setLook('groutColor', e.target.value); });
  $('#gw').addEventListener('input', function (e) { $('#gwOut').textContent = e.target.value + ' mm'; setLook('groutWidth', +e.target.value); });

  /* ================================================================ details, calculator, actions */
  function details() {
    var l = S.room && S.looks[S.sel], p = l && S.byId[l.id], el = $('#details');
    if (!p) { el.innerHTML = '<p class="empty">Choose a product to see its details, work out how much you need and order a sample.</p>'; return; }
    var s = curSurf(), g = surfaceH(s, S.room.W, S.room.H);
    var typed = store('area.' + S.room.id + '.' + s.name), area = typed || (s.kind === 'floor' ? floorArea(s, g) : visibleArea(s, g));
    var waste = /diagonal|herringbone|chevron|hex/.test(l.layout) ? 15 : 10;
    el.innerHTML =
      '<div class="dhead"><img src="' + thumbUrl(p) + '" alt="" data-zoom="' + p.id + '" title="See it close up"><div><small>' + esc(p.collection) + ' · ' + esc(CAT[p.category] || p.category) + '</small><h2>' + esc(p.name) + '</h2>' +
      (p.price > 0 ? '<div class="dprice">' + money(perU(p.price)) + ' <span>per ' + UL() + '</span></div>' : shownPrice(p) ? '<div class="dprice">' + shownPrice(p) + '</div>' : '') + '</div></div>' +
      '<dl class="specs"><dt>Size</dt><dd>' + (p.kind === 'laid' ? (p.category === 'carpet' ? '4 m wide roll' : p.one ? dims(p.one, p.name) : 'As laid') : dims(p.size, p.name)) + '</dd><dt>Finish</dt><dd>' + esc(cap(p.finish)) + '</dd><dt>Colour</dt><dd>' + esc(p.colour) + '</dd>' +
      '<dt>Suits</dt><dd>' + p.surfaces.map(function (x) { return SURF_NAMES[x] || x; }).join(', ') + '</dd><dt>' + (p.category === 'paint' ? 'Tin covers' : 'Box covers') + '</dt><dd>' + areaTxt(p.box) + ' ' + UL() + (p.category === 'paint' ? ' (two coats)' : '') + '</dd>' + (l.layout ? '<dt>Pattern</dt><dd>' + LAYOUT_NAMES[l.layout] + (l.rotation ? ', ' + l.rotation + '°' : '') + (mixOf(l) ? ', ' + (l.mix === 'chequer' ? 'chequerboard' : 'random mix') + ' with ' + esc(mixOf(l).name) : '') + '</dd>' : '') + '</dl>' +
      '<div class="calc"><h3>How much do I need?</h3>' +
      '<div class="row">Area <input id="cArea" type="number" min="0.5" step="' + (sqft() ? 1 : 0.1) + '" value="' + areaTxt(area) + '"> ' + UL() + '</div>' +
      (typed ? '' : '<p class="calc-note">' + (s.kind === 'floor' ? 'The floor you can see in ' + (S.room.demo ? 'this photo' : 'your photo') + ', including under furniture' : 'The wall you can see in ' + (S.room.demo ? 'this photo' : 'your photo')) + (S.room.demo ? '' : ', so about right') + '. Change it if you know the exact size.</p>') +
      '<div class="row">Extra for cuts <select id="cWaste">' + [5, 10, 15, 20].map(function (w) { return '<option' + (w === waste ? ' selected' : '') + '>' + w + '</option>'; }).join('') + '</select> %</div>' +
      (mixOf(l) ? '<p class="calc-note" id="mixCalc"></p>' : '') + '<div class="res"><div><b id="rM2"></b><small>' + UL() + ' to order</small></div><div><b id="rBox"></b><small>' + (p.category === 'carpet' ? 'm² (roll)' : p.category === 'paint' ? 'tins' : 'boxes') + '</small></div><div><b id="rCost"></b><small>estimate</small></div></div></div>' +
      '<div class="acts">' +
      '<button class="btn" type="button" data-act="sample">Order a free sample</button>' +
      '<button class="btn dark" type="button" data-act="quote">Add to quote</button>' +
      '<button class="btn line" type="button" data-act="ar">View live in AR</button>' +
      '<button class="btn line" type="button" data-act="zoom">See it close up</button>' +
      '<button class="btn line" type="button" data-act="contact">Ask the store</button>' +
      (p.link ? '<a class="btn line" href="' + esc(p.link) + '" target="_blank" rel="noopener">See it in the shop</a>' : '') +
      '<button class="btn line" type="button" data-act="store">' + (S.shop && S.shop.site ? 'Visit the shop' : 'Find a showroom') + '</button>' +
      (S.quote.length ? '<button class="btn line full" type="button" data-act="sendquote">Send my quote (' + S.quote.length + ')</button>' : '') + '</div>';
    calc();
    $('#cArea').addEventListener('input', function () { store('area.' + S.room.id + '.' + s.name, (+$('#cArea').value || 0) / (sqft() ? FT : 1)); calc(); });
    $('#cWaste').addEventListener('input', calc);
    function calc() {
      var a = (+$('#cArea').value || 0) / (sqft() ? FT : 1), w = +$('#cWaste').value / 100, need = a * (1 + w);
      var pb = mixOf(l), sb = pb ? (l.mix === 'chequer' ? 0.5 : (l.mixK || 0.5)) : 0;
      var boxes = p.category === 'carpet' ? Math.ceil(need * 10) / 10 : Math.ceil(need * (1 - sb) / p.box);
      var m2 = p.category === 'carpet' ? boxes : boxes * p.box;
      S.calcB = null;
      if (pb) {
        var bb = Math.ceil(need * sb / pb.box); S.calcB = { id: pb.id, name: pb.name, boxes: bb, m2: bb * pb.box, cost: bb * pb.box * pb.price };
        $('#mixCalc').textContent = Math.round((1 - sb) * 100) + '% ' + p.name + ' (' + boxes + ' boxes) and ' + Math.round(sb * 100) + '% ' + pb.name + ' (' + bb + ' boxes).';
      }
      var cost = m2 * p.price + (S.calcB ? S.calcB.cost : 0);
      $('#rM2').textContent = areaTxt(m2 + (S.calcB ? S.calcB.m2 : 0)) + ''; $('#rBox').textContent = boxes + (S.calcB ? ' + ' + S.calcB.boxes : ''); $('#rCost').textContent = money(cost).replace(/\.\d+$/, '');
      S.calc = { area: a, waste: w * 100, boxes: boxes, m2: m2, cost: m2 * p.price };
    }
  }
  function visibleArea(s, g) {
    if (s._area && s._areaKey === JSON.stringify(g.Hi)) return s._area;
    var m = s.maskCanvas.getContext('2d').getImageData(0, 0, s.maskCanvas.width, s.maskCanvas.height).data, W = s.maskCanvas.width, Hh = s.maskCanvas.height, Hi = g.Hi, st = 6, a = 0;
    function M(x, y) { var w = Hi[2][0] * x + Hi[2][1] * y + Hi[2][2]; return [(Hi[0][0] * x + Hi[0][1] * y + Hi[0][2]) / w, (Hi[1][0] * x + Hi[1][1] * y + Hi[1][2]) / w]; }
    for (var y = 0; y < Hh - st; y += st) for (var x = 0; x < W - st; x += st) {
      if (m[(y * W + x) * 4] < 128) continue;
      var p = M(x, y), px = M(x + st, y), py = M(x, y + st);
      var A = Math.abs((px[0] - p[0]) * (py[1] - p[1]) - (px[1] - p[1]) * (py[0] - p[0]));
      if (isFinite(A) && A < 4) a += A;
    }
    s._area = Math.max(1, Math.round(a * 10) / 10); s._areaKey = JSON.stringify(g.Hi); return s._area;
  }
  // the floor's whole outline in metres: the hull of every floor point seen, so the floor
  // under a sofa or bed counts too (it needs tiles as well)
  function floorArea(s, g) {
    if (s._farea && s._fareaKey === JSON.stringify(g.Hi)) return s._farea;
    var c = s.maskCanvas, W = c.width, H = c.height, m = c.getContext('2d').getImageData(0, 0, W, H).data, Hi = g.Hi, st = 6, pts = [];
    function M(x, y) { var w = Hi[2][0] * x + Hi[2][1] * y + Hi[2][2]; return [(Hi[0][0] * x + Hi[0][1] * y + Hi[0][2]) / w, (Hi[1][0] * x + Hi[1][1] * y + Hi[1][2]) / w]; }
    for (var y = 0; y < H - st; y += st) for (var x = 0; x < W - st; x += st) {
      if (m[(y * W + x) * 4] < 128) continue;
      var p = M(x, y), px = M(x + st, y), py = M(x, y + st);
      var A = Math.abs((px[0] - p[0]) * (py[1] - p[1]) - (px[1] - p[1]) * (py[0] - p[0]));
      if (isFinite(A) && A < 0.06) pts.push(p);                 // skip points near the horizon: too far to be sure of
    }
    if (pts.length < 3) return visibleArea(s, g);
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], hi = [];
    pts.forEach(function (p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
    for (var i = pts.length - 1; i >= 0; i--) { var p2 = pts[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p2) <= 0) hi.pop(); hi.push(p2); }
    var hull = lo.slice(0, -1).concat(hi.slice(0, -1)), a = 0;
    for (var k = 0; k < hull.length; k++) { var q = hull[k], r = hull[(k + 1) % hull.length]; a += q[0] * r[1] - r[0] * q[1]; }
    a = Math.abs(a) / 2;
    s._farea = Math.max(visibleArea(s, g), Math.round(a * 10) / 10); s._fareaKey = JSON.stringify(g.Hi); return s._farea;
  }
  function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : ''; }
  $('#details').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act],[data-zoom]'); if (!b) return;
    var l = S.looks[S.sel], p = S.byId[l.id], a = b.dataset.act || 'zoom';
    if (a === 'sample') leadForm('sample', p);
    else if (a === 'contact') leadForm('contact', p);
    else if (a === 'quote') { S.quote = S.quote.filter(function (x) { return x.id !== p.id; }); S.quote.push({ id: p.id, name: p.name, m2: S.calc.m2, boxes: S.calc.boxes, cost: S.calc.cost, layout: l.layout });
      if (S.calcB) { S.quote = S.quote.filter(function (x) { return x.id !== S.calcB.id; }); S.quote.push({ id: S.calcB.id, name: S.calcB.name, m2: S.calcB.m2, boxes: S.calcB.boxes, cost: S.calcB.cost, layout: l.layout }); }
      store('quote', S.quote); track('quote', p.id); toast('Added to your quote'); details(); }
    else if (a === 'sendquote') leadForm('quote', p);
    else if (a === 'ar') openAR();
    else if (a === 'store') showroom();
    else if (a === 'zoom') closeUp(p);
  });
  $('#arBtn').addEventListener('click', openAR);
  $('#removeBtn').addEventListener('click', function () { delete S.looks[S.sel]; surfacesBar(); renderList(); layoutPane(); details(); render(); toast('Back to the original'); });

  /* ================================================================ dialogs */
  function modal(html, wide) { $('#dlg').className = 'dlg' + (wide ? ' wide' : ''); $('#dlg').innerHTML = '<button class="x" type="button" data-close aria-label="Close">✕</button>' + html; $('#modal').hidden = false; }
  function closeModal() { $('#modal').hidden = true; $('#dlg').innerHTML = ''; clearInterval(S.poll); }
  $('#modal').addEventListener('click', function (e) { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  function leadForm(kind, p) {
    var titles = { sample: 'Order a free sample', contact: 'Ask the store', quote: 'Send my quote', list: 'Email me my list' };
    var lines = { sample: 'We post a sample of ' + p.name + ' so you can see it in your own light.', contact: 'A question about ' + p.name + '? The store replies within one working day.',
      quote: 'The store prices your list and replies within one working day.', list: 'Your favourites and designs, in your inbox.' };
    var summary = kind === 'quote' ? S.quote.map(function (q) { return '• ' + q.name + ': ' + areaTxt(q.m2) + ' ' + UL() + ', ' + q.boxes + ' boxes (' + LAYOUT_NAMES[q.layout] + ')'; }).join('\n')
      : kind === 'list' ? S.favs.map(function (id) { return '• ' + (S.byId[id] || {}).name; }).join('\n') : '';
    modal('<h2>' + titles[kind] + '</h2><p>' + esc(lines[kind]) + '</p><form class="form" id="lead">' +
      '<input name="name" required placeholder="Your name" autocomplete="name"><input name="email" type="email" required placeholder="Email" autocomplete="email">' +
      '<input name="phone" placeholder="Phone or WhatsApp (optional)" autocomplete="tel">' +
      (kind === 'sample' ? '<input name="address" required placeholder="Postal address for the sample" autocomplete="street-address">' : '') +
      '<textarea name="note" placeholder="Anything to add? Room size, timing…">' + esc(summary) + '</textarea>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:var(--ink-soft)"><input type="checkbox" name="optin" style="width:auto;margin-top:3px"> Send me offers on the products I saved. You can stop any time.</label>' +
      '<button class="btn" type="submit">' + (kind === 'sample' ? 'Send me the sample' : 'Send') + '</button><small style="color:var(--ink-soft)">' + (S.shop ? 'Your request goes to ' + esc(S.shop.name || 'the store') + '.' : 'Demo store: your request goes to the ARQR360 team.') + '</small></form>');
    $('#lead').addEventListener('submit', function (e) {
      e.preventDefault(); var f = new FormData(e.target), btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Sending…';
      var l = S.looks[S.sel] || {};
      var msg = (S.shop ? 'Store: ' + (S.shop.name || '') + ' (' + SHOP + ')\n' : '') + 'Tile & Floor Studio: ' + titles[kind] + '\nProduct: ' + (p ? p.name + ' (' + p.id + ')' : '-') + '\nRoom: ' + (S.room ? S.room.label : '-') + ', ' + (SURF_NAMES[S.sel] || S.sel) +
        '\nPattern: ' + (LAYOUT_NAMES[l.layout] || '-') + ', ' + (l.rotation || 0) + '°, grout ' + (l.groutColor || '-') + ' ' + (l.groutWidth || 0) + ' mm' +
        (S.calc ? '\nNeeds: ' + areaTxt(S.calc.m2) + ' ' + UL() + ', ' + S.calc.boxes + ' boxes, about ' + money(S.calc.cost) : '') +
        (f.get('address') ? '\nPost the sample to: ' + f.get('address') : '') + '\nOffers: ' + (f.get('optin') ? 'yes' : 'no') + '\n\n' + (f.get('note') || '');
      // the store's dashboard gets the request even if the email step fails
      track('lead', kind);
      if (SHOP && SHOP !== 'preview') fetch(STORE + '/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shop: SHOP, kind: kind, name: f.get('name'), email: f.get('email'), phone: f.get('phone'), product: p ? p.name : '', message: msg }) }).catch(function () {});
      fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.get('name'), email: f.get('email'), phone: f.get('phone'), message: msg, sample: kind === 'sample' }) })
        .then(function (r) { return r.json(); }).then(function (r) {
          if (!r.ok) throw new Error(r.error);
          closeModal(); toast(kind === 'sample' ? 'Sample ordered. Check your email.' : 'Sent. The store will reply soon.');
          if (kind === 'quote') { S.quote = []; store('quote', S.quote); details(); }
        }).catch(function () { btn.disabled = false; btn.textContent = 'Try again'; toast('That did not send. Try again.'); });
    });
  }
  function showroom() {
    if (S.shop && S.shop.site) { window.open(S.shop.site, '_blank', 'noopener'); return; }
    modal('<h2>Find a showroom</h2><p>This is a demo store. On a real store\'s site this lists its showrooms with opening hours and directions.</p>' +
      '<div class="specs" style="grid-template-columns:1fr"><b>Demo Tile & Floor Co.</b><span>Monday to Saturday, 9:00 to 18:00</span><span>See every product in this studio at full size, with samples to take home.</span></div>' +
      '<button class="btn" type="button" id="bookVisit">Book a showroom visit</button>');
    $('#bookVisit').addEventListener('click', function () { leadForm('contact', S.byId[S.looks[S.sel].id]); });
  }
  function closeUp(p) {
    modal('<h2>' + esc(p.name) + ', close up</h2><p>Real photo-scan. Change the light the way it changes in a room through the day.</p><div class="zoom"><canvas id="zc" width="900" height="600"></canvas></div>' +
      '<div class="seg" id="zlight" style="margin-top:10px"><button class="on" data-l="day" type="button">Daylight</button><button data-l="warm" type="button">Warm lamps</button><button data-l="eve" type="button">Evening</button></div>' +
      '<label class="mini" style="margin-left:10px">Zoom <input type="range" id="zz" min="1" max="4" step="0.1" value="1.6"></label>', true);
    loadImg(texUrl(p)).then(function (im) {
      var c = $('#zc'), g = c.getContext('2d'), light = 'day';
      function drawZ() {
        var z = +$('#zz').value, sw = im.naturalWidth / z / (p.kind === 'tile' ? 2 : 1), sh = sw * c.height / c.width;
        g.filter = light === 'warm' ? 'sepia(.25) saturate(1.1) brightness(.97)' : light === 'eve' ? 'brightness(.72) sepia(.18)' : 'none';
        g.drawImage(im, 0, 0, sw, sh, 0, 0, c.width, c.height); g.filter = 'none';
      }
      drawZ();
      $('#zz').addEventListener('input', drawZ);
      $('#zlight').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; light = b.dataset.l; $$('#zlight button').forEach(function (x) { x.classList.toggle('on', x === b); }); drawZ(); });
    });
  }

  /* ================================================================ live AR: a true-size patch */
  var arEngine = null;
  function openAR() {
    var l = S.looks[S.sel], p = l && S.byId[l.id];
    if (!p) return toast('Choose a product first');
    var wall = curSurf().kind !== 'floor', size = 2.4, N = 2048;
    busy(true, 'Making your AR sample…');
    loadTex(p).then(function () {
      var c = document.createElement('canvas');
      if (!arEngine) arEngine = new E.Engine(c);
      var eng = arEngine, k = size / N;
      var atlas = eng.texFrom(null, false, [0, 0, 0]);
      return loadImg(texUrl(p)).then(function (im) {
        var tex = eng.texFrom(im, true, null, p.kind === 'laid');
        eng.render({ w: N, h: N, photo: eng.white, shade: null, gloss: null, split: 0.5,
          passes: [{ mask: eng.white, Hi: [[k, 0, 0], [0, k, 0], [0, 0, 1]], product: p, atlas: tex, look: l, flat: true }] });
        return new Promise(function (res) { eng.canvas.toBlob(res, 'image/jpeg', 0.9); }).then(function (b) { eng.free(tex); eng.free(atlas); return b.arrayBuffer(); });
      });
    }).then(function (buf) {
      var glb = window.ARQRTileGLB.patchGLB(new Uint8Array(buf), size, wall, p.finish === 'polished' ? 0.15 : p.finish === 'glazed' ? 0.25 : p.finish === 'satin' ? 0.45 : 0.8);
      var url = URL.createObjectURL(glb); busy(false); track('ar', p.id);
      var link = location.origin + here('p=' + p.id, true);
      modal('<h2>' + esc(p.name) + ' in your room</h2><p>A 2.4 × 2.4 m patch at true size. On your phone, tap the button and point at the ' + (wall ? 'wall' : 'floor') + '.</p>' +
        '<model-viewer id="mv" src="' + url + '" ar ar-modes="webxr scene-viewer quick-look" ar-placement="' + (wall ? 'wall' : 'floor') + '" ar-scale="fixed" camera-controls touch-action="pan-y" camera-orbit="0deg 60deg 4m" shadow-intensity="0.6" exposure="1">' +
        '<button slot="ar-button" class="btn" style="position:absolute;left:50%;bottom:14px;transform:translateX(-50%)">Place it in my room</button></model-viewer>' +
        '<div class="qr" style="margin-top:14px" id="arqr"></div>', true);
      if (!/Android|iPhone|iPad/i.test(navigator.userAgent)) {
        var qr = qrcode(0, 'M'); qr.addData(link); qr.make();
        $('#arqr').innerHTML = '<img alt="QR code" src="' + qr.createDataURL(6, 2) + '"><div><b>On a computer?</b><p>Scan this with your phone to open ' + esc(p.name) + ' there and place it in your room.</p></div>';
      }
    }).catch(function (e) { console.error(e); busy(false); toast('AR could not start on this device.'); });
  }

  /* ================================================================ compare */
  $('#compareBtn').addEventListener('click', toggleCompare);
  function toggleCompare() {
    if (S.compare) { S.compare = null; $('#split').hidden = true; $('#compareBtn').classList.remove('on'); render(); return; }
    if (!S.looks[S.sel]) return toast('Choose a product first, then compare');
    S.compare = { split: 0.5, left: null, picking: false }; $('#split').hidden = false; $('#compareBtn').classList.add('on');
    updateCompareTags(); render();
    toast('Drag the handle. Tap "Compare with…" to put a second product on the left.');
  }
  function updateCompareTags() {
    if (!S.compare) return;
    var r = S.byId[S.looks[S.sel].id];
    $('#tagL').innerHTML = S.compare.left ? esc(S.byId[S.compare.left.id].name) : 'Before <u style="pointer-events:auto;cursor:pointer" id="cmpPick">· compare with…</u>';
    $('#tagR').textContent = r ? r.name : '';
    var pk = $('#cmpPick'); if (pk) pk.addEventListener('click', function (e) { e.stopPropagation(); S.compare.picking = true; tab('products'); toast('Now tap the product for the left side'); });
  }
  (function () {
    var drag = false, sp = $('#split');
    sp.addEventListener('pointerdown', function (e) { drag = true; sp.setPointerCapture(e.pointerId); });
    sp.addEventListener('pointermove', function (e) { if (!drag) return; var r = $('#view').getBoundingClientRect(); S.compare.split = Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width)); render(); });
    sp.addEventListener('pointerup', function () { drag = false; });
  })();

  /* ================================================================ edit area: auto, tap, brush, lasso */
  S.tool = 'magic'; S.mode = 'add';
  $('#editBtn').addEventListener('click', openEdit);
  function openEdit() {
    if (S.ask) endAsk();
    S.room.edited = true; track('edit', S.sel);
    $('#editBar').hidden = false; $('.stage-bar').hidden = true; $('#canvasWrap').classList.add('editing');
    S.room.surfaces.forEach(function (s) { if (!s.autoMask) s.autoMask = copyMask(s.maskCanvas); s.undo = s.undo || []; s.redo = s.redo || []; });
    $('#scale').value = Math.round((curSurf().scale || 1) * 100);
    setTool(S.tool); undoState(); samReady(S.room).catch(function () {});     // the tap tool gets ready in the background
  }
  $('#doneEdit').addEventListener('click', function () {
    $('#editBar').hidden = true; $('.stage-bar').hidden = false; $('#canvasWrap').classList.remove('editing');
    if (S.room.dirtyLight && !S.room.pre) {                    // the room's light follows the new areas
      engine.free(S.room.tex.shade); engine.free(S.room.tex.gloss);
      var lm = lightMaps(S.room); S.room.tex.shade = engine.texFrom(lm.shade); S.room.tex.gloss = engine.texFrom(lm.gloss);
    }
    S.room.dirtyLight = false; overlay(); details(); render();
  });
  function setTool(t) {
    S.tool = t; var w = $('#canvasWrap');
    ['magic', 'brush', 'lasso', 'persp'].forEach(function (x) { w.classList.toggle(x, x === t); });
    $$('#toolSeg button').forEach(function (x) { x.classList.toggle('on', x.dataset.tool === t); });
    $('#modeSeg').hidden = t === 'persp'; $('#brushBox').hidden = t !== 'brush'; $('#scaleBox').hidden = t !== 'persp';
    if (t === 'persp') { var s = curSurf(); if (s.Hm && !s.quad) quadFromH(s); }
    tip(); overlay();
  }
  function tip() {
    var add = S.mode === 'add', T = {
      magic: add ? 'Tap anything the tiles should cover: it is picked right up to its edges.' : 'Tap anything the tiles should not cover.',
      brush: add ? 'Paint over a missed spot.' : 'Paint over what should stay as it is.',
      lasso: add ? 'Draw around an area to add it.' : 'Draw around an area to take it out.',
      persp: "Drag the corners onto the room's lines, then set the tile scale."
    };
    var et = $('#editTip'); et.textContent = '';
    if (S.samBusy && S.tool === 'magic') { var sp = document.createElement('span'); sp.textContent = 'Getting the tap tool ready…'; et.appendChild(sp); et.appendChild(document.createTextNode(' ')); }
    var s2 = document.createElement('span'); s2.textContent = T[S.tool]; et.appendChild(s2);
  }
  $('#toolSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setTool(b.dataset.tool); });
  $('#modeSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.mode = b.dataset.mode; $$('#modeSeg button').forEach(function (x) { x.classList.toggle('on', x === b); }); tip(); });
  $('#scale').addEventListener('input', function (e) { curSurf().scale = e.target.value / 100; render(); });
  $('#resetArea').addEventListener('click', function () {
    var s = curSurf(); if (!s.autoMask) return;
    remember(s); pasteMask(s.maskCanvas, s.autoMask); maskChanged(s); toast('Back to the automatic selection');
  });
  // a separate area on the chosen surface (a splashback on a wall, a shower tray or zone on a floor),
  // with the same measured perspective; the shopper then taps, brushes or lassoes it
  $('#newArea').addEventListener('click', function () {
    var base = curSurf(), R = S.room, floor = base.kind === 'floor', n = 1;
    var stem = floor ? 'zone' : 'splash';
    while (R.surfaces.some(function (x) { return x.name === (n === 1 ? stem : stem + n); })) n++;
    var c = document.createElement('canvas'); c.width = R.W; c.height = R.H; var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, R.W, R.H);
    var s = { name: n === 1 ? stem : stem + n, label: (floor ? 'Floor area' : 'Splashback') + (n === 1 ? '' : ' ' + n), kind: floor ? 'floor' : 'splash',
      maskCanvas: c, Hm: base.Hm, quad: base.quad ? base.quad.map(function (q) { return q.slice(); }) : null, width: base.width, scale: base.scale || 1, undo: [], redo: [] };
    s.autoMask = copyMask(c); s.tex = engine.texFrom(c);
    R.surfaces.push(s); S.sel = s.name; S.mode = 'add'; $$('#modeSeg button').forEach(function (x) { x.classList.toggle('on', x.dataset.mode === 'add'); });
    surfacesBar(); renderList(); layoutPane(); details(); setTool(S.tool === 'persp' ? 'magic' : S.tool); undoState();
    toast('New area: tap, brush or lasso the part that gets its own tile.');
  });
  $('#undoBtn').addEventListener('click', function () { var s = curSurf(); if (!s.undo || !s.undo.length) return; s.redo.push(copyMask(s.maskCanvas)); pasteMask(s.maskCanvas, s.undo.pop()); maskChanged(s); });
  $('#redoBtn').addEventListener('click', function () { var s = curSurf(); if (!s.redo || !s.redo.length) return; s.undo.push(copyMask(s.maskCanvas)); pasteMask(s.maskCanvas, s.redo.pop()); maskChanged(s); });

  // masks are kept as one byte per pixel for undo
  function copyMask(c) { var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(c.width * c.height); for (var i = 0; i < m.length; i++) m[i] = d[i * 4]; return m; }
  function pasteMask(c, m) { var g = c.getContext('2d'), id = g.createImageData(c.width, c.height); for (var i = 0; i < m.length; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = m[i]; id.data[i * 4 + 3] = 255; } g.putImageData(id, 0, 0); }
  function remember(s) { s.undo = s.undo || []; s.redo = []; s.undo.push(copyMask(s.maskCanvas)); if (s.undo.length > 20) s.undo.shift(); }
  function undoState() { var s = curSurf(); $('#undoBtn').disabled = !(s.undo && s.undo.length); $('#redoBtn').disabled = !(s.redo && s.redo.length); }
  function maskChanged(s) { engine.free(s.tex); s.tex = engine.texFrom(s.maskCanvas); S.room.dirtyLight = true; undoState(); overlay(); render(); }
  // one area belongs to one surface: what this one gains, the others lose
  function claim(s, m) {
    S.room.surfaces.forEach(function (o) {
      if (o === s) return;
      var c = o.maskCanvas, g = c.getContext('2d'), id = g.getImageData(0, 0, c.width, c.height), hit = false;
      for (var i = 0; i < m.length; i++) if (m[i] > 127 && id.data[i * 4] > 0) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 0; hit = true; }
      if (hit) { g.putImageData(id, 0, 0); engine.free(o.tex); o.tex = engine.texFrom(c); }
    });
  }
  // apply a W x H byte mask (255 = inside) to the current surface, adding or removing
  function applyMask(m) {
    var s = curSurf(); remember(s);
    var c = s.maskCanvas, g = c.getContext('2d'), id = g.getImageData(0, 0, c.width, c.height), d = id.data, add = S.mode === 'add';
    for (var i = 0; i < m.length; i++) { if (!m[i]) continue; var v = add ? Math.max(d[i * 4], m[i]) : Math.round(d[i * 4] * (1 - m[i] / 255)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
    g.putImageData(id, 0, 0);
    if (add) claim(s, m);
    maskChanged(s);
  }
  // a path or dab drawn on a scratch canvas -> byte mask
  function drawnMask(draw) {
    var W = S.room.W, H = S.room.H, c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; draw(g);
    var d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (var i = 0; i < m.length; i++) m[i] = d[i * 4 + 3];
    return m;
  }

  /* Tap select: Segment Anything (SlimSAM, Apache-2.0) runs in the shopper's browser. The
     photo is read once; after that each tap takes a fraction of a second. */
  var samP = null, TJS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2';
  function samLoad() {
    return samP || (samP = import(TJS).then(function (T) {
      T.env.allowLocalModels = false;
      var id = 'Xenova/slimsam-77-uniform';
      return Promise.all([T.SamModel.from_pretrained(id, { dtype: 'q8' }), T.AutoProcessor.from_pretrained(id), T]);
    }).catch(function (e) { samP = null; throw e; }));
  }
  function samReady(room) {
    if (room.sam) return room.sam;
    S.samBusy = true; tip();
    room.sam = samLoad().then(function (r) {
      var model = r[0], proc = r[1], T = r[2], k = Math.min(1, 1024 / Math.max(room.W, room.H)), c = document.createElement('canvas');
      c.width = Math.round(room.W * k); c.height = Math.round(room.H * k); c.getContext('2d').drawImage(room.photo, 0, 0, c.width, c.height);
      return T.RawImage.fromURL(c.toDataURL('image/jpeg', 0.92)).then(function (raw) {
        return proc(raw).then(function (inputs) { return model.get_image_embeddings(inputs); }).then(function (emb) { return { model: model, proc: proc, raw: raw, emb: emb, k: k }; });
      });
    }).then(function (v) { S.samBusy = false; tip(); return v; }, function (e) { S.samBusy = false; room.sam = null; tip(); throw e; });
    return room.sam;
  }
  function samTap(p) {
    var room = S.room;
    toast(S.samBusy ? 'One moment: getting the tap tool ready…' : 'Selecting…');
    samReady(room).then(function (E) {
      return E.proc(E.raw, { input_points: [[[p[0] * E.k, p[1] * E.k]]], input_labels: [[1]] }).then(function (inp) {
        return E.model(Object.assign({}, E.emb, { input_points: inp.input_points, input_labels: inp.input_labels })).then(function (out) {
          return E.proc.post_process_masks(out.pred_masks, inp.original_sizes, inp.reshaped_input_sizes).then(function (masks) {
            var m = masks[0], dims = m.dims, h = dims[dims.length - 2], w = dims[dims.length - 1], n = dims[dims.length - 3], sc = out.iou_scores.data, best = 0;
            for (var q = 1; q < n; q++) if (sc[q] > sc[best]) best = q;
            // SAM's mask at its size -> smooth mask at photo size
            var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'), id = g.createImageData(w, h), off = best * w * h;
            for (var i = 0; i < w * h; i++) { id.data[i * 4 + 3] = m.data[off + i] ? 255 : 0; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; }
            g.putImageData(id, 0, 0);
            if (S.room !== room) return;
            applyMask(drawnMask(function (g2) { g2.imageSmoothingQuality = 'high'; g2.drawImage(c, 0, 0, room.W, room.H); }));
            toast(S.mode === 'add' ? 'Added. Tap again for more, or Undo.' : 'Taken out. Tap again for more, or Undo.');
          });
        });
      });
    }).catch(function (e) { console.warn(e); toast('The tap tool could not load here: use Brush or Lasso.'); });
  }

  function quadFromH(s) {
    var g = surfaceH(s, S.room.W, S.room.H), Hi = g.Hi, H = g.H, W = S.room.W, Hh = S.room.H;
    function toM(x, y) { var w = Hi[2][0] * x + Hi[2][1] * y + Hi[2][2]; return [(Hi[0][0] * x + Hi[0][1] * y + Hi[0][2]) / w, (Hi[1][0] * x + Hi[1][1] * y + Hi[1][2]) / w]; }
    function toP(a, b) { var w = H[2][0] * a + H[2][1] * b + H[2][2]; return [(H[0][0] * a + H[0][1] * b + H[0][2]) / w, (H[1][0] * a + H[1][1] * b + H[1][2]) / w]; }
    var n = toM(W / 2, Hh * 0.92), f = toM(W / 2, Hh * 0.62);
    var ax = [f[0] - n[0], f[1] - n[1]], L = Math.hypot(ax[0], ax[1]) || 1; ax = [ax[0] / L, ax[1] / L];
    var side = [ax[1], -ax[0]], half = Math.max(1, L * 0.6);
    function pt(u, v) { return toP(n[0] + side[0] * u + ax[0] * v, n[1] + side[1] * u + ax[1] * v); }
    s.quad = [pt(-half, L), pt(half, L), pt(half, 0), pt(-half, 0)];
    s.width = 2 * half; s.scale = 1; s.Hm = null;
  }
  /* ---- "Is this part of your floor?"
     After a customer's photo is read, two kinds of area are worth one tap of the shopper's time:
     - a rug or carpet next to the floor: the AI leaves it out, but it may be fitted carpet they want to replace;
     - a piece of floor cut off from the main floor: the AI keeps it, but it may be the next room through a door.
     Biggest first, three at most. Each answer changes the floor at once and can be undone in Edit area. */
  var RUG = 28;
  function findDoubts(P, W, H) {
    var fs = S.room.surfaces.filter(function (s) { return s.kind === 'floor'; })[0]; if (!fs) return [];
    var w = P.w, h = P.h, n = w * h, c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.drawImage(fs.maskCanvas, 0, 0, w, h);
    var fd = g.getImageData(0, 0, w, h).data, fl = new Uint8Array(n), i;
    for (i = 0; i < n; i++) fl[i] = fd[i * 4] > 127 ? 1 : 0;
    function comps(on) {                       // 4-connected pieces of the pixels where on(i)
      var lab = new Int32Array(n).fill(-1), out = [], st = new Int32Array(n);
      for (var s = 0; s < n; s++) {
        if (lab[s] >= 0 || !on(s)) continue;
        var k = out.length, top = 0, px = []; st[top++] = s; lab[s] = k;
        while (top) { var p = st[--top]; px.push(p); var x = p % w, y = (p / w) | 0;
          [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(function (q) { if (q[0] < 0 || q[1] < 0 || q[0] >= w || q[1] >= h) return; var j = q[1] * w + q[0]; if (lab[j] < 0 && on(j)) { lab[j] = k; st[top++] = j; } }); }
        out.push(px);
      }
      return out;
    }
    function near(px, dist) {                  // does this piece come within dist px of the floor?
      for (var a = 0; a < px.length; a += 3) { var x = px[a] % w, y = (px[a] / w) | 0;
        for (var dy = -dist; dy <= dist; dy += dist) for (var dx = -dist; dx <= dist; dx += dist) { var xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && fl[yy * w + xx]) return true; } }
      return false;
    }
    var out = [], gap = Math.max(3, Math.round(w / 120));
    comps(function (j) { return P.ids[j] === RUG && !fl[j]; }).forEach(function (px) {
      if (px.length > n * 0.01 && near(px, gap)) out.push({ kind: 'rug', add: true, px: px });
    });
    var pieces = comps(function (j) { return fl[j] === 1; }).sort(function (a, b) { return b.length - a.length; });
    // floor seen between furniture legs is floor; a piece framed by wall or a doorway may be the next room
    var FRAME = [0, 14, 8, 58];                 // wall, door, window, glass door
    function framed(px) {
      var mine = new Set(px), f = 0, all = 0;
      px.forEach(function (p) { var x = p % w, y = (p / w) | 0;
        [[x - 2, y], [x + 2, y], [x, y - 2], [x, y + 2]].forEach(function (q) { if (q[0] < 0 || q[1] < 0 || q[0] >= w || q[1] >= h) return; var j = q[1] * w + q[0]; if (mine.has(j) || fl[j]) return; all++; if (FRAME.indexOf(P.ids[j]) >= 0) f++; }); });
      return all > 0 && f / all >= 0.35;
    }
    pieces.slice(1).forEach(function (px) { if (px.length > n * 0.006 && framed(px)) out.push({ kind: 'island', add: false, px: px }); });
    return out.sort(function (a, b) { return b.px.length - a.px.length; }).slice(0, 3).map(function (q) {
      // the piece at photo size: a smooth byte mask, and an alpha picture of it for the overlay
      var sc = document.createElement('canvas'); sc.width = w; sc.height = h; var sg = sc.getContext('2d'), id = sg.createImageData(w, h);
      q.px.forEach(function (p) { id.data[p * 4] = id.data[p * 4 + 1] = id.data[p * 4 + 2] = 255; id.data[p * 4 + 3] = 255; });
      sg.putImageData(id, 0, 0);
      var a = document.createElement('canvas'); a.width = W; a.height = H; var ag = a.getContext('2d'); ag.imageSmoothingQuality = 'high'; ag.drawImage(sc, 0, 0, W, H);
      var ad = ag.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
      for (var k = 0; k < m.length; k++) m[k] = ad[k * 4 + 3];
      var t = document.createElement('canvas'); t.width = W; t.height = H; var tg = t.getContext('2d'); tg.drawImage(a, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#E0682A'; tg.fillRect(0, 0, W, H);
      var sy = 0; q.px.forEach(function (p) { sy += (p / w) | 0; });
      return { kind: q.kind, add: q.add, m: m, alpha: a, tint: t, surf: fs, cy: sy / q.px.length / h };
    });
  }
  function askAbout(list) { S.ask = { list: list, i: 0, room: S.room }; showAsk(); }
  function showAsk() {
    var A = S.ask; if (!A || A.room !== S.room || A.i >= A.list.length) { endAsk(); return; }
    var q = A.list[A.i];
    $('#askStep').textContent = A.list.length > 1 ? (A.i + 1) + ' of ' + A.list.length : 'One quick check';
    $('#askWhy').textContent = q.kind === 'rug' ? 'This looks like a rug or carpet, so it was left out. Say yes if it is fitted carpet or floor you want covered.'
      : 'This floor is separate from the rest, so it may be another room through a doorway. Say no to leave it as it is.';
    $('#askYes').textContent = q.kind === 'rug' ? 'Yes, tile it' : 'Yes, keep it';
    $('#askNo').textContent = q.kind === 'rug' ? 'No, it\'s a rug' : 'No, leave it out';
    $('#ask').classList.toggle('top', q.cy > 0.45); $('#ask').hidden = false; overlay();
  }
  function endAsk() {
    var had = !!S.ask; S.ask = null; $('#ask').hidden = true; overlay();
    if (had) toast('Floor and walls selected. Missed a spot? Use "Edit area" to fix it in seconds.');
  }
  function answerAsk(yes) {
    var A = S.ask; if (!A) return; var q = A.list[A.i], s = q.surf;
    var change = q.add ? yes : !yes;           // a rug is added on yes; a separate piece is removed on no
    if (change && S.room.surfaces.indexOf(s) >= 0) {
      remember(s);
      var c = s.maskCanvas, g = c.getContext('2d'), id = g.getImageData(0, 0, c.width, c.height), d = id.data, m = q.m;
      for (var i = 0; i < m.length; i++) { if (!m[i]) continue; var v = q.add ? Math.max(d[i * 4], m[i]) : Math.round(d[i * 4] * (1 - m[i] / 255)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
      g.putImageData(id, 0, 0);
      if (q.add) claim(s, m);
      engine.free(s.tex); s.tex = engine.texFrom(c); s._area = null;
      if (!S.room.pre) { engine.free(S.room.tex.shade); engine.free(S.room.tex.gloss); var lm = lightMaps(S.room); S.room.tex.shade = engine.texFrom(lm.shade); S.room.tex.gloss = engine.texFrom(lm.gloss); }
      details(); render();
    }
    track('edit', 'doubt-' + q.kind + '-' + (yes ? 'yes' : 'no'));
    A.i++; showAsk();
  }
  $('#ask').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  $('#ask').addEventListener('click', function (e) { e.stopPropagation(); });
  $('#askYes').addEventListener('click', function () { answerAsk(true); });
  $('#askNo').addEventListener('click', function () { answerAsk(false); });
  function drawAsk(g, c) {
    var q = S.ask.list[S.ask.i]; if (!q) return;
    g.save(); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-out'; g.drawImage(q.alpha, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.42; g.drawImage(q.tint, 0, 0, c.width, c.height); g.restore();
  }
  function overlay() {
    var c = $('#overlay'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    if (S.ask) { drawAsk(g, c); return; }
    if (!$('#canvasWrap').classList.contains('editing')) return;
    var s = curSurf();
    g.save(); g.globalAlpha = 0.32; g.drawImage(tint(s.maskCanvas), 0, 0); g.restore();
    if (lasso.length > 1) {                                    // the lasso being drawn
      g.lineWidth = 3 * S.room.W / 1000; g.setLineDash([12, 8]); g.strokeStyle = S.mode === 'add' ? '#fff' : '#ff4d4d';
      g.beginPath(); lasso.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); g.setLineDash([]);
    }
    if (S.tool === 'brush' && hover) {
      g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(hover[0], hover[1], brushR(), 0, 7); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(hover[0], hover[1], brushR() + 2, 0, 7); g.stroke();
    }
    if (S.tool !== 'persp' || !s.quad) return;
    var q = s.quad, gm = surfaceH(s, S.room.W, S.room.H);
    // a 50 cm guide grid across the whole surface plane: line it up with the room's own lines
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2;
    var step = 0.5, ext = 20;
    function P(x, y) { var H = gm.H, w = H[2][0] * x + H[2][1] * y + H[2][2]; return [(H[0][0] * x + H[0][1] * y + H[0][2]) / w, (H[1][0] * x + H[1][1] * y + H[1][2]) / w, w]; }
    for (var i = -ext; i <= ext; i++) { line(i * step, -ext * step, i * step, ext * step); line(-ext * step, i * step, ext * step, i * step); }
    function line(x0, y0, x1, y1) {
      g.beginPath(); var first = true;
      for (var t = 0; t <= 1.0001; t += 0.02) { var p = P(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); if (p[2] <= 0) { first = true; continue; } if (first) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); first = false; }
      g.stroke();
    }
    g.strokeStyle = '#E0682A'; g.lineWidth = 4; g.beginPath(); q.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.stroke();
    q.forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 16, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#E0682A'; g.stroke(); });
  }
  var tintC = document.createElement('canvas');
  function tint(m) {
    tintC.width = m.width; tintC.height = m.height; var g = tintC.getContext('2d');
    g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#E0682A'; g.fillRect(0, 0, m.width, m.height); g.globalCompositeOperation = 'source-over';
    var d = g.getImageData(0, 0, m.width, m.height), md = m.getContext('2d').getImageData(0, 0, m.width, m.height).data;
    for (var i = 0; i < md.length; i += 4) d.data[i + 3] = md[i];
    g.putImageData(d, 0, 0); return tintC;
  }
  var lasso = [], hover = null;
  function brushR() { return +$('#brush').value * S.room.W / 1650; }
  (function () {
    var ov = $('#overlay'), drag = -1, stroke = null, down = null;
    ov.addEventListener('pointerdown', function (e) {
      var p = toImg(e); if (!p) return; ov.setPointerCapture(e.pointerId); down = p;
      var s = curSurf(), k = S.room.W / $('#view').getBoundingClientRect().width;
      if (S.tool === 'persp') { drag = -1; if (s.quad) s.quad.forEach(function (c, i) { if (Math.hypot(c[0] - p[0], c[1] - p[1]) < 34 * k) drag = i; }); }
      else if (S.tool === 'brush') { stroke = [p]; }
      else if (S.tool === 'lasso') { lasso = [p]; }
    });
    ov.addEventListener('pointermove', function (e) {
      var p = toImg(e); if (!p) return; hover = p;
      if (drag >= 0) { curSurf().quad[drag] = p; render(); }
      else if (stroke) { stroke.push(p); paintPreview(stroke); }
      else if (lasso.length) { var l = lasso[lasso.length - 1]; if (Math.hypot(l[0] - p[0], l[1] - p[1]) > 4) lasso.push(p); overlay(); }
      else if (S.tool === 'brush') overlay();
    });
    ov.addEventListener('pointerleave', function () { hover = null; overlay(); });
    ov.addEventListener('pointerup', function (e) {
      var p = toImg(e) || down;
      if (stroke) { var st = stroke, r = brushR(); stroke = null; applyMask(drawnMask(function (g) { g.lineWidth = 2 * r; g.beginPath(); st.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (st.length === 1) g.lineTo(st[0][0] + 0.1, st[0][1]); g.stroke(); })); }
      else if (lasso.length) { var ls = lasso; lasso = []; if (ls.length > 2) applyMask(drawnMask(function (g) { g.beginPath(); ls.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); })); else overlay(); }
      else if (S.tool === 'magic' && down && p && Math.hypot(p[0] - down[0], p[1] - down[1]) < 12 * S.room.W / 1000) samTap(p);
      drag = -1; down = null;
    });
    function paintPreview(st) {          // show the stroke while drawing
      overlay(); var g = $('#overlay').getContext('2d'); g.save(); g.globalAlpha = 0.45; g.strokeStyle = S.mode === 'add' ? '#E0682A' : '#222';
      g.lineCap = g.lineJoin = 'round'; g.lineWidth = 2 * brushR(); g.beginPath(); st.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke(); g.restore();
    }
  })();

  /* ================================================================ save, share, designs */
  function snapshot(footer) {
    draw();
    var v = $('#view'), out = document.createElement('canvas'), fh = footer ? 70 : 0;
    out.width = v.width; out.height = v.height + fh; var g = out.getContext('2d'); g.drawImage(v, 0, 0);
    if (footer) {
      g.fillStyle = '#fff'; g.fillRect(0, v.height, out.width, fh); g.fillStyle = '#191919'; g.font = '600 24px Inter, sans-serif';
      var t = S.room.surfaces.map(function (s) { var l = S.looks[s.name]; return l ? (SURF_NAMES[s.name] || s.name) + ': ' + S.byId[l.id].name + ' (' + LAYOUT_NAMES[l.layout] + ')' : null; }).filter(Boolean).join('   ·   ');
      g.fillText(t || S.room.label, 24, v.height + 44); g.fillStyle = '#E0682A'; g.font = '800 22px Archivo, sans-serif'; g.textAlign = 'right'; g.fillText('ARQR360', out.width - 24, v.height + 44);
    }
    return out;
  }
  $('#saveBtn').addEventListener('click', function () {
    var c = snapshot(true), a = document.createElement('a'); a.download = 'my-room-' + (S.room.id) + '.png'; a.href = c.toDataURL('image/png'); a.click(); track('save', S.room.id); toast('Image saved');
  });
  $('#shareBtn').addEventListener('click', function () {
    var url = location.origin + here(S.room.demo ? 'room=' + S.room.id + '&s=' + encodeURIComponent(stateStr()) : '', true);
    snapshot(true).toBlob(function (b) {
      var file = new File([b], 'my-room.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'My new floor', text: 'What do you think? ' + url }).catch(function () {});
      else if (navigator.share) navigator.share({ title: 'My new floor', url: url }).catch(function () {});
      else { navigator.clipboard && navigator.clipboard.writeText(url); toast(S.room.demo ? 'Link copied' : 'Image saved to share'); if (!S.room.demo) { var a = document.createElement('a'); a.download = 'my-room.png'; a.href = URL.createObjectURL(b); a.click(); } }
      track('share', S.room.id);
    });
  });
  function stateStr() { return Object.keys(S.looks).map(function (k) { var l = S.looks[k]; return [k, l.id, l.layout, l.rotation, (l.groutColor || '').replace('#', ''), l.groutWidth, l.mix || '', l.mixId || '', l.mixK || ''].join(':'); }).join('|'); }
  function applyState(str) {
    str.split('|').forEach(function (part) {
      var a = part.split(':'), p = S.byId[a[1]]; if (!p) return;
      S.looks[a[0]] = { id: p.id, layout: a[2] || p.layouts[0], rotation: +a[3] || 0, groutColor: '#' + (a[4] || 'E6E1D8'), groutWidth: a[5] != null ? +a[5] : 2 };
      if (a[6] && mixFits(p, S.byId[a[7]])) { S.looks[a[0]].mix = a[6]; S.looks[a[0]].mixId = a[7]; S.looks[a[0]].mixK = +a[8] || 0.5; loadTex(S.byId[a[7]]).then(render); }
      loadTex(p).then(render);
    });
    surfacesBar(); renderList(); layoutPane(); details(); render();
  }
  $('#saveDesign').addEventListener('click', function () {
    if (!S.room || !Object.keys(S.looks).length) return toast('Choose a product first');
    var c = snapshot(false), t = document.createElement('canvas'); t.width = 360; t.height = Math.round(360 * c.height / c.width); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    S.designs.unshift({ room: S.room.id, demo: S.room.demo, label: S.room.label, s: stateStr(), img: t.toDataURL('image/jpeg', 0.7), at: Date.now() });
    S.designs = S.designs.slice(0, 12); store('designs', S.designs); savedPane(); toast('Design saved');
  });
  $('#emailList').addEventListener('click', function () { leadForm('list', S.room && S.looks[S.sel] ? S.byId[S.looks[S.sel].id] : null); });
  function savedPane() {
    $('#savedCount').textContent = S.favs.length ? '(' + S.favs.length + ')' : '';
    $('#favList').innerHTML = S.favs.length ? S.favs.map(function (id) { return S.byId[id] ? card(S.byId[id], false) : ''; }).join('') : '<p class="empty">Tap the heart on any product to keep it here.</p>';
    $('#designs').innerHTML = S.designs.length ? S.designs.map(function (d, i) { return '<div class="design" data-d="' + i + '" role="button" tabindex="0"><img src="' + d.img + '" alt=""><span>' + esc(d.label) + '</span><button class="x" type="button" data-del="' + i + '" aria-label="Delete">×</button></div>'; }).join('') : '<p class="empty">Save a design to come back to it.</p>';
  }
  $('#designs').addEventListener('click', function (e) {
    var del = e.target.closest('[data-del]'); if (del) { S.designs.splice(+del.dataset.del, 1); store('designs', S.designs); savedPane(); return; }
    var d = e.target.closest('[data-d]'); if (!d) return; var x = S.designs[+d.dataset.d];
    if (!x.demo) return toast('That one used your own photo: open the photo again to keep editing.');
    openDemo(S.rooms.filter(function (r) { return r.id === x.room; })[0], x.s);
  });
  savedPane();

  /* ================================================================ send a photo from your phone */
  function code() { var c = 'abcdefghjkmnpqrstuvwxyz23456789', s = ''; for (var i = 0; i < 10; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
  function phoneReceiver() {
    var k = code(), link = location.origin + here('send=' + k, true), qr = qrcode(0, 'M'); qr.addData(link); qr.make();
    modal('<h2>Send a photo from your phone</h2><p>Scan with your phone camera, take a photo of your room, and it opens here.</p><div class="qr"><img alt="QR code" src="' + qr.createDataURL(6, 2) + '"><div><b>Waiting for your photo…</b><p style="margin-top:6px">Keep this page open. The photo is deleted from our server as soon as it arrives here.</p></div></div>');
    S.poll = setInterval(function () {
      fetch('/api/tiles-relay?code=' + k).then(function (r) { return r.status === 200 ? r.blob() : null; }).then(function (b) {
        if (!b || !b.size) return; clearInterval(S.poll); closeModal(); openUpload(new File([b], 'room.jpg', { type: b.type || 'image/jpeg' }));
      }).catch(function () {});
    }, 2500);
  }
  function phoneSender(k) {
    $('#start').innerHTML = '<header class="top"><a class="brand" href="/tiles"><b>ARQR</b><span>360</span></a></header><div class="start-in" style="grid-template-columns:1fr"><div><h1>Take a photo of your room</h1><p class="lead">It opens on your computer straight away.</p>' +
      '<label class="btn" style="width:100%"><input type="file" accept="image/*" capture="environment" hidden id="sendFile">Take or choose a photo</label><p class="tip" id="sendState"></p></div></div>';
    $('#sendFile').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return; $('#sendState').textContent = 'Sending…';
      loadImg(URL.createObjectURL(f)).then(function (img) {
        var kk = Math.min(1, 1650 / Math.max(img.naturalWidth, img.naturalHeight)), c = canvasFrom(img, Math.round(img.naturalWidth * kk), Math.round(img.naturalHeight * kk));
        return fetch('/api/tiles-relay?code=' + k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: c.toDataURL('image/jpeg', 0.85).split(',')[1] }) });
      }).then(function (r) { if (!r.ok) throw 0; $('#sendState').textContent = 'Sent. Look at your computer.'; })
        .catch(function () { $('#sendState').textContent = 'That did not send. Try again.'; });
    });
  }

  /* ================================================================ kiosk + tracking */
  function kiosk() {
    var t = 0; function reset() { clearTimeout(t); t = setTimeout(function () { S.favs = []; S.designs = []; S.quote = []; ['favs', 'designs', 'quote'].forEach(function (k) { store(k, []); }); location.href = location.pathname + '?kiosk=1'; }, 5 * 60 * 1000); }
    ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, reset); }); reset();
    document.documentElement.requestFullscreen && document.addEventListener('pointerdown', function f() { document.documentElement.requestFullscreen().catch(function () {}); document.removeEventListener('pointerdown', f); });
  }
  // what shoppers do: kept on the device, and sent to the site's analytics as named events
  // (Vercel Web Analytics) so the store sees which tiles are tried, sampled and quoted
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  var EVENT_NAMES = { product: 'Studio: tried a product', favourite: 'Studio: saved a favourite', quote: 'Studio: added to quote', lead: 'Studio: sent a request',
    ar: 'Studio: opened AR', share: 'Studio: shared a design', room: 'Studio: opened a demo room', upload: 'Studio: used own photo', edit: 'Studio: edited the area' };
  // our own visits never count as the store's: Muse's check (?check=1) and any device marked with ?me=1 once
  try { if (QS.get('me') === '1') localStorage.setItem('arqr_me', '1'); } catch (e) {}
  var OURS = QS.get('check') === '1'; try { OURS = OURS || localStorage.getItem('arqr_me') === '1'; } catch (e) {}
  // a crash on a store's Studio shows on the founder's daily results
  var errs = 0;
  window.addEventListener('error', function (e) { if (SHOP && errs++ < 3) track('error', 'page: ' + (e.message || '')); });
  function track(type, v) {
    var a = store('events') || []; a.push({ t: type, v: v, at: Date.now(), room: S.room && S.room.id }); store('events', a.slice(-500));
    if (SHOP !== 'preview' && !OURS) try { fetch(STORE + '/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ shop: SHOP || 'arqr-demo', type: type, item: String(v || '').slice(0, 60), surface: S.sel || '' }) }).catch(function () {}); } catch (e) {}
    try { window.va('event', { name: EVENT_NAMES[type] || ('Studio: ' + type), data: { item: String(v || '').slice(0, 60), room: S.room ? String(S.room.id) : '', surface: S.sel || '' } }); } catch (e) {}
  }

  // for setting up the demo rooms: ARQRStudio.config() prints the current surfaces
  window.ARQRStudio = { config: function () { return JSON.stringify(S.room.surfaces.map(function (s) { return { name: s.name, kind: s.kind, quad: s.quad.map(function (p) { return [Math.round(p[0]), Math.round(p[1])]; }), width: Math.round((s.width || 3) * (s.scale || 1) * 100) / 100 }; })); }, S: S,
    // for setting up pictures: a flat area at its own angle (a boxed-in cistern, a pillar), given by its outline and
    // the four corners of a rectangle on it (top-left, top-right, bottom-right, bottom-left) that is `width` metres wide
    addArea: function (o) {
      var R = S.room, c = document.createElement('canvas'); c.width = R.W; c.height = R.H; var g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, R.W, R.H);
      function poly(pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fill(); }
      (o.polys || []).forEach(function (p) { poly(p, '#fff'); });
      (o.holes || []).forEach(function (p) { poly(p, '#000'); });
      var s = { name: o.name, label: o.label, kind: o.kind || 'wall', maskCanvas: c, quad: o.quad, width: o.width, scale: 1, undo: [], redo: [], smoothLight: !!o.smoothLight };
      s.autoMask = copyMask(c); s.tex = engine.texFrom(c); claim(s, s.autoMask);
      R.surfaces.push(s);
      engine.free(R.tex.shade); engine.free(R.tex.gloss); var lm = lightMaps(R); R.tex.shade = engine.texFrom(lm.shade); R.tex.gloss = engine.texFrom(lm.gloss);
      surfacesBar(); render(); return s.name;
    } };
})();
