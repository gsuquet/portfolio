# No script beyond the theme

The site ships one script, `public/theme.js`, which applies the saved light or dark mode before the page is drawn. The
infrastructure map uses `<details>`, so the browser opens the boxes and handles the keyboard. On phones, the sections are
in a bar at the bottom of the screen rather than behind a menu button, so they need no script and stay one tap away. Nothing is inline, so
one strict policy in `public/_headers` covers scripts, styles and framing, and Astro's own policy, which cannot forbid
framing, stays off. An inline `style` attribute will look right in `mise run dev` and be blocked on the built site: use
a class.
