# KnitiFi

A companion web app for a Brother KH-881 punchcard knitting machine (24-stitch cards, 200 needles, built-in half-scale KnitLeader). Built as a Christmas 2026 gift. The user is a designer who started machine knitting in the past year, mostly follows published patterns today, and owns a Cricut Maker 3. She uses an iPhone and an iPad.

## Layout

- `src/core.js`: all knitting maths and punchcard logic. No DOM. Loads in the browser as `window.KF` and in Node via `require`.
- `src/app-base.js`: shell, storage, navigation, Home, Swatches, Calculate, Setup.
- `src/app-knit.js`: projects, piece editor, knit-along.
- `src/app-cards.js`: punchcard designer, fabric preview, Cricut cut files.
- `src/styles.css`, `src/index.template.html`
- `build.js`: inlines everything into `dist/index.html` (one self-contained file, no dependencies).
- `src/pwa/`: web app manifest and the knitted K icons, copied to `dist/` as they are. `tools/make_icons.py` redraws the icons (needs Pillow, only when the icon changes).
- `src/sw.js`: service worker for offline use. `build.js` stamps its cache version from a hash of the built files.
- `test/core.test.js`: `node test/core.test.js`

Commands: `node test/core.test.js && node build.js`

## Rules

- Vanilla JS, no framework, no build dependencies. `dist/index.html` must keep working on its own (as a Claude artifact or a lone file); the manifest, icons and service worker beside it only add home-screen install and offline use when hosted.
- Any change to the maths in `core.js` needs a test. A wrong row count costs an evening of knitting.
- All data lives in `localStorage` under `knitifi.v1`. Keep that key and the record ids readable by newer versions, or migrate in `normalise()`.
- No `alert`/`confirm`/`prompt`: use `A.modal` and `A.confirmDlg`.
- File saves go through `A.saveFile`, which handles the Claude artifact sandbox and plain browsers.
- UI copy: plain British English, sentence case, no em dashes.
- Lengths are stored in cm; `A.fromCm`/`A.toCm` convert for display.

## Not yet verified against the real machine or Cricut

1. Card geometry in `KF.DEFAULT_GEOM`. Hole pitch (4.5 x 5 mm) and card width (142 mm) are from published sources. `firstColX`, `topMargin`, `cardLength`, `sprocketX`, `sprocketD` and `overlapRows` are estimates. Measure a real card and update the defaults.
2. Whether Design Space imports the SVG at true size (the file uses mm units and a mm viewBox). The export screen shows the expected size to check.
3. The corner-dot alignment method (jig file and card file share a 2 mm dot at the top left so Design Space places both at the same spot on the mat).
4. Mirror default: the app assumes a punchcard knits its image reversed on the knit side.
5. "Plain plastic sheet" mode (whole card including feed holes) is a guess at the card layout.

## Ideas for next versions

- KnitLeader helper: draw a piece at half scale to trace onto the mylar sheet.
- More templates: set-in sleeve, raglan, hat, neckline shaping with holding position.
- Published-pattern entry: "every Nth row T times" as a direct input.
- Tuck, slip and lace previews for cards, not just fair isle.
- Card row numbering drawn with the Cricut pen.
- Project notes and photos.
- Reading a photographed pattern with an AI model.
