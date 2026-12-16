## Project Overview

Cross-browser DevTools extension (Manifest V3) for **Chrome, Firefox, and Zen Browser** that adds a "Network Enhance" panel for enhanced network request inspection. It captures requests via `browser.devtools.network.onRequestFinished` (Firefox/Zen) or `chrome.devtools.network.onRequestFinished` (Chrome), provides virtualized rendering, side detail panel, and multi-select right-click batch operations (cURL, Postman, Mockoon, API Mock JSON, Markdown).

## Commands

```bash
pnpm install          # Install dependencies
pnpm dev              # Watch mode (vite build --watch -> dist/)
pnpm build            # Type-check then build both Chrome (dist/) and Firefox/Zen (dist-firefox/)
pnpm build:chrome     # Build Chrome target only (dist/)
pnpm build:firefox    # Build Firefox/Zen target only (dist-firefox/)
pnpm typecheck        # TypeScript check (tsc --noEmit)
pnpm test             # Run Vitest unit tests
```

Load `dist/` in Chrome (`chrome://extensions/` → Load unpacked) or `dist-firefox/manifest.json` in Zen/Firefox (`about:debugging` → This Firefox → Load Temporary Add-on).

## Architecture

### Entry Points (Vite multi-entry build)

- **`src/devtools/devtools.ts`** — Registers the DevTools panel via `resolveDevToolsApi()` using root-relative `"/src/panel/index.html"` for cross-browser path compatibility.
- **`src/panel/main.tsx`** — React app root rendered inside the DevTools panel.

### Panel App (`src/panel/`)

- **`App.tsx`** — Top-level orchestrator. Owns filter, focus, detail panel, context menu, and toast state.
- **`components/RequestTable.tsx`** — Virtualized list (`@tanstack/react-virtual`) with checkbox/multi-select and Gecko capture hint in empty state.
- **`components/DetailPanel.tsx`** — Side panel with Headers, Payload, collapsible JSON Preview tree (breadth-limited), and formatted Response.
- **`components/FilterBar.tsx`** — Toolbar with recording toggle, clear button, resource type selector, debounced URL search, status/method dropdowns.
- **`components/ContextMenu.tsx`** — Right-click menu for single and batch exports with lazy response body loading.
- **`components/HighlightText.tsx` / `components/Toast.tsx`** — Search match highlighting and notification banner.

### Hooks (`src/panel/hooks/`)

- **`useNetworkRequests.ts`** — Uses `resolveDevToolsApi()`, `inferResourceType()`, and `readResponseContent()` to capture HAR entries with 150ms batching and in-flight-guarded lazy response body fetching.
- **`useSelection.ts`** — Multi-select logic: click (single), Shift+click (range), Ctrl/Cmd+click (toggle), select all (toggle against filtered list).
- **`useKeyboardShortcuts.ts`** — Arrow navigation, Enter to toggle detail, Escape to close/clear, Ctrl/Cmd+A to select all.

### Utils (`src/panel/utils/`)

- **`devtoolsApi.ts`** — Cross-browser DevTools abstraction (`browser.devtools` Promise vs `chrome.devtools` callback), `readResponseContent()`, `inferResourceType()` fallback for Firefox/Zen (via `X-Requested-With`, `Sec-Fetch-Dest`, `mimeType`, URL extension), and `isGeckoBrowser()`.
- **`copyUtils.ts`** — Generates POSIX-safe cURL, Postman Collection v2.1, Mockoon environment, API Mock JSON, Markdown table, and clipboard copy with fallback.
- **`formatters.ts`** — Display helpers with defensive handling for negative/NaN HAR byte sizes and timings.
- **`highlight.ts`** — Case-insensitive literal substring splitter for URL search highlights.

### Types (`src/types/index.ts`)

Core interfaces: `NetworkRequest`, `Header`, `FilterState`, `SelectionState`, `ResourceType`.

## Build Details

- Vite (`@tailwindcss/vite` + `@vitejs/plugin-react`) with custom `copy-extension-files` plugin.
- `vite build` outputs Chrome package to `dist/`; `vite build --mode firefox` outputs Firefox/Zen package to `dist-firefox/` with `browser_specific_settings.gecko` injected into `manifest.json`.
- Two entry inputs: `panel` and `devtools`, with non-hashed entry filenames (`assets/[name].js`).

## Key Conventions

- UI uses VS Code dark theme colors (`#1e1e1e`, `#252526`, `#2a2d2e`, `#094771` for selection).
- Source comments are in Traditional Chinese (繁體中文).
- Default filter shows Fetch/XHR requests.
- Unit tests use Vitest (`src/**/*.test.ts`, node environment).
- Package manager is pnpm.

## CI/CD

- `.github/workflows/ci.yml` — Runs on PR/push to `main`: typecheck, Vitest, and dual-target build verification.
- `.github/workflows/release.yml` — Runs on `v*` tag push (or manual dispatch): runs typecheck + tests + dual build, packages `network-enhance-chrome-<tag>.zip` and `network-enhance-firefox-zen-<tag>.xpi`, and publishes them to GitHub Releases.
