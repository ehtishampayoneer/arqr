/* Room geometry from a single photo.
   A depth AI gives relative inverse depth D = s/z + t (scale s and offset t unknown).
   On any flat surface 1/z is a linear function of the pixel, so D is too:
       D = a*(u-cx) + b*(v-cy) + c      and the surface normal is n ~ (a*f, b*f, c - t).
   Walls stand at right angles to the floor, which pins down the focal length f and the
   offset t. From the normals, the camera height (about 1.45 m for a phone held at chest
   height) gives every surface a metres -> pixels homography, so tiles land in true
   perspective with no dragging. */
(function () {
  'use strict';
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function scl(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }

  // least squares D = a x + b y + c over the given samples (indices into xs, ys, ds)
  function fit(xs, ys, ds, idx) {
    var Sxx = 0, Sxy = 0, Sx = 0, Syy = 0, Sy = 0, n = idx.length, Sxd = 0, Syd = 0, Sd = 0;
    for (var k = 0; k < n; k++) {
      var i = idx[k], x = xs[i], y = ys[i], d = ds[i];
      Sxx += x * x; Sxy += x * y; Sx += x; Syy += y * y; Sy += y; Sxd += x * d; Syd += y * d; Sd += d;
    }
    var M = [[Sxx, Sxy, Sx], [Sxy, Syy, Sy], [Sx, Sy, n]], r = [Sxd, Syd, Sd];
    var det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    if (Math.abs(det) < 1e-12) return null;
    function d3(c0, c1, c2) { return c0[0] * (c1[1] * c2[2] - c1[2] * c2[1]) - c1[0] * (c0[1] * c2[2] - c0[2] * c2[1]) + c2[0] * (c0[1] * c1[2] - c0[2] * c1[1]); }
    var C0 = [M[0][0], M[1][0], M[2][0]], C1 = [M[0][1], M[1][1], M[2][1]], C2 = [M[0][2], M[1][2], M[2][2]];
    return [d3(r, C1, C2) / det, d3(C0, r, C2) / det, d3(C0, C1, r) / det];
  }
  // robust plane: RANSAC on a sample, then refit on the inliers
  function ransac(xs, ys, ds, idx, tol, iters, rnd) {
    if (idx.length < 30) return null;
    var best = null, bestN = 0;
    for (var it = 0; it < iters; it++) {
      var s = [idx[(rnd() * idx.length) | 0], idx[(rnd() * idx.length) | 0], idx[(rnd() * idx.length) | 0]];
      var p = fit(xs, ys, ds, s); if (!p) continue;
      var n = 0;
      for (var k = 0; k < idx.length; k += 3) { var i = idx[k]; if (Math.abs(p[0] * xs[i] + p[1] * ys[i] + p[2] - ds[i]) < tol) n++; }
      if (n > bestN) { bestN = n; best = p; }
    }
    if (!best) return null;
    for (var pass = 0; pass < 2; pass++) {
      var inl = [];
      for (var k2 = 0; k2 < idx.length; k2++) { var j = idx[k2]; if (Math.abs(best[0] * xs[j] + best[1] * ys[j] + best[2] - ds[j]) < tol) inl.push(j); }
      var q = fit(xs, ys, ds, inl); if (q) best = q;
    }
    var inliers = [];
    for (var k3 = 0; k3 < idx.length; k3++) { var j3 = idx[k3]; if (Math.abs(best[0] * xs[j3] + best[1] * ys[j3] + best[2] - ds[j3]) < tol) inliers.push(j3); }
    return { p: best, inliers: inliers };
  }

  // smallest eigenvector of a symmetric 3x3 (power iteration on trace*I - M)
  function smallestEig(M) {
    var tr = M[0][0] + M[1][1] + M[2][2], v = [0.3, 0.9, 0.2];
    for (var it = 0; it < 500; it++) {
      v = norm([tr * v[0] - (M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2]), tr * v[1] - (M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2]), tr * v[2] - (M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2])]);
    }
    return v;
  }
  /* "up" from the photo's straight vertical edges (door frames, wall corners, cabinet
     sides, curtains): each edge pixel's line, seen from the camera, spans a plane that
     contains the vertical direction. Depth gives the first guess; the edges make it exact. */
  function upFromEdges(photo, floorMask, W, H, f, U0) {
    var w = Math.min(900, W), h = Math.round(H * w / W), k = W / w, cx = W / 2, cy = H / 2;
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
    g.drawImage(photo, 0, 0, w, h); var px = g.getImageData(0, 0, w, h).data;
    var gray = new Float32Array(w * h); for (var i = 0; i < w * h; i++) gray[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
    var fm = floorMask ? maskAt(floorMask, w, h, 0) : null;
    if (fm) { for (var e = 0; e < 4; e++) { var o = new Uint8Array(fm); for (var y0 = 1; y0 < h - 1; y0++) for (var x0 = 1; x0 < w - 1; x0++) { var j0 = y0 * w + x0; if (fm[j0 - 1] || fm[j0 + 1] || fm[j0 - w] || fm[j0 + w]) o[j0] = 1; } fm = o; } }
    var N = [], Wt = [];
    for (var y = 2; y < h - 2; y++) for (var x = 2; x < w - 2; x++) {
      var j = y * w + x; if (fm && fm[j]) continue;
      var gx = (gray[j - w + 1] + 2 * gray[j + 1] + gray[j + w + 1]) - (gray[j - w - 1] + 2 * gray[j - 1] + gray[j + w - 1]);
      var gy = (gray[j + w - 1] + 2 * gray[j + w] + gray[j + w + 1]) - (gray[j - w - 1] + 2 * gray[j - w] + gray[j - w + 1]);
      var m = Math.hypot(gx, gy); if (m < 60 || Math.abs(gx) < 2.5 * Math.abs(gy)) continue;   // near-vertical edges only
      var X = (x + 0.5) * k, Y = (y + 0.5) * k, lz = -(gx * X + gy * Y);
      N.push(norm([f * gx, f * gy, cx * gx + cy * gy + lz])); Wt.push(Math.min(m, 400));
    }
    if (N.length < 1500) return null;
    var U = U0, gates = [0.14, 0.09, 0.06, 0.045, 0.035, 0.03], used = 0;
    for (var gi = 0; gi < gates.length; gi++) {
      var M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], sg = gates[gi]; used = 0;
      for (var n = 0; n < N.length; n++) {
        var r = dot(N[n], U); if (Math.abs(r) > sg) continue;
        var wgt = Wt[n] / (1 + (r / (sg * 0.5)) * (r / (sg * 0.5))); used++;
        for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) M[a][b] += wgt * N[n][a] * N[n][b];
      }
      if (used < 800) return null;
      var V = smallestEig(M); if (dot(V, U) < 0) V = scl(V, -1); U = V;
    }
    if (Math.acos(Math.min(1, dot(U, U0))) > 0.21) return null;     // more than 12 degrees off: not trusted
    return { up: U, support: used };
  }

  /* The lens, when the photo does not say: vertical lines and the lines running along
     the walls meet at vanishing points; directions at right angles fix the focal length.
     Works in a pseudo camera of focal S, so no focal is assumed. */
  function edgeField(photo, W, H) {
    var w = Math.min(900, W), h = Math.round(H * w / W), k = W / w;
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
    g.drawImage(photo, 0, 0, w, h); var px = g.getImageData(0, 0, w, h).data;
    var gray = new Float32Array(w * h); for (var i = 0; i < w * h; i++) gray[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
    var E = [];
    for (var y = 2; y < h - 2; y++) for (var x = 2; x < w - 2; x++) {
      var j = y * w + x;
      var gx = (gray[j - w + 1] + 2 * gray[j + 1] + gray[j + w + 1]) - (gray[j - w - 1] + 2 * gray[j - 1] + gray[j + w - 1]);
      var gy = (gray[j + w - 1] + 2 * gray[j + w] + gray[j + w + 1]) - (gray[j - w - 1] + 2 * gray[j - w] + gray[j - w + 1]);
      var m = Math.hypot(gx, gy); if (m < 60) continue;
      E.push({ X: (x + 0.5) * k, Y: (y + 0.5) * k, gx: gx, gy: gy, m: Math.min(m, 400) });
    }
    return E;
  }
  function vpRefine(E, sel, Fp, W, H, U0) {
    var cx = W / 2, cy = H / 2, N = [], Wt = [];
    for (var i = 0; i < E.length; i++) { var e = E[i]; if (!sel(e)) continue; var lz = -(e.gx * e.X + e.gy * e.Y); N.push(norm([Fp * e.gx, Fp * e.gy, cx * e.gx + cy * e.gy + lz])); Wt.push(e.m); }
    var U = U0, gates = [0.12, 0.08, 0.05, 0.035, 0.03], used = 0;
    for (var gi = 0; gi < gates.length; gi++) {
      var M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], sg = gates[gi]; used = 0;
      for (var n = 0; n < N.length; n++) {
        var r = dot(N[n], U); if (Math.abs(r) > sg) continue;
        var wgt = Wt[n] / (1 + (r / (sg * 0.5)) * (r / (sg * 0.5))); used++;
        for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) M[a][b] += wgt * N[n][a] * N[n][b];
      }
      if (used < 600) return null;
      var V = smallestEig(M); if (dot(V, U) < 0) V = scl(V, -1); U = V;
    }
    return { U: U, used: used };
  }
  // f from a first solve (made with a guessed focal f0): returns a better focal or null
  function focalFromLines(photo, floorMask, W, H, sol) {
    var S = Math.max(W, H), f0 = sol.f, E = edgeField(photo, W, H);
    function toPseudo(d) { return norm([f0 * d[0] / S, f0 * d[1] / S, d[2]]); }
    var up = scl(sol.floor.n, -1), dirs = [{ U: toPseudo(up), vert: true }];
    if (sol.walls.length) {
      var h1 = norm(cross(up, sol.walls[0].n)), h2 = norm(cross(up, h1));
      dirs.push({ U: toPseudo(h1) }); dirs.push({ U: toPseudo(h2) });
    }
    var vps = dirs.map(function (d) {
      var sel = d.vert ? function (e) { return Math.abs(e.gx) > 2.5 * Math.abs(e.gy); } : function (e) { return Math.abs(e.gx) < 2.5 * Math.abs(e.gy); };
      var r = vpRefine(E, sel, S, W, H, d.U); return r && r.U;
    });
    var est = [];
    for (var i = 0; i < vps.length; i++) for (var j = i + 1; j < vps.length; j++) {
      var A = vps[i], B = vps[j]; if (!A || !B) continue;
      var den = A[2] * B[2]; if (Math.abs(den) < 0.02) continue;          // a vanishing point far off the photo: no information
      var f2 = -S * S * (A[0] * B[0] + A[1] * B[1]) / den;
      if (f2 > 0) { var f = Math.sqrt(f2); if (f > 0.4 * S && f < 1.8 * S) est.push(f); }
    }
    if (!est.length) return null;
    est.sort(function (p, q) { return p - q; }); return est[est.length >> 1];
  }
  function seeded(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // mask canvas -> Uint8Array at depth resolution (1 = inside, eroded a little off its edges)
  function maskAt(canvas, w, h, erode) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.drawImage(canvas, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) m[i] = d[i * 4] > 160 ? 1 : 0;
    for (var e = 0; e < (erode || 0); e++) {
      var o = new Uint8Array(m);
      for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) { var j = y * w + x; if (m[j] && (!m[j - 1] || !m[j + 1] || !m[j - w] || !m[j + w])) o[j] = 0; }
      m = o;
    }
    return m;
  }

  /* solve(depth, masks, W, H, opts)
       depth: { w, h, data } relative inverse depth (bigger = nearer)
       masks: { floor: canvas, wall: canvas|null } at photo size W x H
       opts:  { f: focal in px if known (EXIF), camH: metres, maxWalls }
     returns { f, t, floor: {n, d, Hm}, walls: [{ n, d, Hm, side }], wallOf(u, v) } or null */
  function solve(depth, masks, W, H, opts) {
    opts = opts || {};
    var w = depth.w, h = depth.h, D = depth.data, sx = W / w, sy = H / h, cx = W / 2, cy = H / 2;
    var rnd = seeded(7);
    var xs = new Float32Array(w * h), ys = new Float32Array(w * h);
    var dmin = Infinity, dmax = -Infinity;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var i = y * w + x; xs[i] = (x + 0.5) * sx - cx; ys[i] = (y + 0.5) * sy - cy; if (D[i] < dmin) dmin = D[i]; if (D[i] > dmax) dmax = D[i]; }
    var range = dmax - dmin || 1, tol = range * 0.012;
    var fm = maskAt(masks.floor, w, h, 3), fidx = [];
    for (i = 0; i < w * h; i++) if (fm[i]) fidx.push(i);
    var F = ransac(xs, ys, D, fidx, tol, 300, rnd);
    if (!F || F.inliers.length < fidx.length * 0.4) return null;
    // walls: peel off planes one at a time
    var walls = [];
    if (masks.wall) {
      var wm = maskAt(masks.wall, w, h, 3), widx = [];
      for (i = 0; i < w * h; i++) if (wm[i]) widx.push(i);
      var total = widx.length;
      for (var k = 0; k < (opts.maxWalls || 3) && widx.length > total * 0.08 && widx.length > 200; k++) {
        var P = ransac(xs, ys, D, widx, tol, 300, rnd);
        if (!P || P.inliers.length < Math.max(200, total * 0.1)) break;
        walls.push({ p: P.p, n: P.inliers.length, idx: P.inliers });
        var isIn = new Uint8Array(w * h); P.inliers.forEach(function (j) { isIn[j] = 1; });
        widx = widx.filter(function (j) { return !isIn[j]; });
      }
    }
    // focal length and offset: every wall at right angles to the floor; a known focal
    // (EXIF) is a strong prior, else a typical phone (~70 degrees across the long side)
    var fprior = opts.f || 0.72 * Math.max(W, H), a = F.p;
    function normal(p, f, t) { return norm([p[0] * f, p[1] * f, p[2] - t]); }
    function cost(f, t) {
      var c = 0, nf = normal(a, f, t);
      walls.forEach(function (wl) { var cs = dot(nf, normal(wl.p, f, t)); c += cs * cs * (wl.n / 1000); });
      var lf = Math.log(f / fprior); c += lf * lf * (opts.f ? 2.0 : 0.15);
      return c;
    }
    // D = s/z + t > t everywhere, so t lies below the smallest depth value
    var best = { c: Infinity, f: fprior, t: 0 };
    var t0 = dmin - 4 * range, t1 = dmin - 0.001 * range;
    for (var fi = 0; fi <= 40; fi++) {
      var f = fprior * Math.exp((fi / 40 - 0.5) * 1.4);
      for (var ti = 0; ti <= 120; ti++) {
        var t = t0 + (t1 - t0) * ti / 120, c = cost(f, t);
        if (c < best.c) best = { c: c, f: f, t: t };
      }
    }
    // refine
    var stepF = best.f * 0.02, stepT = (t1 - t0) / 120;
    for (var r = 0; r < 40; r++) {
      [[stepF, 0], [-stepF, 0], [0, stepT], [0, -stepT]].forEach(function (dv) {
        var f2 = best.f + dv[0], t2 = Math.min(t1, best.t + dv[1]), c2 = cost(f2, t2);
        if (c2 < best.c) best = { c: c2, f: f2, t: t2 };
      });
      stepF *= 0.8; stepT *= 0.8;
    }
    f = best.f; t = best.t;
    if (!walls.length) t = opts.t != null ? opts.t : best.t;
    // surfaces in camera space (x right, y down, z forward): n.X = d
    function plane(p) { return norm([p[0] * f, p[1] * f, p[2] - t]); }
    var nf = plane(a);
    if (nf[1] < 0) return null;                         // the "floor" must be below the camera
    // the fit's sign already points from the camera to the wall (D - t > 0); flipping it would mirror the wall
    var raw = walls.map(function (w0) { var n = plane(w0.p); return { n: n, w: w0.n, idx: w0.idx }; });
    // one "up" for the whole room: along the floor's normal and square to every wall
    var M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], wsum = 0;
    function addOuter(v, k) { for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) M[r][c] += k * v[r] * v[c]; }
    addOuter(nf, F.inliers.length); raw.forEach(function (rw) { addOuter(rw.n, -(opts.ww || 20) * rw.w); wsum += (opts.ww || 20) * rw.w; });
    for (var r = 0; r < 3; r++) M[r][r] += wsum + 1;
    var up = scl(nf, -1);
    for (var it2 = 0; it2 < 300; it2++) { up = norm([M[0][0] * up[0] + M[0][1] * up[1] + M[0][2] * up[2], M[1][0] * up[0] + M[1][1] * up[1] + M[1][2] * up[2], M[2][0] * up[0] + M[2][1] * up[1] + M[2][2] * up[2]]); }
    if (up[1] > 0) up = scl(up, -1);
    var edges = opts.photo && opts.edges !== false ? upFromEdges(opts.photo, masks.floor, W, H, f, up) : null;
    if (edges) up = edges.up;
    nf = scl(up, -1);
    // walls upright, and square to each other (rooms are built at right angles)
    var hx = norm(sub([1, 0, 0], scl(up, dot([1, 0, 0], up)))), hz = cross(up, hx);
    raw.forEach(function (rw) { var h = norm(sub(rw.n, scl(up, dot(rw.n, up)))); rw.phi = Math.atan2(dot(h, hz), dot(h, hx)); });
    if (raw.length) {
      var cs = 0, sn = 0; raw.forEach(function (rw) { cs += rw.w * Math.cos(4 * rw.phi); sn += rw.w * Math.sin(4 * rw.phi); });
      var th = Math.atan2(sn, cs) / 4;
      raw.forEach(function (rw) {
        var k = Math.round((rw.phi - th) / (Math.PI / 2)), snap = th + k * Math.PI / 2;
        if (Math.abs(rw.phi - snap) < 0.35) rw.phi = snap;
        rw.n = norm(add(scl(hx, Math.cos(rw.phi)), scl(hz, Math.sin(rw.phi))));
      });
    }
    // distances: the depth scale comes from the camera height over the floor
    var camH = opts.camH || 1.45;
    function ray(i) { return [xs[i] / f, ys[i] / f, 1]; }
    function med(v) { v.sort(function (p, q) { return p - q; }); return v[v.length >> 1]; }
    var sv = []; for (var k5 = 0; k5 < F.inliers.length; k5 += 2) { var i5 = F.inliers[k5], dn = dot(nf, ray(i5)); if (dn > 1e-4 && D[i5] > t) sv.push(camH * (D[i5] - t) / dn); }
    var S = med(sv);
    var wl = raw.map(function (rw) {
      var dv = []; for (var k6 = 0; k6 < rw.idx.length; k6 += 2) { var i6 = rw.idx[k6]; if (D[i6] > t) dv.push(dot(rw.n, ray(i6)) * S / (D[i6] - t)); }
      return { n: rw.n, d: Math.abs(med(dv)), px: rw.w, idx: rw.idx };
    });
    // visible floor can never continue behind a wall: push a wall back to where the floor
    // really ends, and drop it if it then no longer fits its own pixels (it was furniture)
    var fpts = [];
    for (var k7 = 0; k7 < F.inliers.length; k7 += 3) { var r7 = ray(F.inliers[k7]), dn7 = dot(nf, r7); if (dn7 > 1e-4) fpts.push(scl(r7, camH / dn7)); }
    function pct(v, q) { if (!v.length) return 0; v.sort(function (p, q2) { return p - q2; }); return v[Math.min(v.length - 1, Math.floor(v.length * q))]; }
    wl = wl.filter(function (w2) {
      var e1 = norm(cross(up, w2.n)), hs = [], pts = [];
      for (var k8 = 0; k8 < w2.idx.length; k8 += 2) { var i8 = w2.idx[k8]; if (D[i8] <= t) continue; var X = scl(ray(i8), S / (D[i8] - t)); pts.push(X); hs.push(dot(e1, X)); }
      if (pts.length < 50) return false;
      var lo = pct(hs.slice(), 0.03), hi = pct(hs.slice(), 0.97), span = hi - lo; lo -= span * 0.05; hi += span * 0.05;
      // along the wall's width: in how many slices does the floor run on behind it?
      // (a doorway is a slice or two; a plane fitted to furniture has floor behind most of it)
      var NB = 16, binsAny = new Uint8Array(NB), binsBeyond = new Uint16Array(NB), v = [];
      fpts.forEach(function (X) {
        var h = dot(e1, X); if (h < lo || h > hi) return;
        var b = Math.min(NB - 1, Math.floor((h - lo) / (hi - lo) * NB)), q = dot(w2.n, X); binsAny[b] = 1;
        if (q > w2.d * 1.02) { binsBeyond[b]++; v.push(q); }
      });
      var seen = 0, behind = 0; for (var b2 = 0; b2 < NB; b2++) { if (binsAny[b2]) seen++; if (binsBeyond[b2] > 8) behind++; }
      if (!seen || behind <= Math.max(2, seen * 0.3)) return true;
      var dNew = pct(v, 0.98) * 1.01;
      function support(d) { var c = 0; pts.forEach(function (X) { if (Math.abs(dot(w2.n, X) - d) < 0.06 * d) c++; }); return c; }
      if (support(dNew) >= 0.5 * support(w2.d)) { w2.d = dNew; w2.pushed = true; return true; }
      return true;                       // keep it where its own pixels put it (the room parser only gives true wall pixels)
    });
    var K = [[f, 0, cx], [0, f, cy], [0, 0, 1]];
    function Hfrom(e1, e2, X0) {
      var Mh = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      var cols = [e1, e2, X0];
      for (var r2 = 0; r2 < 3; r2++) for (var c3 = 0; c3 < 3; c3++) Mh[r2][c3] = K[r2][0] * cols[c3][0] + K[r2][1] * cols[c3][1] + K[r2][2] * cols[c3][2];
      var s9 = Mh[2][2]; return Mh.map(function (row) { return row.map(function (v) { return v / s9; }); });
    }
    var out = { f: f, t: t, S: S, up: up, camH: camH, cx: cx, cy: cy, depth: depth, floor: null, walls: [], dbg: { edges: edges && edges.support, a: a, walls: walls.map(function (q) { return q.p; }), dmin: dmin, range: range } };
    // floor axes run along the main wall, so tiles line up with the room
    var ref = wl.length ? wl.slice().sort(function (p, q) { return q.px - p.px; })[0] : null;
    var e1 = ref ? norm(cross(up, ref.n)) : hx;
    var e2 = norm(cross(nf, e1));
    out.floor = { n: nf, d: camH, Hm: Hfrom(e1, e2, scl(nf, camH)) };
    wl.forEach(function (w1) {
      var e1w = norm(cross(up, w1.n)), X0 = scl(w1.n, w1.d);
      X0 = sub(X0, scl(up, dot(up, X0) + camH));            // start the rows at floor level
      var side = Math.abs(w1.n[0]) < 0.5 ? 'back' : (w1.n[0] > 0 ? 'right' : 'left');
      out.walls.push({ n: w1.n, d: w1.d, side: side, Hm: Hfrom(e1w, up, X0) });
    });
    // which wall a pixel shows: from inside a room, the nearest wall along the ray
    out.wallOf = function (u, v) {
      var ray = [(u - cx) / f, (v - cy) / f, 1], bi = -1, bz = Infinity;
      out.walls.forEach(function (w2, j) { var den = dot(w2.n, ray); if (den <= 1e-6) return; var z = w2.d / den; if (z < bz) { bz = z; bi = j; } });
      return bi;
    };
    return out;
  }
  /* full pipeline: lens from the photo's file when known, else from its lines */
  function solveAuto(depth, masks, W, H, opts) {
    opts = Object.assign({}, opts || {});
    if (opts.f || !opts.photo) return solve(depth, masks, W, H, opts);
    var cur = solve(depth, masks, W, H, opts); if (!cur) return null;
    for (var round = 0; round < (opts.rounds || 3); round++) {
      var f = focalFromLines(opts.photo, masks.floor, W, H, cur);
      if (!f) break;
      var nxt = solve(depth, masks, W, H, Object.assign({}, opts, { f: f }));
      if (!nxt) break;
      nxt.fFrom = 'lines'; var moved = Math.abs(nxt.f - cur.f) / cur.f; cur = nxt;
      if (moved < 0.01) break;
    }
    return cur;
  }
  /* 17 Dec 2026: the camera height (1.45 m) is a guess, and every size follows from it. A door is
     about 2.05 m tall in almost every home, so when the room AI sees one standing on the floor, measure
     its height with the current guess and correct the guess. -> { k, n } (true size = guessed size * k)
     or null. ids: ADE20K labels at iw x ih (14 door, 3 floor). */
  function doorScale(geo, ids, iw, ih, W, H) {
    if (!geo || !geo.floor || !ids) return null;
    var f = geo.f, cx = geo.cx, cy = geo.cy, nf = geo.floor.n, up = geo.up, camH = geo.camH, sx = W / iw, sy = H / ih;
    var hs = [], DOOR = 14, FLOOR = 3, edge = Math.max(3, Math.round(ih * 0.01));
    for (var x = 0; x < iw; x += 2) {
      var top = -1, bot = -1;
      for (var y = 0; y < ih; y++) if (ids[y * iw + x] === DOOR) { if (top < 0) top = y; bot = y; }
      if (top < 0 || top <= edge || bot >= ih - edge || bot - top < ih * 0.18) continue;   // cut off by the photo's edge, or too small to measure
      var fl = 0; for (var k = 1; k <= edge + 2 && bot + k < ih; k++) if (ids[(bot + k) * iw + x] === FLOOR) fl++;
      if (fl < 2) continue;                                                          // not standing on the floor here (a cupboard door, a door seen over furniture)
      var u = (x + 0.5) * sx, vb = (bot + 1) * sy, vt = top * sy;
      var r = [(u - cx) / f, (vb - cy) / f, 1], dn = r[0] * nf[0] + r[1] * nf[1] + r[2] * nf[2];
      if (dn <= 1e-4) continue;
      var Xb = [r[0] * camH / dn, r[1] * camH / dn, camH / dn], a = (vt - cy) / f;
      var den = up[1] - a * up[2]; if (Math.abs(den) < 1e-6) continue;
      var h = (a * Xb[2] - Xb[1]) / den;
      if (h > 0.8 && h < 4) hs.push(h);
    }
    if (hs.length < 12) return null;
    hs.sort(function (p, q) { return p - q; });
    var med = hs[hs.length >> 1], k2 = 2.05 / med;
    var spread = (hs[Math.floor(hs.length * 0.8)] - hs[Math.floor(hs.length * 0.2)]) / med;
    if (spread > 0.25 || k2 < 0.75 || k2 > 1.33) return null;                          // not a clean, believable door: keep the guess
    return { k: k2, n: hs.length };
  }
  window.ARQRGeom = { solve: solve, solveAuto: solveAuto, doorScale: doorScale };
})();
/* The phone's lens, from the photo file (EXIF FocalLengthIn35mmFilm), as a focal length in
   pixels for a W x H picture; null when the file does not say. */
window.ARQRGeom.focalFromFile = function (file, W, H) {
  return file.slice(0, 256 * 1024).arrayBuffer().then(function (buf) {
    var v = new DataView(buf), n = v.byteLength;
    if (n < 4 || v.getUint16(0) !== 0xFFD8) return null;
    var p = 2;
    while (p + 4 < n) {
      var mk = v.getUint16(p), len = v.getUint16(p + 2);
      if (mk === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) {          // "Exif"
        var t = p + 10, le = v.getUint16(t) === 0x4949;
        var u16 = function (o) { return v.getUint16(t + o, le); }, u32 = function (o) { return v.getUint32(t + o, le); };
        var find = function (ifd, tag) {
          var cnt = u16(ifd);
          for (var i = 0; i < cnt; i++) { var e = ifd + 2 + i * 12; if (u16(e) === tag) return e; }
          return -1;
        };
        var ifd0 = u32(4), ex = find(ifd0, 0x8769); if (ex < 0) return null;
        var sub = u32(ex + 8), e35 = find(sub, 0xA405); if (e35 < 0) return null;
        var f35 = u16(e35 + 8); if (!f35 || f35 < 10 || f35 > 200) return null;
        return f35 * Math.hypot(W, H) / Math.hypot(36, 24);                 // same field of view across the diagonal
      }
      if ((mk & 0xFF00) !== 0xFF00) return null;
      p += 2 + len;
    }
    return null;
  }).catch(function () { return null; });
};
