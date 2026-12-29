/* Inner pages: honour ?embed=1 the same way the scorer does. */
if (new URLSearchParams(location.search).get('embed') === '1') document.documentElement.classList.add('embed');
