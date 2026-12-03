/* /tiles/connect: a store puts its own range into the Tile Studio.
   1 read the range (Shopify, WooCommerce, product-page data, or a CSV), 2 the store checks sizes and prices,
   3 a tile texture is cut from each product photo in this browser and the Studio opens on it (?shop=preview,
   held in this browser only), 4 the range is saved on the ARQR tile store and the store gets its Studio link,
   its product-page button and its dashboard link. */
(function () {
  'use strict';
  var STORE = 'https://arqrinfo--arqr-tilestore-web.us-east.modal.run';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var P = [], shown = 60, source = { site: '', currency: 'USD' }, built = null;
  var CATS = { tile: 'Tile', wood: 'Wood', laminate: 'Laminate', vinyl: 'Vinyl', carpet: 'Carpet' };
  var PER = { m2: 'per m²', sqft: 'per sq ft', box: 'per box', piece: 'per tile' };
  function track(name, data) { try { window.va && window.va('event', { name: 'Connect: ' + name, data: data || {} }); } catch (e) {} }
  function status(id, t, err) { var el = $(id); el.textContent = t || ''; el.classList.toggle('err', !!err); }

  /* ------------------------------------------------------------ 1. read */
  $('#urlForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var url = $('#url').value.trim(); if (!url) return;
    $('#readBtn').disabled = true; status('#s1status', 'Reading your range… big shops take up to a minute.');
    fetch(STORE + '/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: url }) })
      .then(function (r) { if (r.status === 429) throw new Error('Too many tries just now. Wait a few minutes.'); return r.json(); })
      .then(function (j) {
        if (!j.ok) throw new Error(j.error || 'We could not read that website.');
        if (!j.products.length) throw new Error('We found no products there. Try a product page address, or upload a product list below.');
        source.site = /^https?:/.test(url) ? url : 'https://' + j.shop;
        source.currency = (j.products[0] || {}).currency || 'USD';
        load(j.products);
        status('#s1status', 'Found ' + j.products.length + ' products on your ' + ({ shopify: 'Shopify shop', woocommerce: 'WooCommerce shop', page: 'page' }[j.platform] || 'site') + '.');
        track('read', { platform: j.platform, n: j.products.length });
        if (!$('#shopSite').value) $('#shopSite').value = source.site;
      })
      .catch(function (err) { status('#s1status', err.message || 'That did not work. Try again.', true); })
      .then(function () { $('#readBtn').disabled = false; });
  });

  // a product list: name, size, price, image, category, link
  $('#csvTemplate').href = 'data:text/csv;charset=utf-8,' + encodeURIComponent('name,size,price,image,category,link\n"Carrara White Polished","60x60 cm",39.90,https://example.com/carrara.jpg,tile,https://example.com/carrara\n"Natural Oak Plank","19x180 cm",59.90,https://example.com/oak.jpg,wood,https://example.com/oak\n');
  $('#csv').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (txt) {
      var rows = csv(txt); if (rows.length < 2) throw new Error('That file has no products in it.');
      var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
      function col(r, n) { var i = head.indexOf(n); return i >= 0 ? (r[i] || '').trim() : ''; }
      var list = rows.slice(1).filter(function (r) { return col(r, 'name'); }).map(function (r, i) {
        var sz = sizeOf(col(r, 'size') + ' ' + col(r, 'name')), cat = (col(r, 'category') || 'tile').toLowerCase();
        return { id: slug(col(r, 'name')) || 'p' + i, name: col(r, 'name'), category: CATS[cat] ? cat : 'tile', surfaces: cat === 'tile' ? ['floor', 'wall'] : ['floor'],
          size: sz.size, size_sure: sz.sure, price: parseFloat(col(r, 'price').replace(/[^0-9.]/g, '')) || 0, currency: 'USD', images: [col(r, 'image')].filter(Boolean), link: col(r, 'link'), likely: true };
      });
      source.site = ''; load(list); status('#s1status', 'Read ' + list.length + ' products from your list.'); track('csv', { n: list.length });
    }).catch(function (err) { status('#s1status', err.message, true); });
  });
  function csv(t) {
    var out = [], row = [], cur = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); out.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); out.push(row); }
    return out;
  }
  function sizeOf(t) {
    var m = /(\d+(?:[.,]\d+)?)\s*(mm|cm|in|inch|"|″)?\s*[x×X*]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|in|inch|"|″)?/.exec(t || '');
    if (!m) return { size: null, sure: false };
    var a = parseFloat(m[1].replace(',', '.')), b = parseFloat(m[3].replace(',', '.')), u = (m[2] || m[4] || '').toLowerCase(), k = 1, sure = true;
    if (u === 'mm' || (!u && Math.min(a, b) >= 100)) k = 0.1; else if (/in|"|″/.test(u)) k = 2.54; else if (!u) sure = false;
    return { size: [Math.round(a * k * 10) / 10, Math.round(b * k * 10) / 10], sure: sure };
  }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); }

  function load(list) {
    var seen = {};
    P = list.map(function (p) {
      var id = slug(p.id) || 'p'; while (seen[id]) id = id.slice(0, 56) + '-' + (seen[id]++ + 1); seen[id] = 1;
      var laid = p.category !== 'tile';
      return { id: id, on: !!(p.likely && p.images && p.images.length), name: p.name, category: p.category, surfaces: p.surfaces.slice(),
        size: p.size || (laid ? [19, 150] : [60, 60]), sizeSure: !!p.size && p.size_sure, sizeFound: !!p.size, price: p.price || 0,
        per: source.currency === 'USD' ? 'sqft' : 'm2', boxM2: laid ? 2 : 1, kind: laid ? 'laid' : 'tile', laidCm: p.category === 'carpet' ? 100 : 150,
        finish: /polish|gloss|lappat|mirror/i.test(p.name) ? 'polished' : /glaz|zellige|subway|metro/i.test(p.name) ? 'glazed' : /satin|honed|semi/i.test(p.name) ? 'satin' : 'matt',
        images: p.images || [], pick: 0, picked: !(p.images || []).length, link: p.link || '' };
    });
    // the first 300 likely ones stay ticked: enough for a full range, small enough to set up in a few minutes
    var n = 0; P.forEach(function (p) { if (p.on && ++n > 300) p.on = false; });
    P = P.filter(function (p) { return p.on; }).concat(P.filter(function (p) { return !p.on; }));   // ticked first
    shown = 60; $('#s2').hidden = false; $('#s3').hidden = false; built = null; $('#tryBtn').hidden = true; $('#s4').hidden = true;
    render(); $('#s2').scrollIntoView({ behavior: 'smooth', block: 'start' });
    pickAll();
  }

  /* ------------------------------------------------------------ choosing the tile's own photo
     Shops show a product with several photos: the tile on its own, and the tile laid in a room. Only the first is
     any use for the Studio. Each photo is scored on a small copy: a tile (or a flat run of tiles) looks the same
     all over, a room does not (walls above, floor below, furniture), and the file name often says which it is. */
  var HINT_TILE = /swatch|chip|close-?up|detail|flat|texture|single|tile-?only|face|sample|_sw\b|top-?view|overhead|cutout|cut-out/i;
  var HINT_ROOM = /room|lifestyle|scene|in-?situ|install|kitchen|bath|shower|living|bedroom|interior|project|ambient|setting|styled|vignette|mood|space|_rs\b|inspo|gallery|wall-?shot/i;
  function sample(u) {
    if (/cdn\.shopify\.com|\/cdn\/shop\//.test(u)) return u + (u.indexOf('?') < 0 ? '?' : '&') + 'width=160';
    return u;
  }
  function flatness(im) {
    var N = 72, c = document.createElement('canvas'); c.width = c.height = N; var g = c.getContext('2d');
    g.drawImage(im, 0, 0, N, N);
    var r = trim(c), x0 = Math.round(r[0]), y0 = Math.round(r[1]), w = Math.max(6, Math.round(r[2])), h = Math.max(6, Math.round(r[3]));
    var all = g.getImageData(0, 0, N, N).data, cs = [0, N - 1, N * (N - 1), N * N - 1].map(function (q) { return [all[q * 4], all[q * 4 + 1], all[q * 4 + 2]]; });
    var bg = [0, 1, 2].map(function (k) { return (cs[0][k] + cs[1][k] + cs[2][k] + cs[3][k]) / 4; });
    var d = g.getImageData(x0, y0, w, h).data, cells = [], sum = 0, sq = 0, n = w * h, filled = 0;
    for (var q = 0; q < n; q++) if (Math.abs(d[q * 4] - bg[0]) + Math.abs(d[q * 4 + 1] - bg[1]) + Math.abs(d[q * 4 + 2] - bg[2]) > 36) filled++;
    var cutout = w * h < N * N * 0.92 && filled / n < 0.8;     // an object on a plain background that is not a rectangle of tile
    for (var k = 0; k < 9; k++) cells.push([0, 0, 0, 0]);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4, L = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2], cc = cells[Math.min(2, (3 * y / h) | 0) * 3 + Math.min(2, (3 * x / w) | 0)];
      cc[0] += d[i]; cc[1] += d[i + 1]; cc[2] += d[i + 2]; cc[3]++; sum += L; sq += L * L;
    }
    var mean = sum / n, sd = Math.sqrt(Math.max(0, sq / n - mean * mean)), spread = 0, mr = 0, mg = 0, mb = 0;
    cells.forEach(function (cc) { mr += cc[0] / cc[3] / 9; mg += cc[1] / cc[3] / 9; mb += cc[2] / cc[3] / 9; });
    cells.forEach(function (cc) { spread += (Math.abs(cc[0] / cc[3] - mr) + Math.abs(cc[1] / cc[3] - mg) + Math.abs(cc[2] / cc[3] - mb)) / 3 / 9; });
    // the same all over -> 1; walls above and floor below, a sofa in one corner -> towards 0
    return cutout ? 0.1 : Math.max(0, 1 - spread / (sd * 0.55 + 10));
  }
  function scorePhoto(u, shaped) {
    var h = (HINT_TILE.test(u) ? 0.3 : 0) - (HINT_ROOM.test(u) ? 0.3 : 0);
    return loadPic(sample(u)).catch(function () { return loadPic(proxied(u)); })
      .then(function (im) { var f = flatness(im); if (shaped && f === 0.1) f = 0.6; return f + h; }, function () { return -1; });
  }
  var picking = 0;
  // the server fetches and scores the photos of 50 products at a time, near the shop's own servers
  function pickAll() {
    var run = ++picking, todo = P.filter(function (p) { return !p.picked; });
    todo.sort(function (a, b) { return b.on - a.on; });                     // the ticked ones first
    var groups = []; for (var k = 0; k < todo.length; k += 50) groups.push(todo.slice(k, k + 50));
    var done = 0;
    if (todo.length) status('#s1status', $('#s1status').textContent.replace(/ Choosing.*$/, '') + ' Choosing each product\'s tile photo…');
    pool(groups, 3, function (grp) {
      if (run !== picking) return Promise.resolve();
      return fetch(STORE + '/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: grp.map(function (p) { return p.images.slice(0, 6); }) }) })
        .then(function (r) { return r.ok ? r.json() : { scores: [] }; }, function () { return { scores: [] }; })
        .then(function (j) {
          if (run !== picking) return;
          grp.forEach(function (p, gi) {
            var raw = (j.scores || [])[gi]; if (!raw || p.picked) return;
            var shaped = /hex|penny|fish ?scale|scallop|arabesque|lantern|star|cross|picket|chevron|herringbone|mosaic|octagon|round/i.test(p.name);   // tiles that are not rectangles
            var sc = raw.map(function (f, k) { if (f < 0) return -1; if (shaped && f === 0.1) f = 0.6; var u = p.images[k]; return f + (HINT_TILE.test(u) ? 0.3 : 0) - (HINT_ROOM.test(u) ? 0.3 : 0); });
            var best = 0; sc.forEach(function (v, k) { if (v > sc[best]) best = k; });
            p.pick = best; p.picked = true; p.roomOnly = sc[best] < 0.45 && sc[best] > -1;

          });
          done += grp.length;
          status('#s1status', $('#s1status').textContent.replace(/ Choosing.*$/, '') + (done < todo.length ? ' Choosing each product\'s tile photo… ' + done + ' of ' + todo.length : ' Tile photos chosen.'));
          render();
        });
    }, function () {});
  }
  $('#list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-photos]');
    if (b) { var p = P[+b.dataset.photos]; if (p.images.length > 1) { p.choosing = !p.choosing; render(); } return; }
    var u = e.target.closest('[data-use]');
    if (u) { var a = u.dataset.use.split(':'), q = P[+a[0]]; q.pick = +a[1]; q.picked = true; q.roomOnly = false; q.choosing = false; built = null; $('#tryBtn').hidden = true; render(); }
  });

  /* ------------------------------------------------------------ 2. check */
  function small(u) { if (!u) return ''; return /cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'width=200' : u; }
  function visible() {
    var q = $('#q').value.trim().toLowerCase(), show = $('#show').value;
    return P.filter(function (p) { return (!q || p.name.toLowerCase().indexOf(q) >= 0) && (show === 'all' || (show === 'on' ? p.on : !p.sizeSure && p.kind === 'tile')); });
  }
  function render() {
    var v = visible();
    $('#count').textContent = P.filter(function (p) { return p.on; }).length + ' of ' + P.length + ' ticked';
    $('#list').innerHTML = v.slice(0, shown).map(function (p) {
      var i = P.indexOf(p);
      return '<div class="p' + (p.on ? '' : ' off') + '" data-i="' + i + '">' +
        '<input type="checkbox" class="tick" data-k="on"' + (p.on ? ' checked' : '') + ' aria-label="Include ' + esc(p.name) + '">' +
        (p.images.length ? '<button type="button" class="ph" data-photos="' + i + '" title="' + (p.images.length > 1 ? 'Choose which photo shows the tile' : '') + '"><img src="' + esc(small(p.images[p.pick])) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' + (p.images.length > 1 ? '<i>' + p.images.length + '</i>' : '') + '</button>' : '<img alt="">') +
        '<div class="nm"><b>' + esc(p.name) + '</b>' + (p.link ? '<a href="' + esc(p.link) + '" target="_blank" rel="noopener">view in shop</a>' : '') + (p.images.length ? '' : ' <span class="flag">no photo</span>') + (p.roomOnly ? ' <span class="flag">only room photos: tap the picture to choose</span>' : '') + (p.notTile ? ' <span class="flag">doesn\'t look like a tile</span>' : '') +
        (p.choosing ? '<div class="strip">' + p.images.map(function (u, k) { return '<button type="button" data-use="' + i + ':' + k + '" class="' + (k === p.pick ? 'on' : '') + '"><img src="' + esc(small(u)) + '" alt="" loading="lazy" referrerpolicy="no-referrer"></button>'; }).join('') + '</div>' : '') + '</div>' +
        '<label>Type<select data-k="category">' + Object.keys(CATS).map(function (c) { return '<option value="' + c + '"' + (p.category === c ? ' selected' : '') + '>' + CATS[c] + '</option>'; }).join('') + '</select>' +
          '<select data-k="kind" title="What the product photo shows"><option value="tile"' + (p.kind === 'tile' ? ' selected' : '') + '>Photo of one tile</option><option value="laid"' + (p.kind === 'laid' ? ' selected' : '') + '>Photo of a laid floor</option></select></label>' +
        (p.kind === 'tile'
          ? '<label>Tile size, cm' + (p.sizeSure ? '' : ' <span class="flag">check</span>') + '<span class="sz"><input type="number" min="1" max="400" step="0.1" data-k="w" value="' + p.size[0] + '"> × <input type="number" min="1" max="400" step="0.1" data-k="h" value="' + p.size[1] + '"></span></label>'
          : '<label>Photo shows about' + (p.auto ? ' <span class="flag ok">measured from the grout</span>' : '') + '<span class="sz"><input type="number" min="20" max="600" step="5" data-k="laidCm" value="' + p.laidCm + '"> cm across</span></label>') +
        '<label>Price<span class="pr"><input type="number" min="0" step="0.01" data-k="price" value="' + p.price + '"><select data-k="per">' + Object.keys(PER).map(function (k) { return '<option value="' + k + '"' + (p.per === k ? ' selected' : '') + '>' + PER[k] + '</option>'; }).join('') + '</select></span>' +
          '<span class="pr">m² per box <input type="number" min="0.1" step="0.01" data-k="boxM2" value="' + p.boxM2 + '"></span></label>' +
        '<div class="cell"><label>Goes on</label><div class="sf"><label><input type="checkbox" data-sf="floor"' + (p.surfaces.indexOf('floor') >= 0 ? ' checked' : '') + '> Floor</label><label><input type="checkbox" data-sf="wall"' + (p.surfaces.indexOf('wall') >= 0 ? ' checked' : '') + '> Wall</label></div>' +
          '<select data-k="finish" aria-label="Finish">' + ['matt', 'satin', 'polished', 'glazed'].map(function (f) { return '<option' + (p.finish === f ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>' +
        '</div>';
    }).join('');
    $('#moreBtn').hidden = v.length <= shown;
    $('#moreBtn').textContent = 'Show more (' + (v.length - shown) + ')';
  }
  $('#list').addEventListener('change', function (e) {
    var row = e.target.closest('.p'); if (!row) return; var p = P[+row.dataset.i], k = e.target.dataset.k;
    if (e.target.dataset.sf) { var s = e.target.dataset.sf; p.surfaces = p.surfaces.filter(function (x) { return x !== s; }); if (e.target.checked) p.surfaces.push(s); if (!p.surfaces.length) p.surfaces = ['floor']; }
    else if (k === 'on') p.on = e.target.checked;
    else if (k === 'w') { p.size[0] = +e.target.value || p.size[0]; p.sizeSure = true; }
    else if (k === 'h') { p.size[1] = +e.target.value || p.size[1]; p.sizeSure = true; }
    else if (k === 'price' || k === 'boxM2' || k === 'laidCm') { p[k] = +e.target.value || 0; if (k === 'laidCm') { p.laidSize = null; p.auto = false; } }
    else if (k === 'category') { p.category = e.target.value; if (p.category !== 'tile') { p.kind = 'laid'; p.surfaces = ['floor']; } }
    else { p[k] = e.target.value; if (k === 'kind') { p.laidSize = null; p.auto = false; } }
    built = null; $('#tryBtn').hidden = true;
    if (k === 'on' || k === 'kind' || k === 'category' || k === 'w' || k === 'h') render();
    else $('#count').textContent = P.filter(function (x) { return x.on; }).length + ' of ' + P.length + ' ticked';
  });
  $('#q').addEventListener('input', function () { shown = 60; render(); });
  $('#show').addEventListener('change', function () { shown = 60; render(); });
  $('#moreBtn').addEventListener('click', function () { shown += 120; render(); });
  $('#tickAll').addEventListener('click', function () { visible().forEach(function (p) { if (p.images.length) p.on = true; }); render(); });
  $('#untickAll').addEventListener('click', function () { visible().forEach(function (p) { p.on = false; }); render(); });

  /* ------------------------------------------------------------ 3. textures and the preview */
  // what the Studio needs to know about a product (the server keeps the same shape)
  function meta(p) {
    var w = p.kind === 'laid' ? (p.laidSize ? p.laidSize[0] : p.laidCm) : p.size[0], h = p.kind === 'laid' ? (p.laidSize ? p.laidSize[1] : p.laidCm) : p.size[1];
    var m2 = { m2: p.price, sqft: p.price * 10.7639, box: p.price / Math.max(0.1, p.boxM2), piece: p.kind === 'tile' ? p.price / Math.max(1e-4, p.size[0] * p.size[1] / 1e4) : p.price }[p.per];
    var hex = p.kind === 'tile' && /hex/i.test(p.name);
    var lay = p.kind === 'laid' ? ['laid'] : hex ? ['hex'] : ['straight', 'brick', 'third', 'diagonal'].concat(Math.max(w, h) >= 2.5 * Math.min(w, h) ? ['herringbone', 'chevron', 'basket', 'vertical'] : []);
    return { id: p.id, name: p.name, collection: '', category: p.category, kind: p.kind, size: [w, h], finish: p.finish, price: Math.round(m2 * 100) / 100,
      box: p.boxM2, colour: '', grid: [1, 1], grout: { color: '#E6E1D8', width: p.kind === 'laid' ? 0 : 2 }, layouts: lay, surfaces: p.surfaces.slice(), link: p.link };
  }
  function proxied(u) { if (/cdn\.shopify\.com|\/cdn\/shop\//.test(u)) u += (u.indexOf('?') < 0 ? '?' : '&') + 'width=1400'; return STORE + '/img?u=' + encodeURIComponent(u); }
  // straight from the shop when its image host allows it (Shopify does), through our proxy when it does not
  function loadPic(src) { return new Promise(function (res, rej) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('photo')); }; i.src = src; }); }
  function img(u) {
    var direct = /cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'width=1400' : u;
    return loadPic(direct).catch(function () { return loadPic(proxied(u)); });
  }
  function blob(c, q) {
    return new Promise(function (res) { c.toBlob(function (b) { if (b && b.type === 'image/webp') return res(b); c.toBlob(res, 'image/jpeg', q); }, 'image/webp', q); });
  }
  // a single tile on a plain background: keep only the tile, then cut it to the tile's shape
  function trim(cv) {
    var W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data;
    function px(x, y) { var i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; }
    var cs = [px(2, 2), px(W - 3, 2), px(2, H - 3), px(W - 3, H - 3)], bg = [0, 1, 2].map(function (k) { return (cs[0][k] + cs[1][k] + cs[2][k] + cs[3][k]) / 4; });
    var spread = Math.max.apply(null, cs.map(function (c) { return Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]); }));
    if (spread > 40) return [0, 0, W, H];                     // the corners differ: the photo is the tile itself
    function differs(x, y) { var c = px(x, y); return Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > 36; }
    function rowHit(y) { var n = 0; for (var x = 0; x < W; x += 3) if (differs(x, y)) n++; return n > W / 3 * 0.15; }
    function colHit(x) { var n = 0; for (var y = 0; y < H; y += 3) if (differs(x, y)) n++; return n > H / 3 * 0.15; }
    var y0 = 0, y1 = H - 1, x0 = 0, x1 = W - 1;
    while (y0 < H / 2 && !rowHit(y0)) y0++; while (y1 > H / 2 && !rowHit(y1)) y1--;
    while (x0 < W / 2 && !colHit(x0)) x0++; while (x1 > W / 2 && !colHit(x1)) x1--;
    if (x1 - x0 < W * 0.25 || y1 - y0 < H * 0.25) return [0, 0, W, H];
    var ix = Math.round((x1 - x0) * 0.015), iy = Math.round((y1 - y0) * 0.015);   // a hair inside, off the tile's edge
    return [x0 + ix, y0 + iy, x1 - x0 - 2 * ix, y1 - y0 - 2 * iy];
  }
  /* Many shop photos show tiles already laid, with grout, not one tile. Grout lines are straight and evenly
     spaced, so the brightness of each row (and column) rises and falls with a steady rhythm. That rhythm is
     the tile in pixels; with the tile's size from its title it gives the photo's real width, and cutting the
     photo exactly on grout lines makes it repeat with no seam. Returns null for a photo of one tile. */
  function gridOf(cv) {
    var W = cv.width, H = cv.height, N = 256, s = Math.min(W, H) * 0.94, x0 = (W - s) / 2, y0 = (H - s) / 2;
    var c = document.createElement('canvas'); c.width = c.height = N; var g = c.getContext('2d'); g.drawImage(cv, x0, y0, s, s, 0, 0, N, N);
    var d = g.getImageData(0, 0, N, N).data, col = new Float32Array(N), row = new Float32Array(N);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var i = (y * N + x) * 4, L = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; col[x] += L / N; row[y] += L / N; }
    function rhythm(pr) {
      var m = new Float32Array(N), v = 0, k, j;
      for (k = 0; k < N; k++) { var a = 0, n = 0; for (j = Math.max(0, k - 10); j <= Math.min(N - 1, k + 10); j++) { a += pr[j]; n++; } m[k] = pr[k] - a / n; v += m[k] * m[k]; }
      if (v / N < 1.5) return null;                          // flat: no lines at all
      var best = 0, R = [];
      for (var lag = 12; lag <= N / 2.5; lag++) { var r = 0; for (k = 0; k + lag < N; k++) r += m[k] * m[k + lag]; r = r / v * N / (N - lag); R[lag] = r; if (r > best) best = r; }
      if (best < 0.45) return null;
      for (lag = 12; lag <= N / 2.5; lag++) if (R[lag] > 0.8 * best && R[lag] >= (R[lag - 1] || 0) && R[lag] >= (R[lag + 1] || 0)) break;
      var ph = 0, top = -1; for (k = 0; k < lag; k++) if (Math.abs(m[k]) > top) { top = Math.abs(m[k]); ph = k; }   // a grout line
      return { period: lag, phase: ph, strength: best };
    }
    var cx = rhythm(col), cy = rhythm(row);
    if (!cx && !cy) return null;
    return { s: s, x0: x0, y0: y0, N: N, cx: cx, cy: cy };
  }
  function laidCut(p, cv, G) {
    var k = G.s / G.N, big = Math.max(p.size[0], p.size[1]), sm = Math.min(p.size[0], p.size[1]), cmPx;
    var px = G.cx && G.cx.period * k, py = G.cy && G.cy.period * k;
    if (px && py) cmPx = (Math.max(px, py) === px ? big / px + sm / py : big / py + sm / px) / 2;
    else cmPx = sm / (px || py);                                  // lines one way only: running bond, rows a tile high
    // whole tiles only, starting on a grout line
    function span(a, pr, len) { if (!a) return [pr ? pr : 0, len]; var p0 = a.phase * k, per = a.period * k, n = Math.max(1, Math.floor((len - p0) / per)); return [p0, n * per]; }
    var sx = span(G.cx, 0, G.s), sy = span(G.cy, 0, G.s);
    return { r: [G.x0 + sx[0], G.y0 + sy[0], sx[1], sy[1]], size: [Math.round(sx[1] * cmPx * 10) / 10, Math.round(sy[1] * cmPx * 10) / 10] };
  }
  function cut(p) {
    return img(p.images[p.pick || 0]).then(function (im) {
      var cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext('2d').drawImage(im, 0, 0);
      var tex = document.createElement('canvas'), r;
      var G = p.kind === 'tile' && p.sizeFound ? gridOf(cv) : null;
      if (G) {                                                    // tiles already laid in the photo
        var lc = laidCut(p, cv, G);
        if (lc.size[0] > 5 && lc.size[0] < 600 && lc.size[1] > 5 && lc.size[1] < 600) {
          p.kind = 'laid'; p.laidSize = lc.size; p.laidCm = Math.round(Math.max(lc.size[0], lc.size[1])); p.auto = true;
          r = lc.r; var sc = Math.min(1, 1024 / Math.max(r[2], r[3]));
          tex.width = Math.max(32, Math.round(r[2] * sc)); tex.height = Math.max(32, Math.round(r[3] * sc));
        } else G = null;
      }
      if (G) { /* r and tex are set */ }
      else if (p.kind === 'tile') {
        r = trim(cv);
        var want = p.size[1] / p.size[0], have = r[3] / r[2];
        if (have > want) { var nh = r[2] * want; r = [r[0], r[1] + (r[3] - nh) / 2, r[2], nh]; } else { var nw = r[3] / want; r = [r[0] + (r[2] - nw) / 2, r[1], nw, r[3]]; }
        tex.width = 512; tex.height = Math.max(32, Math.min(1024, Math.round(512 * want)));
      } else {
        var s = Math.min(cv.width, cv.height) * 0.92; r = [(cv.width - s) / 2, (cv.height - s) / 2, s, s];
        tex.width = tex.height = Math.min(1024, Math.round(s));
      }
      var g = tex.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, r[0], r[1], r[2], r[3], 0, 0, tex.width, tex.height);
      var th = document.createElement('canvas'); th.width = th.height = 260; var t = Math.min(tex.width, tex.height);
      var tg = th.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(tex, (tex.width - t) / 2, (tex.height - t) / 2, t, t, 0, 0, 260, 260);
      return Promise.all([blob(tex, 0.88), blob(th, 0.86)]).then(function (b) { return { texBlob: b[0], thumbBlob: b[1] }; });
    });
  }
  function pool(items, n, fn, step) {
    var i = 0, done = 0;
    return new Promise(function (res) {
      function next() {
        if (i >= items.length) { if (done === items.length) res(); return; }
        var it = items[i++];
        fn(it).catch(function () {}).then(function () { done++; step(done, items.length); if (done === items.length) res(); else next(); });
      }
      if (!items.length) res();
      for (var k = 0; k < n; k++) next();
    });
  }
  $('#buildBtn').addEventListener('click', function () {
    var on = P.filter(function (p) { return p.on && p.images.length; });
    if (!on.length) { status('#s3status', 'Tick at least one product with a photo.', true); return; }
    $('#buildBtn').disabled = true; $('#bar').hidden = false; $('#texgrid').innerHTML = ''; status('#s3status', 'Cutting tiles from your photos…');
    var out = [], failed = 0;
    pool(on, 10, function (p) {
      return cut(p).then(function (b) {
        var m = meta(p); m.texBlob = b.texBlob; m.thumbBlob = b.thumbBlob; out.push(m);
        if (out.length <= 48) $('#texgrid').insertAdjacentHTML('beforeend', '<figure><img src="' + URL.createObjectURL(b.thumbBlob) + '" alt=""><figcaption>' + esc(p.name) + '</figcaption></figure>');
      }, function () { failed++; });
    }, function (d, n) { $('#bar i').style.width = Math.round(100 * d / n) + '%'; status('#s3status', 'Cutting tiles from your photos… ' + d + ' of ' + n); })
      .then(function () {
        out.sort(function (a, b) { return on.findIndex(function (p) { return p.id === a.id; }) - on.findIndex(function (p) { return p.id === b.id; }); });
        built = out; render();
        return savePreview({ name: $('#shopName').value || 'Your store', colour: $('#shopColour').value, site: $('#shopSite').value || source.site, products: out });
      })
      .then(function () {
        status('#s3status', built.length + ' products ready' + (failed ? ' (' + failed + ' photos could not be opened and were left out)' : '') + '. Open your Studio to try them, then put it live below.');
        $('#tryBtn').hidden = false; $('#s4').hidden = false; $('#buildBtn').disabled = false; track('built', { n: built.length, failed: failed });
      })
      .catch(function (e) { console.error(e); status('#s3status', 'Something went wrong making your Studio. Try again.', true); $('#buildBtn').disabled = false; });
  });
  // a US store prices per square foot: show its customers square feet too
  function unit() { var on = (built || []).length ? P.filter(function (p) { return p.on; }) : P; var n = on.filter(function (p) { return p.per === 'sqft'; }).length; return n * 2 >= on.length && on.length ? 'sqft' : source.currency === 'USD' ? 'sqft' : 'm2'; }
  function savePreview(d) {
    d.unit = unit();
    return new Promise(function (res, rej) {
      var rq = indexedDB.open('arqr-tiles', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onerror = function () { rej(rq.error); };
      rq.onsuccess = function () { var tx = rq.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(d, 'preview'); tx.oncomplete = res; tx.onerror = function () { rej(tx.error); }; };
    });
  }
  $('#tryBtn').addEventListener('click', function () {
    // the name and colour typed below show in the preview too
    if (built) savePreview({ name: $('#shopName').value || 'Your store', colour: $('#shopColour').value, site: $('#shopSite').value || source.site, products: built });
    track('preview');
  });

  /* ------------------------------------------------------------ or: we set it up for them */
  $('#sendForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = new FormData(e.target), btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Sending…';
    var msg = 'Tile Studio: please set up our range\nShop: ' + f.get('shop') + '\nCollection / list / photos: ' + f.get('link') + '\n\n' + (f.get('note') || '');
    fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.get('name'), email: f.get('email'), phone: f.get('phone'), message: msg }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) throw new Error(r.error); status('#sendStatus', 'Sent. We will email you your Studio links, usually within one working day.'); e.target.reset(); track('send-us'); })
      .catch(function () { status('#sendStatus', 'That did not send. Try again, or email us.', true); })
      .then(function () { btn.disabled = false; btn.textContent = 'Send us my collection'; });
  });

  /* ------------------------------------------------------------ 4. live */
  // ?fresh=1 always makes a NEW Studio (our outreach makes one per store from the same browser)
  if (new URLSearchParams(location.search).get('fresh') === '1') localStorage.removeItem('arqr-tiles-shop');
  var saved = null; try { saved = JSON.parse(localStorage.getItem('arqr-tiles-shop') || 'null'); } catch (e) {}
  if (saved) {
    $('#shopName').value = saved.name || ''; $('#shopEmail').value = saved.email || ''; $('#shopSite').value = saved.site || ''; if (saved.colour) $('#shopColour').value = saved.colour;
    $('#liveBtn').textContent = 'Update my Studio';
    status('#s1status', 'Welcome back, ' + (saved.name || 'your store') + '. Read your range again to update your Studio.');
  }
  $('#liveForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!built || !built.length) { status('#s4status', 'Make your Studio first (step 3).', true); return; }
    var body = { unit: unit(), name: $('#shopName').value.trim(), email: $('#shopEmail').value.trim(), site: $('#shopSite').value.trim(), colour: $('#shopColour').value,
      products: built.map(function (m) { var c = Object.assign({}, m); delete c.texBlob; delete c.thumbBlob; return c; }) };
    if (saved && saved.slug && saved.key) { body.slug = saved.slug; body.key = saved.key; }
    $('#liveBtn').disabled = true; status('#s4status', 'Saving your range…'); $('#bar').hidden = false;
    fetch(STORE + '/shops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { if (r.status === 403 && body.slug) { saved = null; localStorage.removeItem('arqr-tiles-shop'); throw new Error('This browser\'s key no longer matches that Studio. Press the button again to make a new one.'); } if (!r.ok) throw new Error('Saving failed (' + r.status + '). Try again.'); return r.json(); })
      .then(function (j) {
        saved = { slug: j.slug, key: j.key, name: body.name, email: body.email, site: body.site, colour: body.colour };
        localStorage.setItem('arqr-tiles-shop', JSON.stringify(saved));
        var jobs = []; built.forEach(function (m) { jobs.push([m.id, 'tex', m.texBlob]); jobs.push([m.id, 'thumb', m.thumbBlob]); });
        // in batches of about 2 MB: one request and one save on the server per batch
        var batches = [], cur = [], size = 0;
        jobs.forEach(function (jb) { if (cur.length && (size + jb[2].size > 2e6 || cur.length >= 36)) { batches.push(cur); cur = []; size = 0; } cur.push(jb); size += jb[2].size; });
        if (cur.length) batches.push(cur);
        function b64(bl) { return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1]); }; fr.readAsDataURL(bl); }); }
        var bad = 0, sent = 0;
        return pool(batches, 3, function (bt) {
          return Promise.all(bt.map(function (jb) { return b64(jb[2]).then(function (d) { return { id: jb[0], kind: jb[1], data: d }; }); }))
            .then(function (files) { return fetch(STORE + '/shops/' + j.slug + '/texbatch', { method: 'POST', headers: { 'X-Shop-Key': j.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ files: files }) }); })
            .then(function (r) { return r.ok ? r.json() : { saved: 0 }; }).then(function (x) { bad += bt.length - (x.saved || 0); }, function () { bad += bt.length; })
            .then(function () { sent += bt.length; });
        }, function () { var pc = Math.round(100 * sent / jobs.length); $('#bar i').style.width = pc + '%'; status('#s4status', 'Uploading your tiles… ' + pc + '%'); })
          .then(function () { return { j: j, bad: bad }; });
      })
      .then(function (r) {
        var j = r.j, origin = 'https://arqr360.com';
        $('#studioLink').value = origin + '/tiles/studio/?shop=' + j.slug;
        $('#snippet').value = '<script src="' + origin + '/tiles/button.js" data-shop="' + j.slug + '" async></' + 'script>';
        $('#dashLink').value = origin + '/saleengine/?shop=' + j.slug + '#/studio?key=' + j.key;
        $('#openLive').href = $('#studioLink').value; $('#openDash').href = $('#dashLink').value;
        $('#done').hidden = false; $('#liveBtn').textContent = 'Update my Studio';
        status('#s4status', j.count + ' products are live.' + (r.bad ? ' ' + Math.round(r.bad / 2) + ' tiles did not upload; press Update to try them again.' : ''));
        track('live', { n: j.count }); $('#done').scrollIntoView({ behavior: 'smooth', block: 'start' });
      })
      .catch(function (err) { status('#s4status', err.message, true); })
      .then(function () { $('#liveBtn').disabled = false; });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return; var el = document.getElementById(b.dataset.copy);
    el.select(); (navigator.clipboard ? navigator.clipboard.writeText(el.value) : Promise.resolve(document.execCommand('copy'))).then(function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); });
  });
  // arriving from the /tiles page with a store link: read it straight away
  var pre = new URLSearchParams(location.search).get('url');
  if (pre) { $('#url').value = pre; setTimeout(function () { $('#readBtn').click(); }, 300); }
})();
