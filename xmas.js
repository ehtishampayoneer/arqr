/* ARQR360 Christmas touch (22 Dec 2026): a string of twinkling lights under the top bar, two small swinging bells and
   gently falling snow. Drawn in code, in the site's own colours: no pictures, nothing on the page is moved or changed.
   It switches itself off after 7 January, and the snow stays still for visitors who ask for less motion. */
(function () {
  if (Date.now() > new Date('2027-01-07T23:59:59+05:00').getTime()) return;
  var bar = document.getElementById('bar'); if (!bar) return;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  var COLS = ['#E0682A', '#E8B547', '#2F7D5B', '#C8372D', '#6FA3D8'];

  var css = document.createElement('style');
  css.textContent =
    '.xm-strand{position:absolute;left:0;right:0;bottom:-15px;height:24px;pointer-events:none;z-index:1;overflow:visible}' +
    '.xm-strand svg{display:block;overflow:visible}' +
    '.xm-bulb{transform-box:fill-box;transform-origin:50% 0;animation:xmGlow 2.6s ease-in-out infinite}' +
    '@keyframes xmGlow{0%,100%{opacity:1;filter:drop-shadow(0 0 4px var(--c)) drop-shadow(0 0 1px var(--c))}50%{opacity:.45;filter:none}}' +
    '.xm-bell{transform-box:fill-box;transform-origin:50% 0;animation:xmSwing 3.2s ease-in-out infinite}' +
    '@keyframes xmSwing{0%,100%{transform:rotate(9deg)}50%{transform:rotate(-9deg)}}' +
    '.xm-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99}' +
    '@media(max-width:760px){.xm-strand{top:-1px;bottom:auto}}' +   /* phones: along the very top, clear of the heading */
    '@media(prefers-reduced-motion:reduce){.xm-bulb,.xm-bell{animation:none}}';
  document.head.appendChild(css);

  /* ---- the light string, redrawn to the bar's width */
  var strand = document.createElement('div'); strand.className = 'xm-strand'; strand.setAttribute('aria-hidden', 'true');
  bar.appendChild(strand);
  function el(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }
  function bell(x, flip) {
    var g = el('g', { 'class': 'xm-bell', style: 'animation-delay:' + (flip ? '-1.6s' : '0s') });
    g.appendChild(el('path', { d: 'M' + x + ' 2 v5', stroke: '#8A6A2A', 'stroke-width': '1.2' }));
    g.appendChild(el('path', { d: 'M' + (x - 7) + ' 19 Q' + (x - 7) + ' 8 ' + x + ' 7 Q' + (x + 7) + ' 8 ' + (x + 7) + ' 19 L' + (x + 8.5) + ' 21 L' + (x - 8.5) + ' 21 Z', fill: '#E8B547', stroke: '#B8862E', 'stroke-width': '1' }));
    g.appendChild(el('path', { d: 'M' + (x - 4) + ' 11 Q' + (x - 4.5) + ' 15 ' + (x - 5) + ' 18', stroke: 'rgba(255,255,255,.7)', 'stroke-width': '1.3', fill: 'none', 'stroke-linecap': 'round' }));
    g.appendChild(el('circle', { cx: x, cy: 22.5, r: 2, fill: '#B8862E' }));
    g.appendChild(el('path', { d: 'M' + x + ' 4 l-5 -3 v6 z M' + x + ' 4 l5 -3 v6 z', fill: '#C8372D' }));   // a little red bow
    return g;
  }
  function draw() {
    var w = bar.clientWidth; if (!w) return;
    var seg = w < 700 ? 46 : 64, n = Math.max(4, Math.round(w / seg)), s = w / n, sag = 7;
    var svg = el('svg', { width: w, height: 24, viewBox: '0 0 ' + w + ' 24' }), d = 'M0 0';
    for (var i = 0; i < n; i++) d += ' Q' + (i * s + s / 2) + ' ' + (sag * 2) + ' ' + ((i + 1) * s) + ' 0';
    svg.appendChild(el('path', { d: d, fill: 'none', stroke: '#3A3530', 'stroke-width': '1.3', opacity: '.75' }));
    for (i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) continue;                                   // the bells hang at the two ends
      var x = i * s + s / 2, y = sag, c = COLS[i % COLS.length];
      var g = el('g', { 'class': 'xm-bulb', style: '--c:' + c + ';animation-delay:' + (-(i * 0.73) % 2.6).toFixed(2) + 's;animation-duration:' + (2.2 + (i * 37 % 9) / 10) + 's' });
      g.appendChild(el('rect', { x: x - 2, y: y - 1, width: 4, height: 3.5, rx: 0.8, fill: '#4A443D' }));
      g.appendChild(el('ellipse', { cx: x, cy: y + 7, rx: 3.6, ry: 5.2, fill: c }));
      g.appendChild(el('ellipse', { cx: x - 1.2, cy: y + 5.4, rx: 1, ry: 1.8, fill: 'rgba(255,255,255,.55)' }));
      svg.appendChild(g);
    }
    svg.appendChild(bell(s / 2, false)); svg.appendChild(bell(w - s / 2, true));
    strand.innerHTML = ''; strand.appendChild(svg);
  }
  draw();
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(draw, 150); });

  /* ---- falling snow: soft white flakes with a faint grey rim, so they show on the cream page and on dark panels */
  var cv = document.createElement('canvas'); cv.className = 'xm-snow'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var g2 = cv.getContext('2d'), W = 0, H = 0, dpr = 1, flakes = [];
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.round(Math.min(90, W / 16));
    while (flakes.length < want) flakes.push(flake(true));
    flakes.length = want;
  }
  function flake(any) {
    var r = Math.random() < 0.12 ? 3 + Math.random() * 2.5 : 1 + Math.random() * 2.2;   // a few bigger star flakes
    return { x: Math.random() * W, y: any ? Math.random() * H : -10, r: r, v: 0.25 + r * 0.16 + Math.random() * 0.25,
      ph: Math.random() * 6.28, sw: 0.3 + Math.random() * 0.6, rot: Math.random() * 6.28, star: r > 3, o: 0.55 + Math.random() * 0.4 };
  }
  function paint(f) {
    g2.globalAlpha = f.o;
    if (f.star) {                                                            // a six-armed flake
      g2.save(); g2.translate(f.x, f.y); g2.rotate(f.rot);
      g2.strokeStyle = 'rgba(150,162,178,.9)'; g2.lineWidth = 2.4; g2.lineCap = 'round'; arms(f.r);
      g2.strokeStyle = '#fff'; g2.lineWidth = 1.2; arms(f.r); g2.restore();
    } else {
      g2.beginPath(); g2.arc(f.x, f.y, f.r + 0.6, 0, 6.283); g2.fillStyle = 'rgba(150,162,178,.55)'; g2.fill();
      g2.beginPath(); g2.arc(f.x, f.y, f.r, 0, 6.283); g2.fillStyle = '#fff'; g2.fill();
    }
  }
  function arms(r) { g2.beginPath(); for (var k = 0; k < 3; k++) { var a = k * Math.PI / 3, c = Math.cos(a) * r, s = Math.sin(a) * r; g2.moveTo(-c, -s); g2.lineTo(c, s); } g2.stroke(); }
  var last = 0, run = true;
  function tick(t) {
    if (!run) return;
    var dt = Math.min(3, last ? (t - last) / 16.7 : 1); last = t;
    g2.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      if (!calm) { f.ph += 0.012 * dt; f.y += f.v * dt; f.x += Math.sin(f.ph) * f.sw * dt * 0.6; f.rot += 0.004 * dt; }
      if (f.y > H + 10) { flakes[i] = f = flake(false); }
      if (f.x < -10) f.x = W + 10; else if (f.x > W + 10) f.x = -10;
      paint(f);
    }
    g2.globalAlpha = 1;
    if (!calm) requestAnimationFrame(tick);
  }
  size(); requestAnimationFrame(tick);
  window.addEventListener('resize', function () { size(); if (calm) tick(0); });
  document.addEventListener('visibilitychange', function () {               // no work while the tab is hidden
    run = !document.hidden; if (run && !calm) { last = 0; requestAnimationFrame(tick); }
  });
})();
