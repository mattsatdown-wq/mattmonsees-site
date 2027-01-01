/* Site-wide snippets. Every page loads this one file, so analytics and any
   future tags are changed here, once. */
(function () {
  var d = document;

  // 1. Cloudflare Web Analytics: no cookies, runs for every visitor.
  var cf = d.createElement('script');
  cf.type = 'module';
  cf.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  cf.setAttribute('data-cf-beacon', '{"token": "8e0b19ec46ec4a49b6554acfc678a42c"}');
  d.head.appendChild(cf);

  // 2. Google Tag Manager (GA4 lives inside it). Sets cookies, so it only
  //    loads after the visitor accepts. The choice is remembered.
  var GTM_ID = 'GTM-TFK2C789', KEY = 'mm-consent';
  function loadGTM() {
    if (window.__mmGTM) return; window.__mmGTM = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var g = d.createElement('script');
    g.async = true;
    g.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    d.head.appendChild(g);
  }
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var choice = get();
  if (choice === 'yes') { loadGTM(); return; }
  if (choice === 'no') return;

  function banner() {
    var css = d.createElement('style');
    css.textContent =
      '#mm-cc{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:520px;margin:0 auto;' +
      'background:#F3F1EA;color:#161616;border:1px solid #161616;padding:14px 16px;display:flex;gap:14px;' +
      'align-items:center;flex-wrap:wrap;font:12px/1.55 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.02em}' +
      '#mm-cc p{margin:0;flex:1 1 260px}' +
      '#mm-cc button{font:inherit;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;padding:9px 14px;' +
      'border:1px solid #161616;background:transparent;color:#161616}' +
      '#mm-cc button.y{background:#161616;color:#F3F1EA}' +
      '#mm-cc button:focus-visible{outline:2px solid #5B36C9;outline-offset:2px}';
    d.head.appendChild(css);
    var b = d.createElement('div');
    b.id = 'mm-cc'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Cookie choice');
    b.innerHTML = '<p>Can I use Google Analytics cookies to see how this site is used? Basic, cookie-free stats run either way.</p>' +
      '<button type="button" class="n">No thanks</button><button type="button" class="y">Accept</button>';
    d.body.appendChild(b);
    b.querySelector('.y').onclick = function () { set('yes'); b.remove(); loadGTM(); };
    b.querySelector('.n').onclick = function () { set('no'); b.remove(); };
  }
  if (d.body) banner(); else d.addEventListener('DOMContentLoaded', banner);
})();
