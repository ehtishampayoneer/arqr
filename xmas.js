/* ARQR360 Christmas touch (22 Dec 2026): a string of twinkling lights along the top bar, two small swinging bells,
   a Santa hat on the logo and gently falling snow. Drawn in code, in the site's own colours: no pictures, nothing on the
   page is moved or changed. One file for every page; it switches itself off after 7 January. */
(function () {
  if (Date.now() > new Date('2027-01-07T23:59:59+05:00').getTime()) return;
  if (window.__xmas) return; window.__xmas = 1;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;   // Windows with animations off
  var NS = 'http://www.w3.org/2000/svg';
  var COLS = ['#E0682A', '#E8B547', '#2F7D5B', '#C8372D', '#6FA3D8'];

  var css = document.createElement('style');
  css.textContent =
    '.xm-strand{position:absolute;left:0;right:0;bottom:-15px;height:24px;pointer-events:none;z-index:5;overflow:visible}' +
    '.xm-strand.xm-top{top:-1px;bottom:auto}' +
    '.xm-strand.xm-fixed{position:fixed;top:-1px;bottom:auto;z-index:2147483000}' +
    '.xm-strand svg{display:block;overflow:visible}' +
    '.xm-bulb{transform-box:fill-box;transform-origin:50% 0;animation:xmGlow 2.6s ease-in-out infinite}' +
    '@keyframes xmGlow{0%,100%{opacity:1;filter:drop-shadow(0 0 4px var(--c)) drop-shadow(0 0 1px var(--c))}50%{opacity:.45;filter:none}}' +
    '.xm-bell{transform-box:fill-box;transform-origin:50% 0;animation:xmSwing 3.2s ease-in-out infinite}' +
    '@keyframes xmSwing{0%,100%{transform:rotate(9deg)}50%{transform:rotate(-9deg)}}' +
    '.xm-drift{position:absolute;left:0;right:0;top:0;height:22px;pointer-events:none;z-index:0;overflow:visible}' +
    '.xm-drift.xm-fixed{position:fixed;z-index:2147482500}.xm-drift svg{display:block;overflow:visible}' +
    '.xm-hat{position:absolute;pointer-events:none;z-index:3;overflow:visible;transform-origin:50% 85%}' +
    '.xm-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147482000}' +
    '@media(max-width:760px){.xm-strand{top:-1px;bottom:auto}}';     /* phones: along the very top, clear of the heading */
  document.head.appendChild(css);
  function el(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

  /* ---- the light string, along the page's top bar (or the top of the window when a page has none) */
  var bar = document.getElementById('bar') || document.querySelector('header'), strand = document.createElement('div');
  strand.className = 'xm-strand'; strand.setAttribute('aria-hidden', 'true');
  if (bar && bar.getBoundingClientRect().top < 120 && bar.offsetHeight < 200) {
    var pos = getComputedStyle(bar).position;
    if (pos === 'static') bar.style.position = 'relative';
    if (pos !== 'fixed' && pos !== 'sticky') strand.classList.add('xm-top');   // a bar that scrolls away: lights along its top
    bar.appendChild(strand);
  } else { bar = null; strand.classList.add('xm-fixed'); document.body.appendChild(strand); }
  function bell(x, flip) {
    var g = el('g', { 'class': 'xm-bell', style: 'animation-delay:' + (flip ? '-1.6s' : '0s') });
    g.appendChild(el('path', { d: 'M' + x + ' 2 v5', stroke: '#8A6A2A', 'stroke-width': '1.2' }));
    g.appendChild(el('path', { d: 'M' + (x - 7) + ' 19 Q' + (x - 7) + ' 8 ' + x + ' 7 Q' + (x + 7) + ' 8 ' + (x + 7) + ' 19 L' + (x + 8.5) + ' 21 L' + (x - 8.5) + ' 21 Z', fill: '#E8B547', stroke: '#B8862E', 'stroke-width': '1' }));
    g.appendChild(el('path', { d: 'M' + (x - 4) + ' 11 Q' + (x - 4.5) + ' 15 ' + (x - 5) + ' 18', stroke: 'rgba(255,255,255,.7)', 'stroke-width': '1.3', fill: 'none', 'stroke-linecap': 'round' }));
    g.appendChild(el('circle', { cx: x, cy: 22.5, r: 2, fill: '#B8862E' }));
    g.appendChild(el('path', { d: 'M' + x + ' 4 l-5 -3 v6 z M' + x + ' 4 l5 -3 v6 z', fill: '#C8372D' }));   // a little red bow
    return g;
  }
  /* ---- 23 Dec: settled snow along the very top edge, with a few icicles hanging from it */
  var drift = document.createElement('div'); drift.className = 'xm-drift'; drift.setAttribute('aria-hidden', 'true');
  if (bar) bar.insertBefore(drift, bar.firstChild); else { drift.classList.add('xm-fixed'); document.body.appendChild(drift); }
  var seedN = 7; function rnd() { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; }   // the same drift on every visit
  function snowEdge(w) {
    seedN = 7;
    var sm = w < 700, base = sm ? 5 : 6, svg = el('svg', { width: w, height: 22, viewBox: '0 0 ' + w + ' 22' }), d = 'M0 0 L0 ' + base, x = 0;
    while (x < w) { var bw = 18 + rnd() * 46, bh = base + 1.5 + rnd() * (sm ? 3.5 : 5); d += ' Q' + (x + bw / 2) + ' ' + (bh * 2 - base) + ' ' + Math.min(w, x + bw) + ' ' + base; x += bw; }
    d += ' L' + w + ' 0 Z';
    var defs = el('defs', {}), gr = el('linearGradient', { id: 'xmSnowG', x1: 0, y1: 0, x2: 0, y2: 1 });
    gr.appendChild(el('stop', { offset: '0', 'stop-color': '#FFFFFF' })); gr.appendChild(el('stop', { offset: '1', 'stop-color': '#E8EEF5' }));
    defs.appendChild(gr); svg.appendChild(defs);
    svg.appendChild(el('path', { d: d, fill: 'rgba(120,135,155,.34)', transform: 'translate(0 1.6)' }));      // a soft shadow under the snow
    svg.appendChild(el('path', { d: d, fill: 'url(#xmSnowG)' }));
    for (x = 30 + rnd() * 60; x < w - 20; x += 70 + rnd() * 120) {                                          // icicles
      var L = (sm ? 4 : 5) + rnd() * (sm ? 6 : 10), iw = 2 + rnd() * 2.2, top = base + 1;
      svg.appendChild(el('path', { d: 'M' + (x - iw) + ' ' + top + ' Q' + (x - iw * 0.3) + ' ' + (top + L * 0.6) + ' ' + x + ' ' + (top + L) + ' Q' + (x + iw * 0.3) + ' ' + (top + L * 0.6) + ' ' + (x + iw) + ' ' + top + ' Z', fill: 'rgba(214,232,245,.92)', stroke: 'rgba(150,175,200,.55)', 'stroke-width': '.6' }));
      svg.appendChild(el('path', { d: 'M' + (x - iw * 0.35) + ' ' + (top + 1) + ' L' + (x - iw * 0.1) + ' ' + (top + L * 0.55), stroke: 'rgba(255,255,255,.95)', 'stroke-width': '.8', 'stroke-linecap': 'round' }));
    }
    drift.innerHTML = ''; drift.appendChild(svg);
  }
  function lights() {
    var w = bar ? bar.clientWidth : innerWidth; if (!w) return;
    snowEdge(w);
    var seg = w < 700 ? 46 : 64, n = Math.max(4, Math.round(w / seg)), s = w / n, sag = 7;
    var svg = el('svg', { width: w, height: 24, viewBox: '0 0 ' + w + ' 24' }), d = 'M0 0';
    for (var i = 0; i < n; i++) d += ' Q' + (i * s + s / 2) + ' ' + (sag * 2) + ' ' + ((i + 1) * s) + ' 0';
    svg.appendChild(el('path', { d: d, fill: 'none', stroke: '#3A3530', 'stroke-width': '1.3', opacity: '.75' }));
    for (i = 1; i < n - 1; i++) {                                              // the bells hang at the two ends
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

  /* ---- a Santa hat on the logo: on the tip of the A of the picture logo, or on the A of the written ARQR360 */
  function hatSvg() {
    var s = el('svg', { 'class': 'xm-hat', viewBox: '0 0 100 80', 'aria-hidden': 'true' });
    s.appendChild(el('path', { d: 'M12 62 C18 30 40 8 66 9 C84 10 95 22 93 42 C86 33 77 29 69 31 C76 41 82 51 88 62 Z', fill: '#D2372B' }));
    s.appendChild(el('path', { d: 'M66 9 C84 10 95 22 93 42 C88 36 82 32 76 31 C80 24 76 14 66 9 Z', fill: '#A82A21' }));      // shade on the fold
    s.appendChild(el('path', { d: 'M30 50 C34 34 46 20 60 16', stroke: 'rgba(255,255,255,.28)', 'stroke-width': '4', fill: 'none', 'stroke-linecap': 'round' }));
    s.appendChild(el('rect', { x: 4, y: 56, width: 90, height: 18, rx: 9, fill: '#fff', stroke: '#DDD6CC', 'stroke-width': '1.5' }));
    s.appendChild(el('circle', { cx: 93, cy: 44, r: 8.5, fill: '#fff', stroke: '#DDD6CC', 'stroke-width': '1.5' }));
    return s;
  }
  var hats = [];
  function findLogos() {
    var out = [];
    [].forEach.call(document.querySelectorAll('img[src*="logo-bar"]'), function (im) { out.push({ img: im }); });
    if (!out.length) [].forEach.call(document.querySelectorAll('a.brand, .brand, a.logo, header a[href="/"], body > div a[href="/"], .wrap > a'), function (e) {
      if (out.length || !/^ARQR\s*360$/i.test(e.textContent.replace(/\s+/g, '')) || e.getBoundingClientRect().top > 300) return;
      out.push({ text: e });
    });
    if (!out.length) [].forEach.call(document.querySelectorAll('div,span,a,b,strong,p'), function (e) {   // e.g. a dashboard's side bar
      if (out.length || e.children.length > 2 || !/^ARQR\s*360$/i.test(e.textContent.replace(/\s+/g, '')) || e.getBoundingClientRect().top > 300) return;
      out.push({ text: e });
    });
    return out;
  }
  function placeHats() {
    hats.forEach(function (h) {
      if (h.img) {
        var im = h.img, w = im.offsetWidth, hh = im.offsetHeight; if (!w) { h.svg.style.display = 'none'; return; }
        var hw = w * 0.30; h.svg.style.display = '';
        h.svg.style.width = hw + 'px'; h.svg.style.height = hw * 0.8 + 'px';
        h.svg.style.left = (im.offsetLeft + w * 0.312 - hw * 0.47) + 'px';
        h.svg.style.top = (im.offsetTop + hh * 0.13 - hw * 0.8 * 0.85) + 'px';
        h.svg.style.transform = 'rotate(-14deg)';
      }
    });
  }
  function hatsOn() {
    findLogos().forEach(function (L) {
      var s = hatSvg(), h = { svg: s };
      if (L.img) {
        var p = L.img.offsetParent || L.img.parentNode;
        if (p !== L.img.parentNode) { p = L.img.parentNode; }
        if (getComputedStyle(p).position === 'static') p.style.position = 'relative';
        h.img = L.img; p.appendChild(s);
        if (!L.img.complete) L.img.addEventListener('load', placeHats);
      } else {
        var e = L.text; if (getComputedStyle(e).position === 'static') e.style.position = 'relative';
        s.style.width = '1.05em'; s.style.height = '0.84em'; s.style.left = '-0.2em'; s.style.top = '-0.42em'; s.style.transform = 'rotate(-16deg)';
        e.appendChild(s);
      }
      hats.push(h);
    });
    placeHats();
  }

  /* ---- falling snow: soft white flakes with a faint grey rim, so they show on the cream pages and on dark panels.
     Visitors whose computer asks for less motion get fewer flakes, falling more slowly. */
  var cv = document.createElement('canvas'); cv.className = 'xm-snow'; cv.setAttribute('aria-hidden', 'true');
  var g2 = cv.getContext('2d'), W = 0, H = 0, flakes = [], SPEED = calm ? 0.55 : 1;
  function size() {
    var dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.round(Math.min(90, W / 16) * (calm ? 0.6 : 1));
    while (flakes.length < want) flakes.push(flake(true));
    flakes.length = want;
  }
  function flake(any) {
    var r = Math.random() < 0.12 ? 3 + Math.random() * 2.5 : 1 + Math.random() * 2.2;   // a few bigger star flakes
    return { x: Math.random() * W, y: any ? Math.random() * H : -10, r: r, v: 0.25 + r * 0.16 + Math.random() * 0.25,
      ph: Math.random() * 6.28, sw: 0.3 + Math.random() * 0.6, rot: Math.random() * 6.28, star: r > 3, o: 0.55 + Math.random() * 0.4 };
  }
  function arms(r) { g2.beginPath(); for (var k = 0; k < 3; k++) { var a = k * Math.PI / 3, c = Math.cos(a) * r, s = Math.sin(a) * r; g2.moveTo(-c, -s); g2.lineTo(c, s); } g2.stroke(); }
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
  var last = 0, run = true;
  function tick(t) {
    if (!run) return;
    var dt = Math.min(3, last ? (t - last) / 16.7 : 1) * SPEED; last = t;
    g2.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.ph += 0.012 * dt; f.y += f.v * dt; f.x += Math.sin(f.ph) * f.sw * dt * 0.6; f.rot += 0.004 * dt;
      if (f.y > H + 10) flakes[i] = f = flake(false);
      if (f.x < -10) f.x = W + 10; else if (f.x > W + 10) f.x = -10;
      paint(f);
    }
    g2.globalAlpha = 1;
    requestAnimationFrame(tick);
  }

  function start() {
    lights(); hatsOn();
    document.body.appendChild(cv); size(); requestAnimationFrame(tick);
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { lights(); placeHats(); size(); }, 150); });
    document.addEventListener('visibilitychange', function () {             // no work while the tab is hidden
      var was = run; run = !document.hidden; if (run && !was) { last = 0; requestAnimationFrame(tick); }
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeHats);
    window.addEventListener('load', function () { lights(); placeHats(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
