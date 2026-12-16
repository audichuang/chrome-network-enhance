# Network Enhance

A DevTools extension for **Chrome, Firefox, and Zen Browser** that enhances network request inspection. Quickly copy cURL commands, export to Postman / Mockoon / API Mock JSON, and batch copy responses.

## Features

- **Cross-Browser DevTools Support** — Works on Chromium (Chrome / Edge / Arc) and Gecko (Firefox / Zen Browser)
- **Network Request Monitoring** — Real-time capture with virtualized list and lazy response body loading
- **Side Detail Panel** — Headers, Payload, collapsible JSON Preview tree, and formatted Response
- **Multi-Select & Keyboard Shortcuts** — Checkbox + Shift (range) + Ctrl/Cmd (toggle) + Arrow keys / Enter / Escape
- **Right-Click Context Menu** — Copy as cURL, Export Postman Collection v2.1, Export Mockoon, Copy API Mock JSON, Markdown Table, and batch copy responses
- **Filtering & Highlighting** — Search by URL with match highlighting, filter by resource type, status code, and HTTP method

## Installation (From GitHub Releases)

Download the pre-built packages directly from the [Releases](../../releases) page:

### Chrome / Edge / Arc (Chromium)

1. Download `network-enhance-chrome-vX.Y.Z.zip` and extract it.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder.
4. Open DevTools (`F12`) and switch to the **Network Enhance** tab.

### Zen Browser / Firefox (Gecko)

- **Temporary install (no signing required; removed on browser restart)**:
  1. Download `network-enhance-firefox-zen-vX.Y.Z.xpi`.
  2. Open `about:debugging` → click **This Firefox** → **Load Temporary Add-on…** and select the `.xpi` file.
  3. Open DevTools (`F12`) and switch to the **Network Enhance** tab. *(If requests don't appear immediately, open the built-in Network tab once to activate capture.)*
- **Permanent install**:
  Zen Browser inherits Firefox's signature enforcement. Submit the `.xpi` to [Mozilla Developer Hub (AMO)](https://addons.mozilla.org/developers/) using free **Self-distribution** (unlisted) to receive a signed `.xpi`, then drag it into Zen / Firefox.

## Build from Source

```bash
# Install dependencies
pnpm install

# Build both Chrome (dist/) and Firefox/Zen (dist-firefox/)
pnpm build

# Or build a single target
pnpm build:chrome
pnpm build:firefox
```

## Development

```bash
# Watch mode (Chrome target)
pnpm dev

# Type check & tests
pnpm typecheck
pnpm test
```

## Tech Stack

- React 19 + TypeScript + `@tanstack/react-virtual`
- Vite 8 + Tailwind CSS 4 (`@tailwindcss/vite`)
- Vitest 5
- WebExtensions DevTools API (Manifest V3 — Chrome & Firefox/Zen)

## License

MIT
