# PNG Toolkit

A lightweight, browser-based PNG utility. Image processing happens locally in the browser; files are not uploaded to an application server.

## Features

- **Resize:** custom dimensions, aspect-ratio locking, integer scale presets and nearest-neighbor or smooth resampling.
- **Canvas:** change transparent canvas dimensions independently of the artwork, with positioning anchors.
- **Crop:** crop to exact pixel bounds.
- **Batch:** resize multiple PNGs using the current resize settings.
- **Inspect:** review dimensions, aspect ratio, file size and a basic transparency sample.
- **Art Transform:** drag visible artwork within a fixed-size frame, resize it proportionally from corner handles, flip horizontally or vertically, zoom from 200% to 800%, undo, reset, center and export at the original frame dimensions.
- **Export:** download processed images as PNG.

## Run locally

No build step or dependencies are required. Open `index.html` in a modern browser, or serve the repository directory with any static HTTP server.

For example:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Deploy with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select the `main` branch and `/ (root)`, then save.
4. Wait for the Pages deployment to finish. GitHub will display the published URL in the Pages settings.

Availability of Pages for a private repository depends on the GitHub plan and organization/account policy. The repository can remain private if the account's plan supports publishing Pages from private repositories.

## Notes

- PNG files are processed using the browser's File API, Image and Canvas APIs.
- No application backend, database, analytics or third-party runtime dependencies are used.
- Nearest-neighbor mode is intended for pixel art and hard-edged assets.
- Canvas resizing preserves the original artwork's pixel dimensions; shrinking the canvas can clip artwork.
- The Inspect transparency indicator samples a pixel and is a quick hint, not a complete alpha-channel analysis.

## Project structure

- `index.html` — application structure
- `styles.css` — responsive interface styling
- `app.js` — image loading, transformations, sprite editing and exports
