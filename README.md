# mattmonsees-site

Personal portfolio site for Matt Monsees. A single static page (`index.html`) served by GitHub Pages. Edits are made with Claude and pushed to `main`, which publishes automatically.

## Site-wide snippets
Every page loads `/assets/site.js` (analytics lives there). To change or add a
site-wide tag, edit that one file. New pages need one line in `<head>`:
`<script src="/assets/site.js" defer></script>`
