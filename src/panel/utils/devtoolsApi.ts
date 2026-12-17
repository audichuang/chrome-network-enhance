import type { Header } from '../../types'

export interface DevToolsNetworkRequest {
  request?: {
    url?: string
    method?: string
    headers?: Header[]
    postData?: { text?: string }
  }
  response?: {
    status?: number
    statusText?: string
    headers?: Header[]
    content?: { size?: number; mimeType?: string }
  }
  time?: number
  startedDateTime?: string
  serverIPAddress?: string
  _resourceType?: string
  getContent?: ((callback?: (content: string, encoding: string) => void) => unknown) | (() => Promise<unknown>)
}

interface DevToolsNetworkEvent {
  addListener: (listener: (request: DevToolsNetworkRequest) => void) => void
  removeListener: (listener: (request: DevToolsNetworkRequest) => void) => void
}

interface DevToolsThemeChangedEvent {
  addListener: (listener: (themeName: string) => void) => void
  removeListener: (listener: (themeName: string) => void) => void
}

interface DevToolsNavigatedEvent {
  addListener: (listener: (url: string) => void) => void
  removeListener: (listener: (url: string) => void) => void
}

export interface DevToolsNamespace {
  panels?: {
    create: (
      title: string,
      iconPath: string,
      pagePath: string,
      callback?: (panel: unknown) => void
    ) => unknown
    /** Chrome: 'default' | 'dark'；Firefox / Zen: 'light' | 'dark' */
    themeName?: string
    /** 僅 Firefox / Zen 提供；Chrome 的 themeName 只在面板載入時讀得到 */
    onThemeChanged?: DevToolsThemeChangedEvent
  }
  network?: {
    onRequestFinished: DevToolsNetworkEvent
    onNavigated?: DevToolsNavigatedEvent
  }
}

export interface ResolvedDevToolsApi {
  devtools: DevToolsNamespace
  /** browser.*（Firefox / Zen）使用標準 Promise 風格；chrome.* 使用 callback 風格 */
  isPromiseBased: boolean
}

interface BrowserGlobal {
  browser?: { devtools?: DevToolsNamespace }
  chrome?: { devtools?: DevToolsNamespace }
}

/**
 * 統一取得跨瀏覽器 DevTools API：
 * 優先使用 Firefox / Zen 的 browser.devtools（原生 Promise），否則退回 chrome.devtools。
 */
export function resolveDevToolsApi(scope: BrowserGlobal = globalThis as BrowserGlobal): ResolvedDevToolsApi | null {
  if (scope.browser?.devtools) {
    return { devtools: scope.browser.devtools, isPromiseBased: true }
  }
  if (scope.chrome?.devtools) {
    return { devtools: scope.chrome.devtools, isPromiseBased: false }
  }
  return null
}

export type ColorScheme = 'light' | 'dark'

/**
 * 將 DevTools themeName 正規化為深／淺色；未知值或無 DevTools API（本機預覽）時退回系統偏好。
 */
export function resolveColorScheme(themeName: string | undefined, prefersDark: boolean): ColorScheme {
  if (themeName === 'dark') return 'dark'
  if (themeName === 'light' || themeName === 'default') return 'light'
  return prefersDark ? 'dark' : 'light'
}

/**
 * 判斷目前是否執行於 Gecko 核心瀏覽器（Firefox / Zen Browser）
 */
export function isGeckoBrowser(userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): boolean {
  return /Gecko\//i.test(userAgent) && /Firefox/i.test(userAgent)
}

/**
 * 從 HAR request 讀取 response body，同時相容：
 * - Firefox / Zen：`request.getContent()` 回傳 Promise，解析為 `[content, mimeType]` 或字串
 * - Chrome：`request.getContent((content, encoding) => ...)` 透過 callback 回傳
 *
 * 回傳 `null` 表示讀取失敗（允許呼叫端之後重試）；合法空 body（如 204）回傳 `''`。
 */
export function readResponseContent(
  nativeRequest: Pick<DevToolsNetworkRequest, 'getContent'>,
  isPromiseBased: boolean
): Promise<string | null> {
  if (typeof nativeRequest.getContent !== 'function') {
    return Promise.resolve(null)
  }

  const normalizeContent = (value: unknown): string | null => {
    if (Array.isArray(value)) {
      const first = value[0]
      return typeof first === 'string' ? first : null
    }
    if (typeof value === 'string') {
      return value
    }
    if (value && typeof value === 'object' && 'content' in value) {
      const content = (value as { content?: unknown }).content
      return typeof content === 'string' ? content : null
    }
    return null
  }

  if (isPromiseBased) {
    try {
      const result = (nativeRequest.getContent as () => unknown)()
      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        return Promise.resolve(result as PromiseLike<unknown>)
          .then(normalizeContent)
          .catch(() => null)
      }
      return Promise.resolve(normalizeContent(result))
    } catch {
      return Promise.resolve(null)
    }
  }

  return new Promise<string | null>((resolve) => {
    let settled = false
    const finish = (value: string | null) => {
      if (settled) return
      settled = true
      resolve(value)
    }

    try {
      const maybePromise = (nativeRequest.getContent as (cb: (content: string, encoding: string) => void) => unknown)(
        (content) => {
          finish(content == null ? null : content)
        }
      )
      if (maybePromise && typeof (maybePromise as PromiseLike<unknown>).then === 'function') {
        Promise.resolve(maybePromise as PromiseLike<unknown>)
          .then((val) => finish(normalizeContent(val)))
          .catch(() => finish(null))
      }
    } catch {
      finish(null)
    }
  })
}

function getHeaderValue(headers: Header[] | undefined, name: string): string {
  if (!headers) return ''
  const target = name.toLowerCase()
  const found = headers.find((h) => h.name.toLowerCase() === target)
  return found?.value?.trim().toLowerCase() ?? ''
}

function inferFromExtension(url: string): string | null {
  try {
    const pathname = new URL(url).pathname.toLowerCase()
    if (/\.(?:mjs|cjs|js)$/.test(pathname)) return 'script'
    if (/\.css$/.test(pathname)) return 'stylesheet'
    if (/\.(?:png|jpe?g|gif|webp|avif|svg|ico|bmp)$/.test(pathname)) return 'image'
    if (/\.(?:html?|xhtml)$/.test(pathname)) return 'document'
  } catch {
    // 非標準 URL 忽略副檔名判斷
  }
  return null
}

/**
 * 推斷 HAR entry 的資源類型：
 * 1. Chrome 提供私有欄位 `_resourceType`，直接使用。
 * 2. Firefox / Zen 無 `_resourceType`，依序以 `Sec-Fetch-Dest`、`X-Requested-With`、
 *    `response.content.mimeType` 與 URL 副檔名推斷。
 */
export function inferResourceType(harEntry: DevToolsNetworkRequest): string {
  const chromeType = harEntry._resourceType?.trim().toLowerCase()
  if (chromeType) {
    return chromeType
  }

  const reqHeaders = harEntry.request?.headers
  const requestedWith = getHeaderValue(reqHeaders, 'x-requested-with')
  if (requestedWith === 'xmlhttprequest') {
    return 'xhr'
  }

  const fetchDest = getHeaderValue(reqHeaders, 'sec-fetch-dest')
  switch (fetchDest) {
    case 'empty':
      return 'fetch'
    case 'document':
    case 'iframe':
    case 'frame':
    case 'fencedframe':
      return 'document'
    case 'script':
    case 'worker':
    case 'sharedworker':
    case 'serviceworker':
      return 'script'
    case 'style':
      return 'stylesheet'
    case 'image':
      return 'image'
    case 'font':
      return 'font'
  }

  const mimeType = (harEntry.response?.content?.mimeType || '').toLowerCase()
  if (mimeType) {
    if (mimeType.includes('json') || mimeType.includes('event-stream')) return 'fetch'
    if (mimeType.includes('xml') && !mimeType.includes('svg')) return 'fetch'
    if (mimeType.includes('text/html') || mimeType.includes('xhtml')) return 'document'
    if (mimeType.includes('javascript') || mimeType.includes('ecmascript')) return 'script'
    if (mimeType.includes('text/css')) return 'stylesheet'
    if (mimeType.startsWith('image/')) return 'image'
  }

  if (harEntry.request?.url) {
    const extType = inferFromExtension(harEntry.request.url)
    if (extType) return extType
  }

  return 'other'
}
