# Doors and windows mockup

A mockup, not the builder. It shows each of the 12 doors and windows held, let go, picked and turned on our chart, with its menu.

- `node build.mjs` writes `dist/index.html`, one file with the fonts inside.
- `src/core.js` sizes, snapping, symbols, numbers and drawing. `src/app.js` fingers, box, keys, menus. `src/page.html` layout and colors (from Room Lab E's Blueprint look).
- `src/eighths.py` adds the eighths to Figtree (SIL Open Font License).
- `test/touch.cjs` a finger at four screen sizes, `test/shots.cjs` pictures into the log. Both run in GitHub Actions.
