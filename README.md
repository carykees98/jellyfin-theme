# Jupiter, a Jellyfin theme

A warm, dark theme for Jellyfin's web interface, with colors taken from the planet. Made for Jellyfin 12.4 and used in the browser and the Android app. Everything is original and self-contained: no outside stylesheets, fonts or pictures.

## What's in it

| File | What it does |
|---|---|
| `jupiter.css` | The finished theme. Generated, so edit `theme.css` instead |
| `theme.css` | The theme's source |
| `banner.js` | A featured banner on the home page: three picks based on what each person watched, three random. Also posters for search suggestions |
| `rows.js` | Extra home rows: Because you watched, genre tiles, changing themes, collections and forgotten gems |
| `details.js` | Tabs on movie, show, season, episode and collection pages: Suggested, Extras, Cast, Scenes and Details, plus a button for audio and subtitles |
| `arrows.js` | Large arrows at the edges of every poster row on computers, for mice that can't scroll sideways |
| `legacy.js` | Only for Jellyfin Media Player 1.x, whose 2020 browser engine skips much of the theme: rewrites the theme's rules in words it knows. Does nothing anywhere else |
| `build.py` | Puts `theme.css` and the pictures together into `jupiter.css` |
| `art/` | The planet and logo, with the Python scripts that drew them |

## Install

1. **Theme:** paste `jupiter.css` into Dashboard > Branding > Custom CSS and save. It works without the scripts.
2. **Banner, rows, tabs and arrows (optional):** these need the third-party JavaScript Injector plugin (used here with version 4.2.0.0). Add `legacy.js` (first, and only if someone uses the 1.x desktop app), `banner.js`, `rows.js`, `details.js` and `arrows.js` as separate scripts, with "Requires authentication" off so they can start early. A plugin like this can run any code in everyone's browser, so check it before you install it.
3. Close Jellyfin fully and open it again, twice. Devices keep a saved copy of the theme, so the first opening can show the old one.

To undo it, clear the Custom CSS box and remove the scripts.

## Good to know

- The scripts talk only to your own Jellyfin server. They save the next visit's picks and a copy of the theme in the browser.
- The theme hides "My Media" on the home page and the count badges on posters.
- A major Jellyfin update may break parts of it.

## Changing it

Edit `theme.css`, run `python3 build.py`, and paste the new `jupiter.css` into Jellyfin.

The drawing scripts need NumPy, SciPy and Pillow, and take the picture size in pixels: `python3 art/render-jupiter.py 1000`. They save a PNG, which then has to be converted to WebP. The background color was also adjusted slightly for `jupiter.webp`, so a fresh render won't match it exactly.
