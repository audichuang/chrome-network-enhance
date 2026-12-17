# AGENTS.md

本檔只記錄從程式碼與設定檔推斷不出的跨瀏覽器紅線、刻意設計、發版耦合與核可邊界；目錄結構與指令請直接查 `src/`、`package.json` 與 `README.md`。

## 優先序與核可邊界

- **優先序**：使用者當下指示 > 本檔 > skill；若被本檔或某支 skill 規則擋住，指名檔名與條目。
- **可自主**：修改程式碼、補測試、執行 `pnpm typecheck` / `pnpm test` / `pnpm build`。
- **需先確認**：新增/移除/升級相依套件、`git push`、打 `v*` tag 發佈 Release、修改 Firefox `gecko.id`。

## 跨瀏覽器紅線（Chrome + Firefox / Zen）

- `src/devtools/devtools.ts` 的 `pagePath` 必須維持前導斜線 `"/src/panel/index.html"`（少了 `/` Chrome 可動，但 Firefox/Zen 會相對 `src/devtools/` 解析導致 404）。
- 禁止直接存取 `chrome.devtools.*` 或 `harEntry._resourceType`，一律透過 `src/panel/utils/devtoolsApi.ts`（`browser.devtools` Promise 優先於 `chrome.devtools` callback；Firefox/Zen 無 `_resourceType`，須走 Header / MIME / 副檔名推斷）。
- 根目錄 `manifest.json` 不可寫入 `browser_specific_settings`（Chrome 會報未知 key 警告）；Firefox/Zen 的 `gecko.id` 由 `vite.config.ts` 的 `--mode firefox` 注入至 `dist-firefox/manifest.json`。

## 不可誤改的刻意設計

- `src/panel/hooks/useNetworkRequests.ts`：`getContent()` 失敗回 `null` 時**保留 `responseBody: null`** 允許重試，不可寫入 `''` 毒化快取（204/304 合法空 body 才是 `''`）。DEV-only demo 資料僅限 `import.meta.env.DEV`，正式建置必須能被 tree-shake。
- `src/panel/utils/formatters.ts`：`formatBytes` / `formatTime` 須保留負數與非有限數防禦（Firefox HAR 快取請求常回 `size: -1`）。
- `src/panel/utils/copyUtils.ts`：cURL 引號必用 POSIX `'\''` 逃逸；`document.execCommand('copy')` fallback 必檢查布林回傳值防假成功。
- `tsconfig.json`：TypeScript 7 預設 `types: []`，不可移除 `"types": ["chrome", "vite/client"]`。
- `react-resizable-panels` v4：`Panel` 的 `defaultSize` / `minSize` 傳數字為 `px`、傳 `"40%"` 字串才為百分比，切勿混用；`src/panel/App.tsx` 的 `minSize` 須維持百分比（不可用加總 >500px 的固定 px），且 `< 760px` 切換上下分割須保留 `key={effectiveOrientation}` 與分開的 `useDefaultLayout` ID，避免 Dock-to-Right 窄視窗撐爆或比例殘留。

## 跨檔耦合、慣例與完成定義

- **發版同步**：升版前須同步 `package.json` 與 `manifest.json` 的 `version`；推送 `v*` tag 即觸發 `.github/workflows/release.yml` 產出 Chrome `.zip` 與 Firefox/Zen `.xpi`。
- **依賴升級**：更新 `pnpm-lock.yaml` 後須通過 `pnpm install --frozen-lockfile --config.minimum-release-age=1440`（`pnpm 12` 24 小時供應鏈檢查，CI 會強制阻擋）。
- **圖示格式**：更換 `icons/*.png` 時須確認實際為 PNG 編碼（曾因誤放改名 JPEG 導致擴充載入異常）。
- **慣例**：UI 文案維持英文、原始碼註解用繁體中文；UI 色彩一律用 `src/panel/index.css` `@theme` 的語意色（`bg-canvas` / `bg-surface` / `border-line` / `text-fg`…），不可再寫 `bg-[#hex]`，否則淺色主題不會切換；淺色主題靠 `:root[data-theme="light"]` 反轉 Tailwind 色階並把 `white` 改為深色字，新增 Tailwind 色系時須一併補進反轉清單。
- **完成定義**：改動行為或建置設定後，交付前須通過 `pnpm typecheck`、`pnpm test`、`pnpm build`（確認 `dist/` 與 `dist-firefox/` 皆產出）；改動 UI 版面時，以 `pnpm exec vite` 開啟 `/src/panel/index.html`（根目錄無 `index.html`）實測寬版（`>= 760px` 左右）與窄版（`~520px` 上下）無水平溢出；純文字或註解調整免跑全套建置。
