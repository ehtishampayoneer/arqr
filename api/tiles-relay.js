/* ------------------------------------------------------------------
   Tile & Floor Studio: "Send from my phone".

   The computer shows a QR code with a random 10-letter code. The phone
   opens /tiles/studio/?send=<code>, takes a photo and POSTs it here; the
   computer polls GET ?code=<code> and gets the photo back.

   The photo sits in the project's PRIVATE Blob store (nothing is public)
   only until the computer fetches it, and is deleted the moment it is
   handed over. Photos never picked up are under tiles-relay/ and can be
   cleared at any time; nothing else reads that folder.

     POST ?code=…  { image: <base64 jpeg> }   -> { ok: true }
     GET  ?code=…                             -> 200 image/jpeg, or 204 while waiting
   ------------------------------------------------------------------ */
'use strict';
const { put, head, del } = require('@vercel/blob');

const MAX = 3.2 * 1024 * 1024;
const okCode = (c) => typeof c === 'string' && /^[a-z0-9]{10}$/.test(c);

module.exports = async (req, res) => {
  try { return await handle(req, res); } catch (e) {
    console.log('tiles-relay failed: ' + (e && e.message));
    return res.status(500).json({ ok: false, error: 'Relay error.', reason: String(e && e.message || e).slice(0, 200) });
  }
};

async function handle(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const code = req.query && req.query.code;
  if (!okCode(code)) return res.status(400).json({ ok: false, error: 'Bad code.' });
  if (!token) return res.status(503).json({ ok: false, error: 'Not configured.' });
  const path = 'tiles-relay/' + code + '.jpg';

  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
    const b64 = body && typeof body.image === 'string' ? body.image : '';
    const buf = Buffer.from(b64, 'base64');
    if (!buf.length || buf.length > MAX || buf[0] !== 0xFF || buf[1] !== 0xD8) return res.status(400).json({ ok: false, error: 'Send a JPEG photo.' });
    try {
      await put(path, buf, { access: 'private', token, contentType: 'image/jpeg', allowOverwrite: true });
    } catch (e) {
      console.log('tiles-relay put failed: ' + (e && e.message));
      return res.status(502).json({ ok: false, error: 'Could not store the photo.', reason: String(e && e.message || e).slice(0, 200) });
    }
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'GET') {
    let meta;
    try { meta = await head(path, { token }); } catch (e) { return res.status(204).end(); }
    const r = await fetch(meta.url, { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) return res.status(204).end();
    const buf = Buffer.from(await r.arrayBuffer());
    try { await del(meta.url, { token }); } catch (e) { /* cleared later */ }
    res.setHeader('Content-Type', 'image/jpeg');
    return res.status(200).send(buf);
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ ok: false, error: 'Use GET or POST.' });
}
