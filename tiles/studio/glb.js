/* ARQR360 Tile & Floor Studio: a true-size tile patch as a GLB, made in the
   browser. One textured square (size x size metres) lying on the floor, or
   standing against a wall, so the shopper's phone can place it in AR.
   model-viewer turns the same GLB into USDZ for iPhone Quick Look itself. */
(function () {
  'use strict';
  function pad4(n) { return (n + 3) & ~3; }

  /* jpegBytes: Uint8Array of a JPEG; size in metres; wall: stand it up */
  function patchGLB(jpegBytes, size, wall, roughness) {
    var s = size / 2;
    var pos = wall
      ? [-s, 0, 0, s, 0, 0, s, size, 0, -s, size, 0]                 // standing, facing +Z
      : [-s, 0.002, s, s, 0.002, s, s, 0.002, -s, -s, 0.002, -s];   // lying, facing up
    var nrm = wall ? [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1] : [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    var uv = [0, 1, 1, 1, 1, 0, 0, 0];
    var idx = [0, 1, 2, 0, 2, 3];
    var fPos = new Float32Array(pos), fN = new Float32Array(nrm), fUV = new Float32Array(uv), iIdx = new Uint16Array(idx);
    var parts = [fPos, fN, fUV, iIdx, jpegBytes];
    var offs = [], len = 0;
    parts.forEach(function (p) { offs.push(len); len = pad4(len + p.byteLength); });
    var bin = new Uint8Array(len);
    parts.forEach(function (p, i) { bin.set(new Uint8Array(p.buffer ? p.buffer.slice(p.byteOffset || 0, (p.byteOffset || 0) + p.byteLength) : p), offs[i]); });
    var json = {
      asset: { version: '2.0', generator: 'ARQR360 Tile Studio' },
      scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'tile-patch' }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
      materials: [{ name: 'tiles', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: roughness } }],
      textures: [{ source: 0, sampler: 0 }],
      samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
      images: [{ bufferView: 4, mimeType: 'image/jpeg' }],
      buffers: [{ byteLength: len }],
      bufferViews: [
        { buffer: 0, byteOffset: offs[0], byteLength: fPos.byteLength, target: 34962 },
        { buffer: 0, byteOffset: offs[1], byteLength: fN.byteLength, target: 34962 },
        { buffer: 0, byteOffset: offs[2], byteLength: fUV.byteLength, target: 34962 },
        { buffer: 0, byteOffset: offs[3], byteLength: iIdx.byteLength, target: 34963 },
        { buffer: 0, byteOffset: offs[4], byteLength: jpegBytes.byteLength }
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3', min: wall ? [-s, 0, 0] : [-s, 0.002, -s], max: wall ? [s, size, 0] : [s, 0.002, s] },
        { bufferView: 1, componentType: 5126, count: 4, type: 'VEC3' },
        { bufferView: 2, componentType: 5126, count: 4, type: 'VEC2' },
        { bufferView: 3, componentType: 5123, count: 6, type: 'SCALAR' }
      ]
    };
    var jtxt = new TextEncoder().encode(JSON.stringify(json));
    var jlen = pad4(jtxt.length);
    var total = 12 + 8 + jlen + 8 + len;
    var out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, jlen, true); dv.setUint32(16, 0x4E4F534A, true);
    out.set(jtxt, 20); for (var i = jtxt.length; i < jlen; i++) out[20 + i] = 0x20;
    dv.setUint32(20 + jlen, len, true); dv.setUint32(24 + jlen, 0x004E4942, true);
    out.set(bin, 28 + jlen);
    return new Blob([out], { type: 'model/gltf-binary' });
  }
  window.ARQRTileGLB = { patchGLB: patchGLB };
})();
