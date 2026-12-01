/* ARQR360 Tile & Floor Studio: the "See it in my room" button for a store's product pages.

   One line on the product page template:
     <script src="https://arqr360.com/tiles/button.js" data-shop="your-store" async></script>

   On Shopify and WooCommerce product pages the button appears under "Add to cart" by itself and opens
   the Studio with that product already chosen. Anywhere else, put <div data-arqr-tile="product-id"></div>
   where the button should go. Options on the script tag: data-label, data-colour, data-auto="false". */
(function () {
  'use strict';
  var me = document.currentScript || document.querySelector('script[src*="/tiles/button.js"]');
  if (!me || window.__arqrTileButton) return;
  window.__arqrTileButton = true;
  var SHOP = (me.getAttribute('data-shop') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  var LABEL = me.getAttribute('data-label') || 'See it in my room';
  var COLOUR = /^#[0-9a-f]{6}$/i.test(me.getAttribute('data-colour') || '') ? me.getAttribute('data-colour') : '#E0682A';
  var AUTO = me.getAttribute('data-auto') !== 'false';
  var ORIGIN = new URL(me.src, location.href).origin;
  if (!SHOP) { console.warn('ARQR360 button: add data-shop="your-store" to the script tag.'); return; }

  // the product this page sells: Shopify /products/<handle>, WooCommerce /product/<slug>
  function pageProduct() {
    var m = location.pathname.match(/\/products?\/([^\/?#]+)/);
    return m ? decodeURIComponent(m[1]).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60) : '';
  }

  var css = document.createElement('style');
  css.textContent =
    '.arqr-tile-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:10px 0;padding:13px 18px;border-radius:999px;border:1.5px solid ' + COLOUR + ';background:#fff;color:' + COLOUR + ';font:600 15px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;cursor:pointer;transition:background .15s,color .15s}' +
    '.arqr-tile-btn:hover{background:' + COLOUR + ';color:#fff}' +
    '.arqr-tile-btn svg{width:20px;height:20px;flex:none}' +
    '.arqr-tile-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(20,18,16,.55);display:flex;align-items:center;justify-content:center;padding:2vh 2vw}' +
    '.arqr-tile-ov iframe{width:100%;height:100%;max-width:1400px;border:0;border-radius:14px;background:#FAF7F2;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    '@media (max-width:700px){.arqr-tile-ov{padding:0}.arqr-tile-ov iframe{border-radius:0}}';
  document.head.appendChild(css);

  var ICON = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 20h18M5 20V9l7-5 7 5v11" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 20v-6h6v6" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  function button(pid) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'arqr-tile-btn'; b.innerHTML = ICON + '<span></span>';
    b.querySelector('span').textContent = LABEL;
    b.addEventListener('click', function (e) { e.preventDefault(); open(pid); });
    return b;
  }

  var ov = null, lastFocus = null;
  function open(pid) {
    if (ov) return;
    lastFocus = document.activeElement;
    ov = document.createElement('div'); ov.className = 'arqr-tile-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', LABEL);
    var f = document.createElement('iframe');
    f.src = ORIGIN + '/tiles/studio/?shop=' + encodeURIComponent(SHOP) + '&embed=1' + (pid ? '&p=' + encodeURIComponent(pid) : '');
    f.allow = 'camera; fullscreen; xr-spatial-tracking; clipboard-write';
    f.title = LABEL;
    ov.appendChild(f);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.body.appendChild(ov);
    document.documentElement.style.overflow = 'hidden';
    f.focus();
  }
  function close() {
    if (!ov) return; ov.remove(); ov = null; document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  window.addEventListener('message', function (e) { if (e.origin === ORIGIN && e.data && e.data.arqr === 'close') close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  function place() {
    var spots = document.querySelectorAll('[data-arqr-tile]');
    if (spots.length) {
      Array.prototype.forEach.call(spots, function (el) { if (!el.__arqr) { el.__arqr = 1; el.appendChild(button(el.getAttribute('data-arqr-tile') || pageProduct())); } });
      return;
    }
    if (!AUTO) return;
    var pid = pageProduct(); if (!pid) return;
    var cart = document.querySelector('form[action*="/cart/add"]') || document.querySelector('form.cart') || document.querySelector('.single_add_to_cart_button');
    if (!cart || cart.__arqr) return;
    cart.__arqr = 1;
    var at = cart.tagName === 'FORM' ? cart : cart.closest('form') || cart;
    at.parentNode.insertBefore(button(pid), at.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place); else place();
  // window.ARQRTiles.open('product-id') for stores that want their own button
  window.ARQRTiles = { open: open, close: close };
})();
