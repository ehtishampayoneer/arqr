/* ARQR360 rug room view (prototype, 20 Dec 2026).
   A shopper's room photo -> the room AI (same server as the Tile Studio) finds the floor, any rug already
   there, and the room's depth -> ARQRGeom measures the floor in metres -> the rug is drawn on the floor
   plane at its real size, only where floor (or an old rug) is visible, so sofas, tables and people stay in
   front. The room's own light is kept on the rug; a thin contact shadow sits around its edge. */
(function () {
  'use strict';
  var PARSER = 'https://ehtishampayoneer--arqr-roomseg-parser-web.modal.run';
  var SCALER = 'https://ehtishampayoneer--arqr-roomscale-scale-web.modal.run';
  var RUGS = [
    // sizes = the sizes the store sells (w x l, cm), from the product page (runners are a different picture: not here)
    { id: 'tabriz-alvin-blue', name: 'Tabriz Alvin Blue', w: 1.60, l: 2.30, src: 'rugs/tabriz-alvin-blue.jpg', sizes: [[160, 230], [200, 290], [240, 310], [300, 400]] },
    { id: 'annabelle-grey', name: 'Annabelle Grey', w: 1.55, l: 2.25, src: 'rugs/annabelle-grey.jpg', sizes: [[155, 225]] },
    { id: 'tabriz-alvin-runner', name: 'Tabriz Alvin Blue runner', w: 0.80, l: 4.00, src: 'rugs/tabriz-alvin-runner.webp', sizes: [[80, 400]] }
  ];
  // the sample catalogue's rugs (/terra): flat pictures made from their 3D models, sizes as listed. cut = fringe or uneven edge (see-through)
  var TERRA = [
    { id: 'antique-turkish-runner-carpet', name: 'Antique Turkish Runner Carpet', w: 1.00, l: 1.96, src: 'rugs/terra/antique-turkish-runner-carpet.webp', sizes: [[100, 196]], cut: true },
    { id: 'ava-large-geometric-hand-tufted-wool-rug', name: 'Ava Large Geometric Hand Tufted Wool Rug', w: 1.60, l: 2.30, src: 'rugs/terra/ava-large-geometric-hand-tufted-wool-rug.webp', sizes: [[160, 230]], cut: true },
    { id: 'bess-arabian-gallery-kilim-i-runner', name: 'Bess Arabian Gallery Kilim Runner', w: 1.47, l: 3.00, src: 'rugs/terra/bess-arabian-gallery-kilim-i-runner.webp', sizes: [[147, 300]], cut: true },
    { id: 'bhadoi-rug', name: 'Bhadoi Rug', w: 1.72, l: 2.41, src: 'rugs/terra/bhadoi-rug.webp', sizes: [[172, 241]], cut: true },
    { id: 'boho-rug', name: 'Boho Rug', w: 1.83, l: 3.00, src: 'rugs/terra/boho-rug.webp', sizes: [[183, 300]] },
    { id: 'carpet-2', name: 'Carpet II', w: 1.68, l: 3.00, src: 'rugs/terra/carpet-2.webp', sizes: [[168, 300]], cut: true },
    { id: 'carpet-carpet', name: 'Carpet Carpet', w: 1.96, l: 3.00, src: 'rugs/terra/carpet-carpet.webp', sizes: [[196, 300]] },
    { id: 'fine-persian-heriz-carpet', name: 'Fine Persian Heriz Carpet', w: 2.20, l: 3.00, src: 'rugs/terra/fine-persian-heriz-carpet.webp', sizes: [[220, 300]], cut: true },
    { id: 'game-ready-carpet', name: 'Carpet', w: 1.10, l: 1.69, src: 'rugs/terra/game-ready-carpet.webp', sizes: [[110, 169]] },
    { id: 'persian-nain-carpet', name: 'Persian Nain Carpet', w: 2.23, l: 3.00, src: 'rugs/terra/persian-nain-carpet.webp', sizes: [[223, 300]], cut: true },
    { id: 'persian-tabriz-pictorial-carpet', name: 'Persian Tabriz Pictorial Carpet', w: 2.18, l: 3.00, src: 'rugs/terra/persian-tabriz-pictorial-carpet.webp', sizes: [[218, 300]], cut: true },
    { id: 'signed-persian-nain-square-carpet', name: 'Signed Persian Nain Square Carpet', w: 2.62, l: 2.88, src: 'rugs/terra/signed-persian-nain-square-carpet.webp', sizes: [[262, 288]], cut: true }
  ];
  // the sample rugs made for other stores (/sample/<id>). fr: the fringe hangs past the listed length
  var SAMPLES = [
    { id: 'afshar-2015-070', name: 'Afshar #2015-070', w: 1.10, l: 1.85, src: 'rugs/afshar-2015-070.webp', sizes: [[110, 185]], store: 'prg', cut: true, fr: 1.0859 },
    { id: 'mashad-8842', name: 'Mashad #8842', w: 2.86, l: 3.80, src: 'rugs/mashad-8842.webp', sizes: [[286, 380]], store: 'prg', cut: true, fr: 1.0116 },
    { id: 'sirjan-2015-016', name: 'Sirjan #2015-016', w: 1.50, l: 2.28, src: 'rugs/sirjan-2015-016.webp', sizes: [[150, 228]], store: 'prg', cut: true, fr: 1.0702 },
    { id: 'belmont-old-rose', name: 'Belmont, Old Rose', w: 1.83, l: 2.74, src: 'rugs/belmont-old-rose.webp', sizes: [[183, 274]], store: 'nordic' },
    { id: 'chobi-15545', name: 'Afghan Chobi Royal 15545', w: 1.69, l: 2.48, src: 'rugs/chobi-15545.webp', sizes: [[169, 248]], store: 'iranian' },
    { id: 'dazzle-jz826a', name: 'Dazzle JZ-826A', w: 1.00, l: 1.50, src: 'rugs/dazzle-jz826a.webp', sizes: [[100, 150]], store: 'heritage' },
    { id: 'jozan-a6237', name: 'Floral Jozan', w: 1.04, l: 1.81, src: 'rugs/jozan-a6237.webp', sizes: [[104, 181]], store: 'rugshop', cut: true, fr: 1.0884 },
    { id: 'kabul-runner-rost', name: 'Kabul runner, Rost', w: 0.67, l: 5.00, src: 'rugs/kabul-runner-rost.webp', sizes: [[67, 500]], store: 'mattbutiken' },
    { id: 'keshan-rohdan', name: 'Keshan Rohdan', w: 2.10, l: 3.08, src: 'rugs/keshan-rohdan.webp', sizes: [[210, 308]], store: 'bouznah', cut: true, fr: 1.0455 },
    { id: 'sahara-luxe', name: 'Sahara Luxe', w: 1.60, l: 2.30, src: 'rugs/sahara-luxe.webp', sizes: [[160, 230], [200, 290], [240, 330], [280, 380], [300, 400]], store: 'rugnroll' },
    { id: 'spatial-drift-rug', name: 'Spatial Drift', w: 1.40, l: 1.98, src: 'rugs/spatial-drift-rug.webp', sizes: [[140, 198]], store: 'spatial' },
    { id: 'aub-02-aqua-sand', name: 'Aubrey AUB-02 Aqua / Sand', w: 2.29, l: 2.90, src: 'rugs/aub-02-aqua-sand.webp', sizes: [[152, 213], [229, 290], [251, 343], [305, 427]], store: 'rugresources' },
    { id: 'aub-02-aqua-sand-runner', name: 'Aubrey AUB-02 runner', w: 0.76, l: 2.29, src: 'rugs/aub-02-aqua-sand-runner.webp', sizes: [[76, 229]], store: 'rugresources' },
    { id: 'aub-02-aqua-sand-round', name: 'Aubrey AUB-02 round', w: 2.29, l: 2.29, src: 'rugs/aub-02-aqua-sand-round.webp', sizes: [[152, 152], [229, 229]], store: 'rugresources', cut: true },
    { id: 'vintage-persa-661856', name: 'Vintage Persian runner', w: 0.81, l: 2.57, src: 'rugs/vintage-persa-661856.webp', sizes: [[81, 257]], store: 'piso', cut: true, fr: 1.0311 }
  ];
  var own = SAMPLES.filter(function (r) { return r.id === new URLSearchParams(location.search).get('rug'); })[0];
  if (own) RUGS = SAMPLES.filter(function (r) { return r.store === own.store; });      // only that store's rugs, never another store's
  if (new URLSearchParams(location.search).get('shop') === 'terra') RUGS = TERRA;   // a shop's button shows that shop's rugs only
  // 21 Dec: only rooms with plenty of open floor. r2-r5 and r7 hide most of theirs behind furniture, so the rug seemed to vanish.
  // g1-g5 are our own built rooms: their exact floor is known (Hm in the saved answer), nothing is estimated.
  var ROOMS = ['g1', 'r1', 'g2', 'g5', 'g3', 'g4'];
  var $ = function (s) { return document.querySelector(s); };
  var view = $('#view'), vg = view.getContext('2d');
  var S = { room: null, rug: null, x: 0, y: 0, a: 0, before: false, cmp: false, split: 0.5, other: null };
  window.__rug = S;                                   // for tests

  function busy(on, txt) { $('#busy').hidden = !on; if (txt) $('#busyText').textContent = txt; }
  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }
  function canvasOf(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ------------------------------------------------------------------ the room AI */
  var scaleAsk = Promise.resolve(null);
  // 21 Dec: our own sample rooms never change, so the AI's answers for them are saved (rooms/<id>.json: exactly what the
  // two servers replied). They open at once; if a saved answer is missing, the AI is asked as for any photo.
  var early = {};                                     // asked for as soon as a room is picked, not after its photo has arrived
  function saved(id) { var p = early[id]; if (p) { delete early[id]; return p; } return fetch('rooms/' + id + '.json').then(function (r) { if (!r.ok) throw new Error('no saved answer'); return r.json(); }); }
  function parse(photo, id) {
    if (id) return saved(id).then(unpack).catch(function () { return parse(photo); });
    var k = Math.min(1, 1280 / Math.max(photo.width, photo.height)), c = canvasOf(Math.round(photo.width * k), Math.round(photo.height * k));
    c.getContext('2d').drawImage(photo, 0, 0, c.width, c.height);
    return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.86); })
      .then(function (b) {
        // 20 Dec: the room's true scale (Depth Anything 3 metric) on its own server, asked at the same time
        scaleAsk = fetch(SCALER + '/scale', { method: 'POST', signal: AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined, body: b, headers: { 'Content-Type': 'image/jpeg' } }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
        return fetch(PARSER + '/parse', { method: 'POST', body: b, headers: { 'Content-Type': 'image/jpeg' } });
      })
      .then(function (r) { if (!r.ok) throw new Error('parser ' + r.status); return r.json(); })
      .then(function (j) {
        // 22 Dec: the size AI can be slow to wake (it once waited 2.5 min for a free graphics card). The rug no longer
        // waits more than 5 s for it: it is placed with the furniture-based size, and moved to the exact size when it answers.
        var late = new Promise(function (res) { setTimeout(function () { res('late'); }, 5000); });
        return Promise.race([scaleAsk, late]).then(function (sj) {
          if (sj !== 'late') { j.sc = sj; return unpack(j); }
          var j2 = Object.assign({}, j); j.sc = null;
          return unpack(j).then(function (P) { P.later = scaleAsk.then(function (s) { if (!s) return null; j2.sc = s; return unpack(j2); }); return P; });
        });
      });
  }
  function unpack(j) {
        var bin = atob(j.labels_z), u = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        var st = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'));
        return new Response(st).arrayBuffer().then(function (buf) {
          var raw = atob(j.depth), n = j.dw * j.dh, D = new Float32Array(n), span = j.dmax - j.dmin;
          for (var q = 0; q < n; q++) D[q] = j.dmin + (raw.charCodeAt(2 * q) | (raw.charCodeAt(2 * q + 1) << 8)) / 65535 * span;
          var M = null; if (j.sc && j.sc.mnet && j.sc.dw === j.dw && j.sc.dh === j.dh) { var rm = atob(j.sc.mnet); M = new Float32Array(n); for (q = 0; q < n; q++) M[q] = (rm.charCodeAt(2 * q) | (rm.charCodeAt(2 * q + 1) << 8)) / 100; }
          return Promise.all([j.floor ? loadImg('data:image/png;base64,' + j.floor) : null, j.wall ? loadImg('data:image/png;base64,' + j.wall) : null])
            .then(function (im) { return { ids: new Uint8Array(buf), w: j.w, h: j.h, depth: { w: j.dw, h: j.dh, data: D }, metric: M, mw: j.sc && j.sc.mw, lens: j.sc && j.sc.lens, Hm: j.Hm, floorImg: im[0], wallImg: im[1] }; });
        });
  }
  // a W x H mask canvas: the server's refined floor, or labels
  function maskCanvas(img, W, H) { var c = canvasOf(W, H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, W, H); return c; }
  function labelCanvas(P, list, W, H) {
    var c = canvasOf(P.w, P.h), g = c.getContext('2d'), id = g.createImageData(P.w, P.h), hit = 0;
    for (var i = 0; i < P.w * P.h; i++) { var on = list.indexOf(P.ids[i]) >= 0; if (on) hit++; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = on ? 255 : 0; id.data[i * 4 + 3] = 255; }
    g.putImageData(id, 0, 0);
    var o = canvasOf(W, H), og = o.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(c, 0, 0, W, H);
    return hit > P.w * P.h * 0.002 ? o : null;
  }
  function red(c) { var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height); for (var i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return o; }

  /* ------------------------------------------------------------------ light: the floor's own light and shadows */
  function blurNorm(val, wt, W, H, r) {            // normalised box blur (3 passes) on a quarter-size grid
    var s = 4, w = Math.ceil(W / s), h = Math.ceil(H / s), A = new Float32Array(w * h), B = new Float32Array(w * h);
    for (var y = 0; y < H; y += s) for (var x = 0; x < W; x += s) { var i = y * W + x, j = (y / s) * w + (x / s); A[j] = val[i] * wt[i]; B[j] = wt[i]; }
    var rr = Math.max(1, Math.round(r / s));
    function box(a) {
      var t = new Float32Array(w * h), y, x, acc;
      for (y = 0; y < h; y++) { acc = 0; for (x = -rr; x <= rr; x++) acc += a[y * w + Math.min(w - 1, Math.max(0, x))]; for (x = 0; x < w; x++) { t[y * w + x] = acc; acc += a[y * w + Math.min(w - 1, x + rr + 1)] - a[y * w + Math.max(0, x - rr)]; } }
      for (x = 0; x < w; x++) { acc = 0; for (y = -rr; y <= rr; y++) acc += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (y = 0; y < h; y++) { a[y * w + x] = acc; acc += t[Math.min(h - 1, y + rr + 1) * w + x] - t[Math.max(0, y - rr) * w + x]; } }
    }
    for (var p = 0; p < 3; p++) { box(A); box(B); }
    var out = new Float32Array(W * H);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var jj = Math.min(h - 1, (y / s) | 0) * w + Math.min(w - 1, (x / s) | 0); out[y * W + x] = B[jj] > 1e-6 ? A[jj] / B[jj] : 0; }
    return out;
  }

  /* 20 Dec: any photo, any angle. The room AI's metric depth says how many metres away each floor pixel is;
     with the floor's tilt from the geometry, that gives the camera's real height above the floor
     (a parent crouching to photograph a child is ~0.9 m, standing ~1.5 m), and so the room's true scale. */
  function metricScale(geo, P, floorC, W, H) {
    var M = P.metric; if (!M || !P.mw) return null;
    var w = P.depth.w, h = P.depth.h, f = geo.f, cx = geo.cx, cy = geo.cy, nf = geo.floor.n;
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(floorC, 0, 0, w, h);
    var fm = g.getImageData(0, 0, w, h).data, hs = [];
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var i = y * w + x; if (fm[i * 4] < 200 || fm[(i - 1) * 4] < 200 || fm[(i + 1) * 4] < 200 || fm[(i - w) * 4] < 200 || fm[(i + w) * 4] < 200) continue;
      var z = M[i] * (f * P.mw / W) / 300; if (!(z > 0.2 && z < 20)) continue;   // metric depth = focal at the model's width x output / 300
      var rx = ((x + 0.5) * W / w - cx) / f, ry = ((y + 0.5) * H / h - cy) / f;
      var hh = z * (nf[0] * rx + nf[1] * ry + nf[2]);
      if (hh > 0.2 && hh < 3) hs.push(hh);
    }
    if (hs.length < 80) return null;
    hs.sort(function (p, q) { return p - q; });
    var camH = hs[hs.length >> 1], k = camH / geo.camH;
    if (!(camH > 0.5 && camH < 2.3)) return null;
    return { k: k, from: 'depth', camH: camH, n: hs.length };
  }

  function metricFloor(P, floorC, W, H, geo) {
    var M = P.metric; if (!M || !P.mw) return null;
    var w = P.depth.w, h = P.depth.h, f = geo.f, cx = geo.cx, cy = geo.cy, fz = (f * P.mw / W) / 300;
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(floorC, 0, 0, w, h);
    var fm = g.getImageData(0, 0, w, h).data, pts = [];
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var i = y * w + x; if (fm[i * 4] < 200 || fm[(i - 1) * 4] < 200 || fm[(i + 1) * 4] < 200 || fm[(i - w) * 4] < 200 || fm[(i + w) * 4] < 200) continue;
      var z = M[i] * fz; if (!(z > 0.2 && z < 15)) continue;
      pts.push([((x + 0.5) * W / w - cx) / f * z, ((y + 0.5) * H / h - cy) / f * z, z]);
    }
    if (pts.length < 150) return null;
    // RANSAC: the plane most floor points lie on (furniture edges and mislabelled bits fall away)
    var s0 = 7, rnd = function () { s0 = (s0 * 1664525 + 1013904223) >>> 0; return s0 / 4294967296; }, best = null;
    function plane(a, b, c) { var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      var n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(n[0], n[1], n[2]); if (L < 1e-9) return null;
      n = [n[0] / L, n[1] / L, n[2] / L]; var d = n[0] * a[0] + n[1] * a[1] + n[2] * a[2]; if (d < 0) { n = [-n[0], -n[1], -n[2]]; d = -d; } return { n: n, d: d }; }
    for (var it = 0; it < 400; it++) {
      var pl = plane(pts[(rnd() * pts.length) | 0], pts[(rnd() * pts.length) | 0], pts[(rnd() * pts.length) | 0]);
      if (!pl || pl.n[1] < 0.5) continue;                                   // a floor lies below the camera
      var cnt = 0; for (var k = 0; k < pts.length; k += 2) { var q = pts[k]; if (Math.abs(pl.n[0] * q[0] + pl.n[1] * q[1] + pl.n[2] * q[2] - pl.d) < 0.02 + 0.012 * q[2]) cnt++; }
      if (!best || cnt > best.cnt) best = { cnt: cnt, pl: pl };
    }
    if (!best) return null;
    // least squares on the inliers: y = a x + b z + c
    var A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0], ni = 0, pl0 = best.pl;
    pts.forEach(function (q) { if (Math.abs(pl0.n[0] * q[0] + pl0.n[1] * q[1] + pl0.n[2] * q[2] - pl0.d) >= 0.02 + 0.012 * q[2]) return;
      var r = [q[0], q[2], 1]; ni++; for (var a2 = 0; a2 < 3; a2++) { B[a2] += r[a2] * q[1]; for (var b2 = 0; b2 < 3; b2++) A[a2][b2] += r[a2] * r[b2]; } });
    if (ni < pts.length * 0.3) return null;
    var Ai = inv3(A), co = [0, 1, 2].map(function (r2) { return Ai[r2][0] * B[0] + Ai[r2][1] * B[1] + Ai[r2][2] * B[2]; });
    var L = Math.hypot(co[0], 1, co[1]), n = [-co[0] / L, 1 / L, -co[1] / L], camH = co[2] / L;
    if (!(camH > 0.45 && camH < 2.3)) return null;
    // the floor's own axes (x along the photo's width), origin under the camera; Hm: floor metres -> photo pixels
    var e1 = [1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]], l1 = Math.hypot(e1[0], e1[1], e1[2]); e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
    var e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]], O = [n[0] * camH, n[1] * camH, n[2] * camH];
    function Kv(v) { return [f * v[0] + cx * v[2], f * v[1] + cy * v[2], v[2]]; }
    var c1 = Kv(e1), c2 = Kv(e2), c3 = Kv(O), Hm = [[c1[0], c2[0], c3[0]], [c1[1], c2[1], c3[1]], [c1[2], c2[2], c3[2]]], s9 = Hm[2][2];
    Hm = Hm.map(function (row) { return row.map(function (v) { return v / s9; }); });
    return { n: n, camH: camH, Hm: Hm, inliers: ni / pts.length, tiltDeg: Math.acos(Math.min(1, n[1])) * 180 / Math.PI };
  }

  /* 20 Dec: measure the furniture's height with the guessed camera height, and correct the guess.
     Each furniture pixel's 3D point comes from the depth AI; its height above the floor is camH + up.X.
     The top of a coffee table is about 0.45 m, the top of a sofa's back about 0.85 m, in nearly every home. */
  // ADE20K ids -> the usual height of the object's top. Only furniture made to fit people: its height barely varies.
  // ADE20K ids -> the heights the top of that object usually has. Some are ambiguous (a "table" may be a low coffee
  // table or a dining table; a person may be a child or an adult): each object lists every likely height, and the
  // camera height that makes the most objects agree wins. Bed tops are left out (headboards and pillows mislead).
  var KNOWN = { 64: { h: [0.45], name: 'coffee table', w: 1.5 }, 15: { h: [0.45, 0.75], name: 'table', w: 1 },
    23: { h: [0.85], name: 'sofa', w: 1.5 }, 30: { h: [0.9], name: 'armchair', w: 1 }, 19: { h: [0.88], name: 'chair', w: 1 },
    33: { h: [0.75], name: 'desk', w: 1 }, 35: { h: [2.0], name: 'wardrobe', w: 1 } };
  function furnitureScale(geo, P, W, H, metric) {
    var dep = geo.depth, w = dep.w, h = dep.h, D = dep.data, f = geo.f, cx = geo.cx, cy = geo.cy, up = geo.up, t = geo.t, Sd = geo.S, camH = geo.camH;
    var found = [];
    Object.keys(KNOWN).forEach(function (id) {
      id = +id; var hs = [];
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var lx = Math.min(P.w - 1, Math.floor((x + 0.5) / w * P.w)), ly = Math.min(P.h - 1, Math.floor((y + 0.5) / h * P.h));
        if (P.ids[ly * P.w + lx] !== id) continue;
        var inside = true;   // keep well inside the object: depth blurs across its outline
        for (var d = -2; d <= 2 && inside; d += 4) { var ax = Math.min(P.w - 1, Math.max(0, lx + d * 3)), ay = Math.min(P.h - 1, Math.max(0, ly + d * 3)); if (P.ids[ly * P.w + ax] !== id || P.ids[ay * P.w + lx] !== id) inside = false; }
        if (!inside) continue;
        var Dv = D[y * w + x]; if (!(Dv > t)) continue;
        var u = (x + 0.5) * W / w - cx, v = (y + 0.5) * H / h - cy, z = Sd / (Dv - t);
        var ht = camH + up[0] * u / f * z + up[1] * v / f * z + up[2] * z;
        if (ht > 0.05 && ht < 3) hs.push(ht);
      }
      if (hs.length < 60) return;
      hs.sort(function (p, q) { return p - q; });
      found.push({ id: id, name: KNOWN[id].name, top: hs[Math.floor(hs.length * 0.9)], n: hs.length, h: KNOWN[id].h, w: KNOWN[id].w });
    });
    // people: head straight above feet that stand on the floor (like the door check); a child or an adult
    var mh = metric ? metric.camH : null;
    var ph = personHeights(geo, P, W, H);
    if (ph) found.push({ id: 12, name: 'person', top: ph.h, n: ph.n, h: [0.9, 1.15, 1.65], w: 0.7 });
    if (!found.length) return null;
    if (!found.length && !mh) return null;
    // try every camera height a phone is held at; each object votes for the closest of its likely heights
    var best = null;
    for (var c = 0.65; c <= 2.05; c += 0.01) {
      // the metric depth AI is the anchor when it answered; otherwise a weak pull towards a standing adult's 1.4 m
      var cost = mh ? 1.2 * Math.min(Math.abs(Math.log(c / mh)), 0.4) : 0.06 * Math.abs(Math.log(c / 1.4));
      found.forEach(function (o) {
        var m = o.top * c / camH, e = Infinity;          // the object's height if the camera were at c
        o.h.forEach(function (hh) { e = Math.min(e, Math.abs(Math.log(m / hh))); });
        cost += o.w * Math.sqrt(Math.min(o.n, 2000) / 2000) * Math.min(e, 0.3);
      });
      if (!best || cost < best.cost) best = { c: c, cost: cost };
    }
    var used = found.filter(function (o) { var m = o.top * best.c / camH; return o.h.some(function (hh) { return Math.abs(Math.log(m / hh)) < 0.25; }); });
    if (!used.length) return { k: 1, from: 'none', found: found };
    return { k: best.c / camH, from: used.map(function (o) { return o.name; }).join(' + '), found: found };
  }
  function personHeights(geo, P, W, H) {
    var ids = P.ids, iw = P.w, ih = P.h, sx = W / iw, sy = H / ih, f = geo.f, cx = geo.cx, cy = geo.cy, nf = geo.floor.n, up = geo.up, camH = geo.camH;
    var hs = [], edge = Math.max(3, Math.round(ih * 0.01));
    for (var x = 0; x < iw; x += 2) {
      var top = -1, bot = -1;
      for (var y = 0; y < ih; y++) if (ids[y * iw + x] === 12) { if (top < 0) top = y; bot = y; }
      if (top < 0 || top <= edge || bot >= ih - edge || bot - top < ih * 0.2) continue;   // whole person in the photo, standing
      var fl = 0; for (var k = 1; k <= edge + 2 && bot + k < ih; k++) { var q = ids[(bot + k) * iw + x]; if (q === 3 || q === 28) fl++; }
      if (fl < 2) continue;
      var u = (x + 0.5) * sx, vb = (bot + 1) * sy, vt = top * sy;
      var r = [(u - cx) / f, (vb - cy) / f, 1], dn = r[0] * nf[0] + r[1] * nf[1] + r[2] * nf[2]; if (dn <= 1e-4) continue;
      var Xb = [r[0] * camH / dn, r[1] * camH / dn, camH / dn], a = (vt - cy) / f, den = up[1] - a * up[2]; if (Math.abs(den) < 1e-6) continue;
      var hh = (a * Xb[2] - Xb[1]) / den; if (hh > 0.4 && hh < 3) hs.push(hh);
    }
    if (hs.length < 8) return null;
    hs.sort(function (p, q) { return p - q; });
    return { h: hs[Math.floor(hs.length * 0.75)], n: hs.length * 40 };
  }

  /* ------------------------------------------------------------------ open a room photo */
  var turn = 0;                                       // a slow photo must not replace a room picked after it
  function openPhoto(img, file, id, pre, keep) {
    var mine = ++turn, done = false;
    if (!pre) busy(true, id ? 'Opening the room…' : 'Finding your floor…');
    // 22 Dec: after a quiet spell the AI needs some seconds to wake. Say so, or it looks stuck
    if (!id && !pre) setTimeout(function () { if (mine === turn && !done) busy(true, 'Measuring your room… the first photo can take about 20 seconds'); }, 6000);
    var k = Math.min(1, 1650 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    var W = Math.round((img.naturalWidth || img.width) * k), H = Math.round((img.naturalHeight || img.height) * k);
    var photo = canvasOf(W, H); photo.getContext('2d').drawImage(img, 0, 0, W, H);
    var lens = file && ARQRGeom.focalFromFile ? ARQRGeom.focalFromFile(file, W, H) : Promise.resolve(null);
    return Promise.all([pre || parse(photo, id), lens]).then(function (r) {
      done = true; if (mine !== turn) return;
      var P = r[0];
      var floorC = P.floorImg ? maskCanvas(P.floorImg, W, H) : labelCanvas(P, [3], W, H);
      var wallC = P.wallImg ? maskCanvas(P.wallImg, W, H) : labelCanvas(P, [0], W, H);
      if (!floorC) throw new Error('no floor');
      // 22 Dec: a wide photo (a phone's 0.5x button) whose file does not say its lens: the server reads the lens from the
      // picture itself. Only a clearly wide answer is used; every other photo is treated as before.
      var LONG = Math.max(W, H);
      // A clearly wide photo in a phone's shape (4:3 or 16:9) is the phone's 0.5x lens, and those are nearly all 13-14 mm
      // (0.38-0.40 of the long side): that beats the reading, which on 15 real 0.5x photos was 10-45% too long.
      if (!r[1] && P.lens > 0.25 && P.lens < 0.64) {
        var ar = LONG / Math.min(W, H), phone = Math.abs(ar - 4 / 3) < 0.03 || Math.abs(ar - 16 / 9) < 0.04;
        r[1] = (phone && P.lens < 0.54 ? 0.39 : P.lens) * LONG;
      }
      S.lens = r[1] ? r[1] / LONG : null;
      var geo = ARQRGeom.solveAuto(P.depth, { floor: floorC, wall: wallC }, W, H, { photo: photo, f: r[1] || undefined });
      if (!geo) throw new Error('could not measure the floor');
      // 20 Dec: every phone's main camera has nearly the same lens (26 mm equivalent: focal = ~0.76 x the photo's long side).
      // Guessing the lens from lines in the photo swung from 0.56 to 1.15 on real photos, and a wrong lens makes the
      // rug the wrong size. With no lens in the file, use the phone lens unless the lines agree with it.
      var fr = geo.f / LONG;
      if (!r[1] && (fr < 0.66 || fr > 0.9)) { var gl = ARQRGeom.solve(P.depth, { floor: floorC, wall: wallC }, W, H, { f: 0.76 * LONG }); if (gl) geo = gl; }
      // the camera height is a guess and every size follows from it: correct it from a door (2.05 m) or, in most
      // living rooms, from the furniture (a coffee table top is ~45 cm high, a sofa back ~85 cm)
      var scale = null;
      try { var ds = ARQRGeom.doorScale(geo, P.ids, P.w, P.h, W, H); if (ds) scale = { k: ds.k, from: 'door' }; } catch (e) {}
      S.scaleMetric = null; try { S.scaleMetric = metricScale(geo, P, floorC, W, H); } catch (e) {}
      if (!scale) try { scale = furnitureScale(geo, P, W, H, S.scaleMetric); if (scale && scale.from === 'none') scale = null; if (scale && S.scaleMetric) scale.from += ' + depth'; } catch (e) {}
      if (!scale && S.scaleMetric) scale = S.scaleMetric;
      S.scale = scale;
      var dq = new URLSearchParams(location.search);   // testing only: ?camh=metres &lensf=focal/long side
      if (dq.get('lensf')) { var gf = ARQRGeom.solve(P.depth, { floor: floorC, wall: wallC }, W, H, { f: +dq.get('lensf') * Math.max(W, H) }); if (gf) geo = gf; }
      if (dq.get('camh')) scale = { k: +dq.get('camh') / geo.camH, from: 'test' };
      if (scale && Math.abs(scale.k - 1) > 0.02) { var g2 = ARQRGeom.solve(P.depth, { floor: floorC, wall: wallC }, W, H, { f: geo.f, camH: geo.camH * scale.k }); if (g2) geo = g2; }
      // 20 Dec: the floor straight from the metric depth AI. It gives every floor point in metres, so the floor's tilt AND
      // the camera's height come from one fit, with no guessing (the old fit from relative depth could get the tilt a few
      // degrees too flat, and then the far floor ran off to infinity and the rug shrank far too fast as it moved back).
      var mf = null; try { mf = metricFloor(P, floorC, W, H, geo); } catch (e) {}
      S.metricFloor = mf;
      if (mf) { geo.floor = { n: mf.n, d: mf.camH, Hm: mf.Hm }; geo.camH = mf.camH; geo.up = [-mf.n[0], -mf.n[1], -mf.n[2]]; scale = { k: 1, from: 'metric floor' }; S.scale = scale; }
      // where a rug may show: the floor, plus any rug already lying there (28 rug)
      var fl = red(floorC), oldRug = labelCanvas(P, [28], W, H), place = new Float32Array(W * H);
      var or = oldRug ? red(oldRug) : null;
      for (var i = 0; i < W * H; i++) place[i] = Math.max(fl[i], or ? or[i] : 0);
      // the room's light on the floor: local brightness / the floor's typical brightness (old rugs left out)
      var pd = photo.getContext('2d').getImageData(0, 0, W, H), L = new Float32Array(W * H), wt = new Float32Array(W * H);
      for (i = 0; i < W * H; i++) { var q = i * 4; L[i] = 0.2126 * pd.data[q] + 0.7152 * pd.data[q + 1] + 0.0722 * pd.data[q + 2]; wt[i] = fl[i] > 0.5 ? 1 : 0; }
      // 20 Dec: an old rug's dark patches (or bits the AI calls floor) are not shadows: leave a wide margin around
      // any old rug, then drop floor pixels much darker than their surroundings (a pattern, not light) and look again
      if (or) { var ones = new Float32Array(W * H).fill(1), near = blurNorm(or, ones, W, H, W / 50); for (i = 0; i < W * H; i++) if (near[i] > 0.03) wt[i] = 0; }
      var Lb = blurNorm(L, wt, W, H, W / 18), vals = [];
      for (i = 0; i < W * H; i++) if (wt[i] && Lb[i] > 0 && (L[i] < Lb[i] * 0.6 || L[i] > Lb[i] * 1.6)) wt[i] = 0;
      Lb = blurNorm(L, wt, W, H, W / 18);
      for (i = 0; i < W * H; i += 7) if (wt[i]) vals.push(Lb[i]);
      vals.sort(function (a, b) { return a - b; });
      var ref = vals.length ? vals[Math.floor(vals.length * 0.6)] : 128;
      var shade = new Float32Array(W * H);
      for (i = 0; i < W * H; i++) shade[i] = Math.max(0.72, Math.min(1.1, (Lb[i] || ref) / ref));
      if (P.Hm) { geo.floor.Hm = P.Hm; S.scale = { k: 1, from: 'known room' }; }
      var Hm = geo.floor.Hm, Hi = inv3(Hm);
      S.room = { W: W, H: H, photo: photo, pdata: pd, place: place, shade: shade, Hm: Hm, Hi: Hi, geo: geo };
      // metres per pixel along each row (the floor gets smaller towards the horizon)
      var mpp = new Float32Array(H);
      for (var y = 0; y < H; y++) { var a = toFloor(W / 2, y), b = toFloor(W / 2 + 1, y); mpp[y] = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 1; }
      S.room.mpp = mpp; S.room.P = P;
      var wb = Hi[2][0] * W / 2 + Hi[2][1] * (H - 1) + Hi[2][2], f0 = toFloor(W / 2, H - 1);   // which side is 'in front of the camera'
      S.room.sF = wb < 0 ? -1 : 1; if (f0) S.room.sI = (Hm[2][0] * f0[0] + Hm[2][1] * f0[1] + Hm[2][2]) < 0 ? -1 : 1;
      startSpot(); S.seen0 = seen(S.x, S.y); S.auto = [S.x, S.y, S.a].join();
      if (keep) { var kf = toFloor(keep.p[0], keep.p[1]); S.a = keep.a; if (kf && seen(kf[0], kf[1]) >= bar(0.6)) { S.x = kf[0]; S.y = kf[1]; } }   // the exact size came late: same spot
      view.width = W; view.height = H;
      backdrop(photo);
      busy(false); var hn = $('#hint');
      // 21 Dec: a photo with only a strip of floor: the rug is right but hardly shows. Say how to take a better photo.
      hn.textContent = file && seen(S.x, S.y) < 0.25 ? 'Only a little floor shows in this photo · for the best view, take it from further back' : 'Drag the rug to move it · turn it with ⟳';
      if (!keep) hn.hidden = false; S.active = false;
      draw();
      if (P.later) P.later.then(function (P2) {
        if (!P2 || mine !== turn) return;
        (function go() { if (gest || twirl) return setTimeout(go, 300); if (mine === turn) openPhoto(img, file, id, P2, { p: toImg(S.x, S.y), a: S.a }); })();
      });
    }).catch(function (e) { done = true; if (mine !== turn) return; console.error(e); busy(true, 'We could not find the floor in this photo. Try a photo with more of the floor in view.'); });
  }
  // 21 Dec: a tall photo on a wide screen: a soft copy of the same photo fills the sides
  function backdrop(photo) { var b = $('#back'), k = 80 / Math.max(photo.width, photo.height); b.width = Math.round(photo.width * k); b.height = Math.round(photo.height * k); b.getContext('2d').drawImage(photo, 0, 0, b.width, b.height); b.hidden = false; }
  function inv3(m) {
    var a = m[0][0], b = m[0][1], c = m[0][2], d = m[1][0], e = m[1][1], f = m[1][2], g = m[2][0], h = m[2][1], k = m[2][2];
    var A = e * k - f * h, B = -(d * k - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [[A / det, -(b * k - c * h) / det, (b * f - c * e) / det], [B / det, (a * k - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
  }
  // 22 Dec: a point at or above the horizon has no floor under it (the maths gives a spot BEHIND the camera); a rug
  // dragged there got a NaN angle and vanished for good. Such points, and anything over 25 m away, are refused.
  function toFloor(u, v) { var R = S.room, m = R.Hi, w = m[2][0] * u + m[2][1] * v + m[2][2]; if (Math.abs(w) < 1e-12 || (R.sF && w * R.sF <= 0)) return null;
    var f = [(m[0][0] * u + m[0][1] * v + m[0][2]) / w, (m[1][0] * u + m[1][1] * v + m[1][2]) / w]; return isFinite(f[0]) && isFinite(f[1]) && Math.hypot(f[0], f[1]) < 25 ? f : null; }
  function good(x, y, a) { return isFinite(x) && isFinite(y) && isFinite(a) && Math.hypot(x, y) < 25; }
  /* 21 Dec 2026: how the rug keeps its size as it moves.
     A real rug shrinks on screen exactly as fast as the floor does. One photo can't measure a room exactly, so the
     far floor is often shrunk too much, and a rug pushed back turned into a strip. The rug is now true size where it is
     first placed (calibrated against the sofa, table, people) and, as it moves back or forward, it only grows or shrinks
     GENTLY: on screen it changes by about the square root of what the full perspective would do. It always lies flat on
     the floor, in the floor's perspective, and the size tag always shows its real size. */
  var GENTLE = 0.55;                                       // 0 = full perspective, 1 = same size everywhere
  function grow(x, y) {
    if (!S.d0) return 1;
    var d = Math.max(0.3, Math.hypot(x, y));
    return Math.max(0.7, Math.min(2.2, Math.pow(d / S.d0, GENTLE)));
  }
  function dims(x, y) { var k = grow(x, y); return [S.rug.w * k, S.rug.l * (S.rug.fr || 1) * k]; }
  function toImg(x, y) { var m = S.room.Hm, w = m[2][0] * x + m[2][1] * y + m[2][2]; if (S.room.sI && w * S.room.sI <= 0) return [-1e6, -1e6]; return [(m[0][0] * x + m[0][1] * y + m[0][2]) / w, (m[1][0] * x + m[1][1] * y + m[1][2]) / w]; }
  // first spot, like a shopper would put it: on the rug already there (lined up with it), else under the
  // coffee table, else in the middle of the floor in view
  function labelPts(id) {
    var R = S.room, P = R.P, pts = [];
    for (var y = 0; y < P.h; y++) for (var x = 0; x < P.w; x++) if (P.ids[y * P.w + x] === id) pts.push([(x + 0.5) * R.W / P.w, (y + 0.5) * R.H / P.h]);
    return pts;
  }
  function startSpot() {
    var R = S.room, P = R.P, n = P.w * P.h, f = null;
    S.d0 = 0;
    if (P.Hm && openSpot()) { S.from = 'open floor'; S.d0 = Math.max(0.8, Math.hypot(S.x, S.y)); return; }
    var rugPx = labelPts(28);
    if (rugPx.length > n * 0.02) {
      var fl = rugPx.map(function (p) { return toFloor(p[0], p[1]); }).filter(Boolean), mx = 0, my = 0;
      fl.forEach(function (q) { mx += q[0]; my += q[1]; }); mx /= fl.length; my /= fl.length;
      var sxx = 0, syy = 0, sxy = 0; fl.forEach(function (q) { var dx = q[0] - mx, dy = q[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; });
      S.x = mx; S.y = my; S.a = 0.5 * Math.atan2(2 * sxy, sxx - syy) - Math.PI / 2;   // the long side along the old rug's long side
      S.from = 'old rug'; bestSpot(); S.d0 = Math.max(0.8, Math.hypot(S.x, S.y)); return;
    }
    var tab = labelPts(64); if (tab.length < n * 0.01) tab = labelPts(15).filter(function (p) { return p[1] > R.H * 0.45; });
    if (tab.length > n * 0.005) {
      var xs = tab.map(function (p) { return p[0]; }).sort(function (a, b) { return a - b; }), ys = tab.map(function (p) { return p[1]; }).sort(function (a, b) { return a - b; });
      var cx = xs[xs.length >> 1], by = ys[Math.floor(ys.length * 0.92)];            // the table's middle, where it stands on the floor
      f = toFloor(cx, by); S.from = 'coffee table';
    }
    if (!f) {
      var best = null, bs = -1;
      for (var v = Math.round(R.H * 0.45); v < R.H * 0.95; v += 8) for (var u = Math.round(R.W * 0.2); u < R.W * 0.8; u += 8) {
        var pv = R.place[v * R.W + u]; if (pv < 0.5) continue;
        var sc = pv * (1 - Math.abs(u / R.W - 0.5)) * (1 - Math.abs(v / R.H - 0.72));
        if (sc > bs) { bs = sc; best = [u, v]; }
      }
      f = toFloor(best ? best[0] : R.W / 2, best ? best[1] : R.H * 0.75) || [0, 0]; S.from = 'floor';
    }
    S.x = f[0]; S.y = f[1]; S.a = 0;
    // the long side across the photo, the way rugs are usually laid in front of a sofa
    var a = toImg(S.x - 0.5, S.y), b = toImg(S.x + 0.5, S.y), c = toImg(S.x, S.y - 0.5), d = toImg(S.x, S.y + 0.5);
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > Math.hypot(c[0] - d[0], c[1] - d[1])) S.a = Math.PI / 2;
    S.d0 = 0; inView(); bestSpot();
    S.d0 = Math.max(0.8, Math.hypot(S.x, S.y));             // true size here; gentle change away from here
  }
  // how much of the rug a shopper would actually see here: points inside the photo and on visible floor
  // 22 Dec: how much of the rug must still show after a move or turn: a fixed bar for the room (it used to be 'a bit
  // less than now', so many small moves crept it under a sofa until it was gone)
  function bar(top) { return Math.min(top, Math.max(0.12, (S.seen0 || 0.5) * 0.8)); }
  function seen(x, y) {
    var R = S.room, D = dims(x, y), ca = Math.cos(S.a), sa = Math.sin(S.a), n = 0, hit = 0;
    for (var gy = 0; gy < 9; gy++) for (var gx = 0; gx < 7; gx++) {
      var lx = ((gx + 0.5) / 7 - 0.5) * D[0], ly = ((gy + 0.5) / 9 - 0.5) * D[1], p = toImg(x + lx * ca - ly * sa, y + lx * sa + ly * ca); n++;
      if (p[0] < 0 || p[1] < 0 || p[0] >= R.W || p[1] >= R.H) continue;
      if (R.place[Math.floor(p[1]) * R.W + Math.floor(p[0])] > 0.5) hit++;
    }
    return hit / n;
  }
  // a rug mostly out of the photo or hidden is moved a little (back, forward, sideways) to where most of it shows
  // 21 Dec: the first spot. Try spots over ALL the visible floor, both ways round, and start where most of the rug shows,
  // keeping close to the shopper's natural spot (old rug, coffee table) when that spot already shows most of it.
  function bestSpot() {
    var R = S.room; if (!S.rug) return;
    var a0 = S.a, home = toImg(S.x, S.y), best = null, bs = -1;
    var here = seen(S.x, S.y); if (here >= 0.8) return;
    for (var t = 0; t < 2; t++) {
      S.a = a0 + t * Math.PI / 2;
      for (var v = 0.3; v <= 0.97; v += 0.03) for (var u = 0.05; u <= 0.95; u += 0.045) {
        var px = u * R.W, py = v * R.H;
        if (R.place[Math.floor(py) * R.W + Math.floor(px)] < 0.5) continue;          // the rug's middle on visible floor
        var f = toFloor(px, py); if (!f) continue;
        var sc = seen(f[0], f[1]) - 0.12 * Math.hypot((px - home[0]) / R.W, (py - home[1]) / R.H) - (t ? 0.02 : 0);
        if (sc > bs) { bs = sc; best = [f[0], f[1], S.a]; }
      }
    }
    S.a = a0;
    if (best && bs > here + 0.05) { S.x = best[0]; S.y = best[1]; S.a = best[2]; }
  }
  // our own built rooms have open floor in front: the rug starts there, near the viewer and wholly in view, square to the walls
  // 1 Jan 2027: a corner past the photo's edge costs a little, so a runner starts wholly in view, not with a corner cut off
  function cut() { var R = S.room; return corners().filter(function (p) { return p[0] < R.W * 0.02 || p[0] > R.W * 0.98 || p[1] < 0 || p[1] > R.H * 0.97; }).length; }
  function openSpot() {
    var R = S.room, best = null, bs = -1; if (!S.rug) return false;
    for (var t = 0; t < 2; t++) {
      S.a = t * Math.PI / 2;
      for (var v = 0.55; v <= 0.95; v += 0.02) for (var u = 0.2; u <= 0.8; u += 0.03) {
        var f = toFloor(u * R.W, v * R.H); if (!f) continue;
        var sc = seen(f[0], f[1]) - 0.35 * Math.abs(u - 0.5) + 0.6 * Math.min(v, 0.86);
        S.x = f[0]; S.y = f[1]; sc -= 0.06 * cut();
        if (sc > bs) { bs = sc; best = [f[0], f[1], S.a]; }
      }
    }
    if (!best) return false;
    S.x = best[0]; S.y = best[1]; S.a = best[2]; return true;
  }
  function inView() {
    var R = S.room; if (!S.rug) return;
    var c0 = toImg(S.x, S.y), best = [S.x, S.y], bs = seen(S.x, S.y);
    if (bs > 0.8) return;                                    // 21 Dec: most of it must show at the start, not a strip
    for (var dy = -0.35; dy <= 0.2501; dy += 0.025) for (var dx = -0.3; dx <= 0.3001; dx += 0.05) {
      var f = toFloor(c0[0] + dx * R.W, c0[1] + dy * R.H); if (!f) continue;
      var sc = seen(f[0], f[1]) - 0.15 * Math.hypot(dx, dy);
      if (sc > bs + 0.02) { bs = sc; best = f; }
    }
    S.x = best[0]; S.y = best[1];
  }

  /* ------------------------------------------------------------------ rug textures (with smaller copies for far away) */
  function loadRug(r) {
    if (r.levels) return Promise.resolve(r);
    return loadImg(r.src).then(function (img) {
      var lv = [], w = img.naturalWidth, h = img.naturalHeight, c = canvasOf(w, h), g = c.getContext('2d');
      g.drawImage(img, 0, 0); lv.push({ w: w, h: h, d: g.getImageData(0, 0, w, h).data });
      while (w > 8 && h > 8) {
        var c2 = canvasOf(Math.max(1, w >> 1), Math.max(1, h >> 1)), g2 = c2.getContext('2d'); g2.imageSmoothingQuality = 'high';
        g2.drawImage(c, 0, 0, c2.width, c2.height); c = c2; w = c2.width; h = c2.height; lv.push({ w: w, h: h, d: g2.getImageData(0, 0, w, h).data });
      }
      r.levels = lv; return r;
    });
  }

  /* ------------------------------------------------------------------ draw */
  var out = null, out2 = null;
  function draw() {
    var R = S.room; if (!R || !S.rug) return;
    if (!good(S.x, S.y, S.a)) { S.a = 0; startSpot(); }                // 22 Dec: a safety net: a broken spot is never kept
    if (!out || out.width !== R.W || out.height !== R.H) out = new ImageData(new Uint8ClampedArray(R.pdata.data), R.W, R.H);
    var od = out.data, pdd = R.pdata.data; od.set(pdd);
    if (!S.before) paintRug(od);
    if (S.cmp && !S.before) {
      // 21 Dec: left of the line = the room before, or the other rug at the same spot; right = this rug
      if (!out2 || out2.width !== R.W || out2.height !== R.H) out2 = new ImageData(new Uint8ClampedArray(pdd.length), R.W, R.H);
      var o2 = out2.data; o2.set(pdd);
      if (S.other && S.other.levels) { var keep = S.rug; S.rug = S.other; paintRug(o2); S.rug = keep; }
      var sx = Math.round(S.split * R.W);
      for (var yy = 0; yy < R.H; yy++) { var r0 = yy * R.W * 4; od.set(o2.subarray(r0, r0 + sx * 4), r0); }
    }
    vg.putImageData(out, 0, 0);
    if (S.active && !S.before) outline();
    var sz = $('#size'); sz.hidden = false; sz.textContent = S.rug.name + ' · ' + Math.round(S.rug.l * 100) + ' × ' + Math.round(S.rug.w * 100) + ' cm';
    if (/[?&]debug=1/.test(location.search) && S.room) { var g = S.room.geo; sz.textContent += ' · cam ' + g.camH.toFixed(2) + ' m · lens ' + (g.f / Math.max(S.room.W, S.room.H)).toFixed(2) + ' · ' + (S.scale ? S.scale.from : 'guess') + (S.metricFloor ? ' · tilt ' + S.metricFloor.tiltDeg.toFixed(1) + '° · fit ' + Math.round(S.metricFloor.inliers * 100) + '%' : ''); }
    overlay(); cmpUi();
  }
  function cmpUi() {
    var on = S.cmp && S.room && !S.before;
    ['#split', '#cmpL', '#cmpR'].forEach(function (k) { $(k).hidden = !on; });
    $('#cmp').classList.toggle('on', S.cmp);
    if (!on) return;
    var top = toStage([S.split * S.room.W, 0]), sp = $('#split'); sp.style.left = top[0] + 'px';
    var cr = view.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect();
    sp.style.top = (cr.top - sr.top) + 'px'; sp.style.bottom = (sr.bottom - cr.bottom) + 'px';
    var L = $('#cmpL'), Rr = $('#cmpR');
    L.style.left = Math.max(cr.left - sr.left + 8, top[0] - L.offsetWidth - 10) + 'px';
    Rr.style.left = Math.min(cr.right - sr.left - Rr.offsetWidth - 8, top[0] + 10) + 'px';
    Rr.textContent = S.rug.name;
  }
  function corners() {
    var D = dims(S.x, S.y), ca = Math.cos(S.a), sa = Math.sin(S.a), hw = D[0] / 2, hl = D[1] / 2;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { var lx = c[0] * hw, ly = c[1] * hl; return toImg(S.x + lx * ca - ly * sa, S.y + lx * sa + ly * ca); });
  }
  // while it moves: a thin dashed outline, so the shopper sees the whole rug even where furniture hides it
  function outline() {
    var c = corners(), lw = Math.max(2, S.room.W / 500);
    vg.save(); vg.lineWidth = lw; vg.setLineDash([lw * 4, lw * 3]); vg.strokeStyle = 'rgba(255,255,255,.9)'; vg.shadowColor = 'rgba(0,0,0,.5)'; vg.shadowBlur = lw * 2;
    vg.beginPath(); c.forEach(function (p, i) { if (i) vg.lineTo(p[0], p[1]); else vg.moveTo(p[0], p[1]); }); vg.closePath(); vg.stroke(); vg.restore();
  }
  // image pixels -> position inside the stage (the photo is fitted to the window)
  function toStage(p) {
    var cr = view.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect();
    return [cr.left - sr.left + p[0] * cr.width / view.width, cr.top - sr.top + p[1] * cr.height / view.height];
  }
  // the middle of the part of the rug that shows (for the size tag)
  function visibleCentre() {
    var R = S.room, D = dims(S.x, S.y), ca = Math.cos(S.a), sa = Math.sin(S.a), sx = 0, sy = 0, n = 0;
    for (var gy = 0; gy < 9; gy++) for (var gx = 0; gx < 7; gx++) {
      var lx = ((gx + 0.5) / 7 - 0.5) * D[0], ly = ((gy + 0.5) / 9 - 0.5) * D[1], p = toImg(S.x + lx * ca - ly * sa, S.y + lx * sa + ly * ca);
      if (p[0] < 0 || p[1] < 0 || p[0] >= R.W || p[1] >= R.H || R.place[Math.floor(p[1]) * R.W + Math.floor(p[0])] <= 0.5) continue;
      sx += p[0]; sy += p[1]; n++;
    }
    return n ? [sx / n, sy / n] : null;
  }
  // the turn handle sits on the rug corner nearest the shopper's bottom-right that is in view
  function overlay() {
    var h = $('#handle'), t = $('#tag'); if (!S.room || S.before) { h.hidden = true; t.hidden = true; return; }
    var best = null, bs = -Infinity;
    corners().forEach(function (p) { if (p[0] < 0 || p[1] < 0 || p[0] > S.room.W || p[1] > S.room.H) return; var sc = p[0] + p[1]; if (sc > bs) { bs = sc; best = p; } });
    h.hidden = !best; if (best) { var q = toStage(best), st = $('#stage'), hr = h.offsetWidth / 2 + 4;   // the whole button stays on the photo, never half off its edge
      q = [Math.max(hr, Math.min(st.clientWidth - hr, q[0])), Math.max(hr, Math.min(st.clientHeight - hr, q[1]))]; h.style.left = q[0] + 'px'; h.style.top = q[1] + 'px'; }
    var vis = visibleCentre(), c = toStage(vis || toImg(S.x, S.y)); t.style.left = c[0] + 'px'; t.style.top = c[1] + 'px';
    t.textContent = Math.round(S.rug.l * 100) + ' × ' + Math.round(S.rug.w * 100) + ' cm'; t.hidden = !S.active;
  }
  function paintRug(od) {
    var R = S.room, rug = S.rug, D = dims(S.x, S.y), W = R.W, H = R.H, hw = D[0] / 2, hl = D[1] / 2, ca = Math.cos(S.a), sa = Math.sin(S.a);
    var SH = 0.025;                                  // contact shadow reach (m)
    // corners -> pixel box
    var xs = [], ys = [];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
      var lx = c[0] * (hw + SH), ly = c[1] * (hl + SH), p = toImg(S.x + lx * ca - ly * sa, S.y + lx * sa + ly * ca); xs.push(p[0]); ys.push(p[1]);
    });
    var u0 = Math.max(0, Math.floor(Math.min.apply(null, xs)) - 1), u1 = Math.min(W - 1, Math.ceil(Math.max.apply(null, xs)) + 1);
    var v0 = Math.max(0, Math.floor(Math.min.apply(null, ys)) - 1), v1 = Math.min(H - 1, Math.ceil(Math.max.apply(null, ys)) + 1);
    var m = R.Hi, L0 = rug.levels[0], tpm = L0.w / D[0];                 // texels per metre (top level)
    for (var v = v0; v <= v1; v++) {
      var mp = R.mpp[v], lev = Math.max(0, Math.min(rug.levels.length - 1, Math.floor(Math.log2(Math.max(1, mp * tpm))))), T = rug.levels[lev];
      var sx = T.w / D[0], sy = T.h / D[1];
      for (var u = u0; u <= u1; u++) {
        var i = v * W + u, pl = R.place[i]; if (pl < 0.02) continue;
        var uu = u + 0.5, vv = v + 0.5, w = m[2][0] * uu + m[2][1] * vv + m[2][2]; if (Math.abs(w) < 1e-12) continue;
        var fx = (m[0][0] * uu + m[0][1] * vv + m[0][2]) / w - S.x, fy = (m[1][0] * uu + m[1][1] * vv + m[1][2]) / w - S.y;
        var lx = fx * ca + fy * sa, ly = -fx * sa + fy * ca;
        var ex = hw - Math.abs(lx), ey = hl - Math.abs(ly), edge = Math.min(ex, ey);   // + inside, - outside (m)
        var q = i * 4;
        if (edge < 0) {                                                       // just outside: a soft contact shadow
          var dd = Math.max(-ex, 0), de = Math.max(-ey, 0), dist = Math.hypot(dd, de);
          if (dist < SH && !rug.cut) { var k = 1 - 0.22 * (1 - dist / SH) * (1 - dist / SH) * pl; od[q] *= k; od[q + 1] *= k; od[q + 2] *= k; }
          if (edge < -mp) continue;
        }
        var cov = Math.max(0, Math.min(1, edge / mp + 0.5)) * pl;           // smooth edge, one pixel wide
        if (cov <= 0) continue;
        // bilinear sample of the rug picture
        var tx = (lx + hw) * sx - 0.5, ty = (ly + hl) * sy - 0.5;
        var x0 = Math.max(0, Math.min(T.w - 1, Math.floor(tx))), y0 = Math.max(0, Math.min(T.h - 1, Math.floor(ty))), x1 = Math.min(T.w - 1, x0 + 1), y1 = Math.min(T.h - 1, y0 + 1);
        var ax = Math.max(0, Math.min(1, tx - x0)), ay = Math.max(0, Math.min(1, ty - y0)), d = T.d;
        var a00 = (y0 * T.w + x0) * 4, a10 = (y0 * T.w + x1) * 4, a01 = (y1 * T.w + x0) * 4, a11 = (y1 * T.w + x1) * 4;
        var s = R.shade[i] * (edge < 0.008 ? 0.86 + 0.14 * Math.max(0, edge) / 0.008 : 1);  // a thin darker band = the rug's thickness
        var w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay, al = 1;
        if (rug.cut) {                                                        // see-through between the fringe threads
          w00 *= d[a00 + 3] / 255; w10 *= d[a10 + 3] / 255; w01 *= d[a01 + 3] / 255; w11 *= d[a11 + 3] / 255; al = w00 + w10 + w01 + w11;
          if (al < 0.01) continue;
          w00 /= al; w10 /= al; w01 /= al; w11 /= al; cov *= al;
        }
        for (var c = 0; c < 3; c++) {
          var col = d[a00 + c] * w00 + d[a10 + c] * w10 + d[a01 + c] * w01 + d[a11 + c] * w11;
          od[q + c] = od[q + c] * (1 - cov) + col * s * cov;
        }
      }
    }
  }

  /* ------------------------------------------------------------------ moving and turning the rug, on the photo itself
     one finger / the mouse: move · two fingers: twist to turn · the round handle: turn · mouse wheel: turn */
  var pts = {}, gest = null, idle = null;
  function pix(e) { var r = view.getBoundingClientRect(); return [(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]; }
  function floorAt(e) { var p = pix(e); return toFloor(p[0], p[1]); }
  function busyOn() { S.active = true; $('#hint').hidden = true; clearTimeout(idle); }
  function busyOff() { clearTimeout(idle); idle = setTimeout(function () { S.active = false; draw(); }, 1200); }
  function turnTo(a) { var b = Math.min(bar(0.5), seen(S.x, S.y)); if (good(S.x, S.y, a) && seen2(a) >= b) S.a = a; }
  function seen2(a) { var k = S.a; S.a = a; var v = seen(S.x, S.y); S.a = k; return v; }
  function angleOf(f) { return Math.atan2(f[1] - S.y, f[0] - S.x); }
  function startGesture() {
    var ids = Object.keys(pts);
    if (ids.length >= 2) {
      var a = pts[ids[0]], b = pts[ids[1]];
      gest = { kind: 'twist', ang: Math.atan2(b[1] - a[1], b[0] - a[0]), a: S.a, seen: seen(S.x, S.y) };
    } else if (ids.length === 1) gest = { kind: 'move', p: pts[ids[0]], x: S.x, y: S.y };
    else gest = null;
  }
  view.addEventListener('pointerdown', function (e) {
    if (!S.room) return; var f = floorAt(e); if (!f) return;
    pts[e.pointerId] = f; try { view.setPointerCapture(e.pointerId); } catch (x) {} view.classList.add('drag'); busyOn(); startGesture(); schedule();
  });
  view.addEventListener('pointermove', function (e) {
    if (!(e.pointerId in pts) || !gest) return; var f = floorAt(e); if (!f) return; pts[e.pointerId] = f;
    if (gest.kind === 'move') {
      // 20 Dec: the rug only goes where a shopper can still see most of it: not behind a sofa, not past the walls
      var nx = gest.x + f[0] - gest.p[0], ny = gest.y + f[1] - gest.p[1];
      // 21 Dec: in a room with little floor in view the rug may start mostly hidden; a move is then allowed whenever
      // it doesn't hide MORE of it (it used to be stuck, as every spot was under the 35% bar)
      var b = Math.min(bar(0.6), seen(S.x, S.y));               // already below it (a bigger size picked): may not get worse
      if (good(nx, ny, S.a) && seen(nx, ny) >= b) { S.x = nx; S.y = ny; }
      else {                                                  // slide along the edge instead of stopping dead
        if (good(nx, S.y, S.a) && seen(nx, S.y) >= b) S.x = nx; else if (good(S.x, ny, S.a) && seen(S.x, ny) >= b) S.y = ny;
      }
    }
    else { var ids = Object.keys(pts), a = pts[ids[0]], b = pts[ids[1]]; turnTo(gest.a + Math.atan2(b[1] - a[1], b[0] - a[0]) - gest.ang); }
    schedule();
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { view.addEventListener(ev, function (e) { delete pts[e.pointerId]; startGesture(); if (!gest) { view.classList.remove('drag'); if (seen(S.x, S.y) < bar(0.5)) { inView(); schedule(); } busyOff(); } }); });
  // the round handle
  var hd = $('#handle'), twirl = null;   // 22 Dec: was 'turn', the same name as the photo counter above: hovering the handle broke the rug
  hd.addEventListener('pointerdown', function (e) {
    var f = floorAt(e); if (!f) return; e.preventDefault(); e.stopPropagation();
    twirl = { ang: angleOf(f), a: S.a }; try { hd.setPointerCapture(e.pointerId); } catch (x) {} busyOn(); schedule();
  });
  hd.addEventListener('pointermove', function (e) { if (!twirl) return; var f = floorAt(e); if (!f) return; turnTo(twirl.a + angleOf(f) - twirl.ang); schedule(); });
  ['pointerup', 'pointercancel'].forEach(function (ev) { hd.addEventListener(ev, function () { twirl = null; busyOff(); }); });
  // the mouse wheel turns it on a computer
  $('#stage').addEventListener('wheel', function (e) { if (!S.room) return; e.preventDefault(); busyOn(); turnTo(S.a + (e.deltaY > 0 ? 1 : -1) * Math.min(0.12, Math.abs(e.deltaY) * 0.002)); schedule(); busyOff(); }, { passive: false });
  var queued = false; function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; draw(); }); }
  window.addEventListener('resize', function () { overlay(); });
  $('#rot90').addEventListener('click', function () { S.a = (S.a + Math.PI / 2) % (2 * Math.PI); if (seen(S.x, S.y) < bar(0.5)) inView(); busyOn(); draw(); busyOff(); });
  var bf = $('#before');
  bf.addEventListener('pointerdown', function () { S.before = true; draw(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { bf.addEventListener(ev, function () { if (S.before) { S.before = false; draw(); } }); });

  /* ------------------------------------------------------------------ choosers */
  $('#rugs').innerHTML = RUGS.map(function (r, i) { return '<button type="button" data-i="' + i + '"' + (i ? '' : ' class="on"') + '><img src="' + r.src.replace(/\.\w+$/, '_t.jpg') + '" fetchpriority="low" alt="' + r.name + '"><span>' + r.name + '<br>' + Math.round(r.l * 100) + ' × ' + Math.round(r.w * 100) + ' cm</span></button>'; }).join('');
  $('#rugs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    [].forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
    setRug(RUGS[+b.dataset.i]);
  });
  function markRoom(id) { [].forEach.call($('#rooms').children, function (x) { x.classList.toggle('on', x.dataset.r === id); }); }   // none: the shopper's own photo
  $('#rooms').innerHTML = ROOMS.map(function (r, i) { return '<button type="button" data-r="' + r + '"' + (i ? '' : ' class="on"') + '><img src="rooms/' + r + '_t.jpg" fetchpriority="low" alt="Sample room"></button>'; }).join('');
  $('#rooms').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    openRoom(b.dataset.r);
  });
  $('#file').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return; e.target.value = '';
    var url = URL.createObjectURL(f); loadImg(url).then(function (img) { asked = null; markRoom(null); return openPhoto(img, f); });
  });
  // 1 Jan 2027: a runner picked after a big rug stayed at the big rug's middle, far back, and looked small. Until the
  // shopper moves or turns a rug, each rug and size starts at its own best spot; once moved, the spot is theirs.
  function restart() {
    if (!S.room || !S.room.P.Hm || S.auto !== [S.x, S.y, S.a].join()) return;
    startSpot(); S.seen0 = seen(S.x, S.y); S.auto = [S.x, S.y, S.a].join();
  }
  function setRug(r) { return loadRug(r).then(function () { S.rug = r; sizes(r); restart(); if (S.cmp) others(); if (S.room && seen(S.x, S.y) < 0.12) inView(); draw(); }); }   // keeps its spot: moves only if the new rug would be almost fully hidden
  var asked = null;
  function openRoom(id) {
    if (ROOMS.indexOf(id) >= 0) { early[id] = saved(id); early[id].catch(function () {}); }   // alongside the photo, used by parse()
    asked = id; markRoom(id); busy(true, 'Opening the room…');
    return loadImg('rooms/' + id + '.jpg').then(function (img) { if (asked === id) return openPhoto(img, null, ROOMS.indexOf(id) >= 0 ? id : null); });
  }
  /* ------------------------------------------------------------------ 21 Dec: the toolbar (size, compare, save, share, live AR) */
  function cm(r) { return Math.round(r.l * 100) + ' × ' + Math.round(r.w * 100) + ' cm'; }
  function sizes(r) {
    var sel = $('#sz');
    sel.innerHTML = r.sizes.map(function (z, i) { var on = Math.round(r.w * 100) === z[0] && Math.round(r.l * 100) === z[1]; return '<option value="' + i + '"' + (on ? ' selected' : '') + '>' + z[1] + ' × ' + z[0] + ' cm</option>'; }).join('');
    sel.disabled = r.sizes.length < 2;
    var ar = $('#ar'); ar.hidden = !r.ar; if (r.ar) ar.href = r.ar;
  }
  $('#sz').addEventListener('change', function () { var z = S.rug.sizes[+this.value]; S.rug.w = z[0] / 100; S.rug.l = z[1] / 100; restart(); busyOn(); draw(); busyOff(); });
  function others() {
    var sel = $('#cmpWith'), cur = sel.value;
    sel.innerHTML = '<option value="">Before</option>' + RUGS.filter(function (r) { return r !== S.rug; }).map(function (r) { return '<option value="' + r.id + '">' + r.name + '</option>'; }).join('');
    if ([].some.call(sel.options, function (o) { return o.value === cur; })) sel.value = cur;
    S.other = RUGS.filter(function (r) { return r.id === sel.value; })[0] || null;
  }
  $('#cmpWith').addEventListener('change', function () {
    var r = RUGS.filter(function (x) { return x.id === this.value; }, this)[0] || null;
    (r ? loadRug(r) : Promise.resolve()).then(function () { S.other = r; draw(); });
  });
  $('#cmp').addEventListener('click', function () { S.cmp = !S.cmp; if (S.cmp) { S.split = 0.5; others(); } draw(); });
  var sp = $('#split'), sdrag = false;
  sp.addEventListener('pointerdown', function (e) { sdrag = true; e.preventDefault(); e.stopPropagation(); try { sp.setPointerCapture(e.pointerId); } catch (x) {} });
  sp.addEventListener('pointermove', function (e) { if (!sdrag) return; var r = view.getBoundingClientRect(); S.split = Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width)); schedule(); });
  ['pointerup', 'pointercancel'].forEach(function (ev) { sp.addEventListener(ev, function () { sdrag = false; }); });
  function toast(t) { var el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2600); }
  // the picture to keep or send: the room with the rug, its name and real size written under it
  function picture() {
    return new Promise(function (ok) {
      var was = S.active; S.active = false; draw();
      var W = view.width, H = view.height, bar = Math.round(Math.max(40, W / 22)), c = canvasOf(W, H + bar), g = c.getContext('2d');
      g.drawImage(view, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, H, W, bar);
      g.fillStyle = '#1f1d1a'; g.font = '600 ' + Math.round(bar * 0.42) + 'px -apple-system, Segoe UI, sans-serif'; g.textBaseline = 'middle';
      g.fillText(S.rug.name + '  ·  ' + cm(S.rug) + (S.cmp ? '  (right)' + (S.other ? '  ·  left: ' + S.other.name + ' ' + cm(S.other) : '  ·  left: before') : ''), bar * 0.4, H + bar / 2);
      g.fillStyle = '#6f6a62'; g.textAlign = 'right'; g.fillText('arqr360.com', W - bar * 0.4, H + bar / 2);
      S.active = was; draw();
      c.toBlob(function (b) { ok(b); }, 'image/jpeg', 0.9);
    });
  }
  function fname() { return 'my-room-' + S.rug.id + '-' + Math.round(S.rug.l * 100) + 'x' + Math.round(S.rug.w * 100) + '.jpg'; }
  function download(b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fname(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  $('#save').addEventListener('click', function () { if (!S.room) return; picture().then(function (b) { download(b); toast('Saved to your downloads'); }); });
  $('#share').addEventListener('click', function () {
    if (!S.room) return;
    picture().then(function (b) {
      var f = new File([b], fname(), { type: 'image/jpeg' }), text = S.rug.name + ', ' + cm(S.rug) + ', in my room';
      if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: S.rug.name, text: text }).catch(function () {});
      download(b); toast('Picture saved: attach it to a message or email');
    });
  });
  window.__rugApi = { corners: function () { return corners(); }, toStage: function (p) { return toStage(p); }, openRoom: openRoom, setRug: function (i) { return setRug(RUGS[i]); }, draw: draw, toImg: function (x, y) { return toImg(x, y); }, seen: function () { return seen(S.x, S.y); } };

  var woke = 0; $('label[for=file]').addEventListener('pointerdown', function () { if (Date.now() - woke < 20000) return; woke = Date.now(); fetch(PARSER + '/warm').catch(function () {}); fetch(SCALER + '/warm').catch(function () {}); });   // 22 Dec
  fetch(PARSER + '/warm').catch(function () {});       // both AI servers wake up while the shopper looks at the sample room
  fetch(SCALER + '/warm').catch(function () {});
  var q = new URLSearchParams(location.search);
  // a shop's "see it in my room" button can open the right rug and size: ?rug=tabriz-alvin-blue&size=290x200
  var first = RUGS.filter(function (r) { return r.id === q.get('rug'); })[0] || RUGS[0];
  var zq = (q.get('size') || '').match(/(\d+)\s*x\s*(\d+)/i);
  if (zq) { var a1 = Math.min(+zq[1], +zq[2]), b1 = Math.max(+zq[1], +zq[2]); first.sizes.forEach(function (z) { if (z[0] === a1 && z[1] === b1) { first.w = a1 / 100; first.l = b1 / 100; } }); }
  [].forEach.call($('#rugs').children, function (x) { x.classList.toggle('on', RUGS[+x.dataset.i] === first); });
  loadRug(first).catch(function () {}); var r0 = q.get('room') || ROOMS[0]; loadImg('rooms/' + r0 + '.jpg').catch(function () {});   // both pictures at the same time
  if (RUGS.length > 6) $('#rugs').classList.add('many');
  var fb = $('#rugs .on'); if (fb) { fb.parentNode.scrollTop = fb.offsetTop - fb.parentNode.offsetTop - 8; fb.parentNode.scrollLeft = fb.offsetLeft - fb.parentNode.offsetLeft - 8; }
  setRug(first).then(function () { openRoom(r0); });
})();
