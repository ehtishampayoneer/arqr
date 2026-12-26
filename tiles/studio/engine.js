/* ARQR360 Tile & Floor Studio: the renderer.
   One WebGL2 pass per surface. For every pixel of a floor or wall it works
   back to the spot on that surface in metres (inverse homography), lays the
   chosen pattern there (tile, grout, plank seam), picks one of the product's
   faces so a floor never repeats, then lights it with the room's own light
   (shade) and adds the room's reflection for polished finishes (gloss).
   Everything outside the surface stays the original photo. */
(function () {
  'use strict';

  var VS = '#version 300 es\nin vec2 p; out vec2 v; uniform float uFlip; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p.x, p.y * uFlip, 0.0, 1.0); }';

  var FS = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 v; out vec4 o;',
    'uniform sampler2D uPhoto, uShade, uGloss, uMask, uAtlas;',
    'uniform vec2 uImg;            // image size in px',
    'uniform mat3 uHi;             // pixel -> surface metres',
    'uniform vec2 uTile;           // tile size in metres (w, h)',
    'uniform vec2 uGrid;           // atlas columns, rows',
    'uniform float uPlank, uSeamless, uLayout, uRot, uGrout, uGlossK, uHasGloss, uFlat, uMode, uSplit, uSide;',
    'uniform vec2 uShift;',
    'uniform vec2 uVR;             // only between these heights on the surface (metres): a tiled half-wall, paint above',
    'uniform float uSwap;          // 1 when the tile was turned long-side-first for herringbone, chevron and basket',
    'uniform vec3 uGroutCol;',
    'uniform float uSeed;',
    'uniform float uMix, uMixMode, uMixK;   // two-tile mix: 1 = draw the first tile set, 2 = the second; mode 0 chequerboard, 1 random with share uMixK',
    '',
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }',
    'vec3 srgb(vec3 c){ return pow(max(c, 0.0), vec3(1.0 / 2.2)); }',
    '',
    '// Each layout returns: xy = position inside the tile (metres), z = tile id hash seed, w = 1 when the tile is turned 90 deg',
    'vec4 straight(vec2 q, vec2 t){ vec2 c = floor(q / t); return vec4(q - c * t, h21(c), 0.0); }',
    'vec4 offsetRows(vec2 q, vec2 t, float f){ float r = floor(q.y / t.y); q.x += r * t.x * f; vec2 c = vec2(floor(q.x / t.x), r); return vec4(q - c * t, h21(c), 0.0); }',
    'vec4 randomRows(vec2 q, vec2 t){ float r = floor(q.y / t.y); q.x += h21(vec2(r, 7.0)) * t.x; vec2 c = vec2(floor(q.x / t.x), r); return vec4(q - c * t, h21(c), 0.0); }',
    'vec4 herring(vec2 q, vec2 t){',
    '  // planks of length L, width W; lattice vectors (W,W) and (L,-L) in a 45 deg turned frame',
    '  float L = t.x, W = t.y, n = L / W;',
    '  vec2 p = q / W;',
    '  float a = (p.x + p.y) * 0.5, b = (p.x - p.y) / (2.0 * n);',
    '  float fa = floor(a), fb = floor(b);',
    '  for (int i = -8; i <= 2; i++) { for (int j = -1; j <= 1; j++) {',
    '    float ia = fa + float(i), ib = fb + float(j);',
    '    vec2 org = vec2(ia + ib * n, ia - ib * n);',
    '    vec2 l = p - org;',
    '    if (l.x >= 0.0 && l.x < n && l.y >= 0.0 && l.y < 1.0) return vec4(l.x * W, l.y * W, h21(vec2(ia, ib)), 0.0);',
    '    if (l.x >= 0.0 && l.x < 1.0 && l.y >= 1.0 && l.y < n + 1.0) return vec4((l.y - 1.0) * W, (1.0 - l.x) * W, h21(vec2(ia, ib) + 31.0), 1.0);',
    '  } }',
    '  return vec4(0.0, 0.0, 0.0, 0.0);',
    '}',
    'vec4 chevron(vec2 q, vec2 t){',
    '  float L = t.x, W = t.y; float cw = L * 0.7071;',
    '  float col = floor(q.x / cw); float lx = q.x - col * cw;',
    '  float s = mod(col, 2.0) < 1.0 ? 1.0 : -1.0;',
    '  float y = q.y + s * (lx - (s > 0.0 ? 0.0 : cw));',
    '  float rh = W / 0.7071; float row = floor(y / rh);',
    '  float ly = y - row * rh;',
    '  return vec4(lx / cw * L, ly / rh * W, h21(vec2(col, row)), 0.0);',
    '}',
    'vec4 basket(vec2 q, vec2 t){',
    '  float L = t.x, W = t.y; float k = max(1.0, floor(L / W + 0.5));',
    '  vec2 c = floor(q / L); vec2 l = q - c * L;',
    '  bool hz = mod(c.x + c.y, 2.0) < 1.0;',
    '  if (hz) { float r = floor(l.y / W); return vec4(l.x, l.y - r * W, h21(c * 3.0 + r), 0.0); }',
    '  float r2 = floor(l.x / W); return vec4(l.y, W - (l.x - r2 * W), h21(c * 5.0 + r2), 1.0);',
    '}',
    'vec4 hexa(vec2 q, vec2 t, out float edge){',
    '  // pointy-top hexagons, t.x = flat-to-flat width',
    '  float s = t.x / 1.7320508;',
    '  vec2 p = q / s;',
    '  vec2 r = vec2(1.7320508, 3.0);',
    '  vec2 h = r * 0.5;',
    '  vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h;',
    '  vec2 g = dot(a, a) < dot(b, b) ? a : b;',
    '  vec2 id = floor((p - g) * 100.0 + 0.5);',
    '  vec2 ag = abs(g);',
    '  // pointy-top cell of circumradius 1: flat sides at |x| = 0.866, slanted sides with normals at 60 degrees',
    '  float d = max(ag.x, dot(ag, vec2(0.5, 0.8660254)));',
    '  edge = (0.8660254 - d) * s;      // metres from the hexagon edge',
    '  return vec4((g.x / 1.7320508 + 0.5) * t.x, (g.y / 2.0 + 0.5) * t.y, h21(id), 0.0);',
    '}',
    '',
    'void main(){',
    '  vec2 px = vec2(v.x, 1.0 - v.y) * uImg;',
    '  vec4 photo = texture(uPhoto, v * vec2(1.0, -1.0) + vec2(0.0, 1.0));',
    '  float m = texture(uMask, v * vec2(1.0, -1.0) + vec2(0.0, 1.0)).r;',
    '  if (uMode > 0.5) { bool left = px.x < uSplit * uImg.x; if ((uSide < 0.5) != left) { o = photo; return; } }',
    '  if (m < 0.004) { o = photo; return; }',
    '  vec3 sp = uHi * vec3(px, 1.0);',
    '  vec2 q = sp.xy / sp.z;',
    '  float fy = max(fwidth(q.y), 1e-5);',
    '  m *= clamp((q.y - uVR.x) / fy + 0.5, 0.0, 1.0) * clamp((uVR.y - q.y) / fy + 0.5, 0.0, 1.0);',
    '  if (m < 0.004) { o = photo; return; }',
    '  float cs = cos(uRot), sn = sin(uRot);',
    '  q = mat2(cs, sn, -sn, cs) * q + uShift;',
    '  vec2 t = uTile;',
    '  vec3 alb; float g = 0.0, bev = 0.0;',
    '  if (uSeamless > 0.5) {',
    '    // a real scan of a laid floor: repeat it at its real size',
    '    alb = lin(textureGrad(uAtlas, q / t, dFdx(q) / t, dFdy(q) / t).rgb);',
    '  } else {',
    '  vec2 qd = q;',
    '  vec4 c; float hexEdge = 1.0;',
    '  int lay = int(uLayout + 0.5);',
    '  if (lay == 1) c = offsetRows(q, t, 0.5);',
    '  else if (lay == 2) c = offsetRows(q, t, 1.0 / 3.0);',
    '  else if (lay == 3) { vec2 qq = mat2(0.7071, 0.7071, -0.7071, 0.7071) * q; qd = qq; c = straight(qq, t); }',
    '  else if (lay == 4) { c = straight(q.yx, t); }',
    '  else if (lay == 5) c = herring(q, t);',
    '  else if (lay == 6) c = chevron(q, t);',
    '  else if (lay == 7) c = basket(q, t);',
    '  else if (lay == 8) c = hexa(q, t, hexEdge);',
    '  else if (lay == 9) c = randomRows(q, t);',
    '  else c = straight(q, t);',
    '  vec2 l = c.xy;',
    '  float id = c.z;',
    '  if (uMix > 0.5) {',
    '    float pk = uMixMode < 0.5 ? mod(floor(qd.x / t.x) + floor(qd.y / t.y), 2.0) : step(fract(id * 17.31 + 0.13), uMixK - 1e-4);',
    '    if ((pk > 0.5) != (uMix > 1.5)) { o = photo; return; }',
    '  }',
    '  float faces = uGrid.x * uGrid.y;',
    '  float f = floor(fract(id * 7.13) * faces);',
    '  vec2 uv = l / t;',
    '  if (uSwap > 0.5) uv = vec2(1.0 - uv.y, uv.x);',
    '  if (uPlank < 0.5) { float turn = floor(fract(id * 3.71) * 2.0); if (turn > 0.5) uv = 1.0 - uv; }',
    '  vec2 cell = vec2(mod(f, uGrid.x), floor(f / uGrid.x));',
    '  vec2 auv = (cell + clamp(uv, 0.002, 0.998)) / uGrid;',
    '  vec2 dd = 1.0 / ((uSwap > 0.5 ? t.yx : t) * uGrid);',
    '  alb = lin(textureGrad(uAtlas, auv, dFdx(qd) * dd, dFdy(qd) * dd).rgb);',
    '  float pw = length(fwidth(qd));',
    '  float gw = uGrout * 0.5;',
    '  float e = lay == 8 ? hexEdge : min(min(l.x, t.x - l.x), min(l.y, t.y - l.y));',
    '  g = 1.0 - smoothstep(gw, gw + pw, e);',
    '  bev = 1.0 - smoothstep(gw, gw + 0.003 + pw, e);',
    '  alb = mix(alb, lin(uGroutCol), g);',
    '  alb *= 1.0 - 0.12 * bev * (1.0 - g);',
    '  }',
    '  vec3 sh = lin(texture(uShade, v * vec2(1.0, -1.0) + vec2(0.0, 1.0)).rgb) * 2.0;',
    '  if (uFlat > 0.5) sh = vec3(1.0);',
    '  vec3 col = alb * sh;',
    '  if (uHasGloss > 0.5) { vec3 gl = lin(texture(uGloss, v * vec2(1.0, -1.0) + vec2(0.0, 1.0)).rgb); col += gl * uGlossK * (1.0 - g * 0.9); }',
    '  o = vec4(mix(photo.rgb, srgb(col), m), 1.0);',
    '}'
  ].join('\n');

  var LAYOUTS = { straight: 0, brick: 1, third: 2, diagonal: 3, vertical: 4, herringbone: 5, chevron: 6, basket: 7, hex: 8, random: 9 };

  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function inv3(m) {   // row-major 3x3
    var a = m[0][0], b = m[0][1], c = m[0][2], d = m[1][0], e = m[1][1], f = m[1][2], g = m[2][0], h = m[2][1], i = m[2][2];
    var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    var det = a * A + b * B + c * C;
    return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
            [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
            [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
  }

  /* homography from 4 point pairs (src -> dst) */
  function homography(src, dst) {
    var A = [], bb = [];
    for (var k = 0; k < 4; k++) {
      var x = src[k][0], y = src[k][1], u = dst[k][0], w = dst[k][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); bb.push(u);
      A.push([0, 0, 0, x, y, 1, -w * x, -w * y]); bb.push(w);
    }
    // gaussian elimination
    for (var i = 0; i < 8; i++) {
      var p = i; for (var r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      var t = A[i]; A[i] = A[p]; A[p] = t; t = bb[i]; bb[i] = bb[p]; bb[p] = t;
      for (r = i + 1; r < 8; r++) { var f = A[r][i] / A[i][i]; for (var c = i; c < 8; c++) A[r][c] -= f * A[i][c]; bb[r] -= f * bb[i]; }
    }
    var x8 = new Array(8);
    for (i = 7; i >= 0; i--) { var s = bb[i]; for (c = i + 1; c < 8; c++) s -= A[i][c] * x8[c]; x8[i] = s / A[i][i]; }
    return [[x8[0], x8[1], x8[2]], [x8[3], x8[4], x8[5]], [x8[6], x8[7], 1]];
  }

  function Engine(canvas) {
    var gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl; this.canvas = canvas;
    var pr = gl.createProgram();
    gl.attachShader(pr, compile(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(pr, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    this.pr = pr; gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.u = {};
    var names = ['uMix', 'uMixMode', 'uMixK', 'uVR', 'uSwap', 'uFlip', 'uPhoto', 'uShade', 'uGloss', 'uMask', 'uAtlas', 'uImg', 'uHi', 'uTile', 'uGrid', 'uPlank', 'uSeamless', 'uLayout', 'uRot',
      'uGrout', 'uGlossK', 'uHasGloss', 'uFlat', 'uMode', 'uSplit', 'uSide', 'uShift', 'uGroutCol', 'uSeed'];
    for (var i = 0; i < names.length; i++) this.u[names[i]] = gl.getUniformLocation(pr, names[i]);
    // two framebuffers to ping-pong surfaces on top of each other
    this.fb = [this._target(), this._target()];
    this.white = this.texFrom(Object.assign(document.createElement('canvas'), { width: 2, height: 2 }), false, [255, 255, 255]);
    this.black = this.texFrom(Object.assign(document.createElement('canvas'), { width: 2, height: 2 }), false, [0, 0, 0]);
  }

  Engine.prototype._target = function () {
    var gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer();
    return { tex: t, fb: f, w: 0, h: 0 };
  };

  Engine.prototype.texFrom = function (src, mip, fill, repeat) {
    var gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (fill) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([fill[0], fill[1], fill[2], 255]));
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    }
    var wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };

  Engine.prototype.free = function (t) { if (t && t !== this.white && t !== this.black) this.gl.deleteTexture(t); };

  Engine.prototype._size = function (w, h) {
    var gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    for (var i = 0; i < 2; i++) {
      var t = this.fb[i];
      if (t.w === w && t.h === h) continue;
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      t.w = w; t.h = h;
    }
  };

  /* scene = { w, h, photo, shade, gloss (textures), passes: [ {mask, Hi, product, look} ], compare: {split, side} }
     The fragment shader samples images upside down from what a framebuffer
     holds, so a framebuffer result is fed back with the photo flip undone:
     each pass draws into fb in image orientation, which is what the shader
     expects of uPhoto because both are uploaded/drawn the same way. */
  Engine.prototype.render = function (scene) {
    var gl = this.gl, u = this.u, w = scene.w, h = scene.h;
    this._size(w, h);
    gl.viewport(0, 0, w, h);
    var src = scene.photo, k = 0;
    var passes = scene.passes.filter(function (p) { return p.product && p.atlas; });
    if (!passes.length) passes = [null];
    for (var i = 0; i < passes.length; i++) {
      var P = passes[i], last = i === passes.length - 1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, last ? null : this.fb[k].fb);
      var unit = 0;
      function bind(name, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u[name], unit); unit++; }
      bind('uPhoto', src);
      bind('uShade', scene.shade || this.white);
      bind('uGloss', scene.gloss || this.black);
      bind('uMask', P ? P.mask : this.black);
      bind('uAtlas', P ? P.atlas : this.black);
      gl.uniform2f(u.uImg, w, h);
      gl.uniform1f(u.uFlip, last ? 1 : -1);   // framebuffers hold the image top row first, like an uploaded image
      gl.uniform1f(u.uSeed, 0.137);
      gl.uniform1f(u.uMode, P && P.side ? 1 : 0);          // a compare pass only draws on its half
      gl.uniform1f(u.uSplit, scene.split != null ? scene.split : 0.5);
      gl.uniform1f(u.uSide, P && P.side === 'right' ? 1 : 0);
      if (P) {
        var Hi = P.Hi;
        gl.uniformMatrix3fv(u.uHi, false, [Hi[0][0], Hi[1][0], Hi[2][0], Hi[0][1], Hi[1][1], Hi[2][1], Hi[0][2], Hi[1][2], Hi[2][2]]);
        var pr = P.product, look = P.look;
        var tw = pr.size[0] / 100, th = pr.size[1] / 100;
        // 27 Dec 2026: a long tile lies long side across, whichever way the shop wrote its size: pointing away from
        // the viewer a 30 x 60 looked square, and brick shifted it along its short side
        var swap = pr.kind !== 'laid' && look.layout !== 'hex' && tw < th * 0.98;
        if (swap) { var tt = tw; tw = th; th = tt; }
        gl.uniform1f(u.uSwap, swap ? 1 : 0);
        gl.uniform2f(u.uTile, tw, th);
        gl.uniform2f(u.uGrid, pr.grid[0], pr.grid[1]);
        gl.uniform1f(u.uPlank, 0);
        gl.uniform1f(u.uSeamless, pr.kind === 'laid' ? 1 : 0);
        gl.uniform1f(u.uLayout, LAYOUTS[look.layout] || 0);
        gl.uniform1f(u.uRot, (look.rotation || 0) * Math.PI / 180);
        gl.uniform2f(u.uShift, look.shift ? look.shift[0] : 0, look.shift ? look.shift[1] : 0);
        gl.uniform1f(u.uGrout, pr.kind === 'laid' ? 0 : (look.groutWidth != null ? look.groutWidth : 2) / 1000);
        var gc = hex(look.groutColor || '#d8d3ca');
        gl.uniform3f(u.uGroutCol, gc[0], gc[1], gc[2]);
        gl.uniform1f(u.uGlossK, (pr.gloss != null ? pr.gloss : ({ polished: 0.32, glazed: 0.22, satin: 0.08, matt: 0.0 })[pr.finish] || 0) * (P.glossy === false ? 0 : 1));
        gl.uniform1f(u.uHasGloss, P.useGloss ? 1 : 0);
        gl.uniform1f(u.uFlat, P.flat ? 1 : 0);
        gl.uniform2f(u.uVR, P.vmin != null ? P.vmin : -1e4, P.vmax != null ? P.vmax : 1e4);
        gl.uniform1f(u.uMix, P.mix || 0); gl.uniform1f(u.uMixMode, P.mixMode === 'random' ? 1 : 0); gl.uniform1f(u.uMixK, P.mixK != null ? P.mixK : 0.5);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!last) { src = this.fb[k].tex; k = 1 - k; }
    }
  };

  function hex(s) {
    s = String(s).replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  window.ARQRTileEngine = { Engine: Engine, homography: homography, inv3: inv3, LAYOUTS: LAYOUTS };
})();
