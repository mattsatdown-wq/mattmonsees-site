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

  // 2. Google Tag Manager (the GA4 tag lives inside it).
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
  var g = d.createElement('script');
  g.async = true;
  g.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-TFK2C789';
  d.head.appendChild(g);
})();
