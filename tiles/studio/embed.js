/* ARQR360 Tile & Floor Studio: one line on a store's site.
   <script src="https://arqr360.com/tiles/studio/embed.js" async></script>
   <button data-arqr-tile="carrara-bianco">See it in my room</button>
   Any element with data-arqr-tile opens the Studio over the page with that
   product ready; the shopper picks a room or uploads a photo. */
(function () {
  if (window.__arqrTiles) return; window.__arqrTiles = true;
  var ORIGIN = 'https://arqr360.com';
  try { var s = document.currentScript && document.currentScript.src; if (s) ORIGIN = new URL(s).origin; } catch (e) {}
  var css = document.createElement('style');
  css.textContent = '.arqr-tiles-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(20,16,12,.55);display:flex;align-items:center;justify-content:center}' +
    '.arqr-tiles-ov iframe{width:min(1400px,100vw);height:min(900px,100dvh);border:0;border-radius:16px;background:#FAF7F2;box-shadow:0 40px 100px -30px rgba(0,0,0,.6)}' +
    '.arqr-tiles-ov button{position:absolute;top:12px;right:12px;width:40px;height:40px;border-radius:50%;border:0;background:#fff;font-size:18px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)}' +
    '@media(max-width:760px){.arqr-tiles-ov iframe{border-radius:0;width:100vw;height:100dvh}}';
  document.head.appendChild(css);
  function open(id) {
    var ov = document.createElement('div'); ov.className = 'arqr-tiles-ov';
    ov.innerHTML = '<iframe allow="camera; xr-spatial-tracking; fullscreen; clipboard-write; web-share" title="See it in my room"></iframe><button type="button" aria-label="Close">✕</button>';
    ov.querySelector('iframe').src = ORIGIN + '/tiles/studio/?embed=1' + (id ? '&p=' + encodeURIComponent(id) : '');
    ov.querySelector('button').onclick = function () { ov.remove(); document.documentElement.style.overflow = ''; };
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.querySelector('button').click(); });
    document.body.appendChild(ov); document.documentElement.style.overflow = 'hidden';
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-arqr-tile]'); if (!el) return;
    e.preventDefault(); open(el.getAttribute('data-arqr-tile'));
  });
  window.ARQRTiles = { open: open };
})();
