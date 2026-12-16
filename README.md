# Network Enhance

A modern DevTools extension for **Chrome, Firefox, and Zen Browser** that makes inspecting and copying network requests effortless — single or batch.

## Highlights (v2.0)

- **Batch Selection Action Bar** — Select multiple requests to copy **All cURLs**, **All Responses**, or **cURL + Response (Markdown)** in one click, or **Export / Download** Postman v2.1, Mockoon, API Mock JSON, `.sh`, and `.md`
- **Quick Hover Copy** — Hover any row to copy its cURL or Response directly without opening the detail panel
- **Resizable Split View** — Drag to resize the request list and detail panel with persisted layout (`react-resizable-panels`)
- **Enhanced Detail Inspector** — Syntax-highlighted JSON Response/Payload (`Copy Pretty` / `Copy Raw`), searchable JSON Preview tree with Expand/Collapse All and per-node **Copy Value** / **Copy Path**, plus filterable Headers with per-row copy
- **Keyboard-First Workflow** — `/` or `⌘K` to search, `⌘C` to copy selected cURL(s), `↑`/`↓` to navigate, `Enter` to toggle detail, `Esc` to clear
- **Cross-Browser Support** — Works on Chromium (Chrome / Edge / Arc) and Gecko (Firefox / Zen Browser)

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
# Local UI preview with dev demo data (http://localhost:5173/src/panel/index.html)
pnpm exec vite

# Watch mode for Chrome extension (dist/)
pnpm dev

# Type check & unit tests
pnpm typecheck
pnpm test
```

## Tech Stack

- React 19 + TypeScript 7 + `@tanstack/react-virtual`
- `lucide-react` + `react-resizable-panels` + `sonner`
- Vite 8 + Tailwind CSS 4 (`@tailwindcss/vite`)
- Vitest 5
- WebExtensions DevTools API (Manifest V3 — Chrome & Firefox/Zen)

## License

MIT
