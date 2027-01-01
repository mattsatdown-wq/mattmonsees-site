/* Site-wide snippets. Every page loads this one file, so analytics and any
   future tags are changed here, once. */
(function () {
  // Cloudflare Web Analytics: no cookies, no fingerprinting.
  var s = document.createElement('script');
  s.type = 'module';
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', '{"token": "8e0b19ec46ec4a49b6554acfc678a42c"}');
  document.head.appendChild(s);
})();
