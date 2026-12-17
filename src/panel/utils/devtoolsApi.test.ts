import { describe, it, expect, vi } from 'vitest'
import {
  resolveDevToolsApi,
  isGeckoBrowser,
  readResponseContent,
  inferResourceType,
  resolveColorScheme,
  DevToolsNamespace,
} from './devtoolsApi'

describe('resolveDevToolsApi', () => {
  it('同時存在 browser 與 chrome 時優先使用 Firefox/Zen 的 browser.devtools', () => {
    const firefoxApi: DevToolsNamespace = {}
    const chromeApi: DevToolsNamespace = {}
    const resolved = resolveDevToolsApi({
      browser: { devtools: firefoxApi },
      chrome: { devtools: chromeApi },
    })
    expect(resolved).toEqual({ devtools: firefoxApi, isPromiseBased: true })
  })

  it('僅存在 chrome.devtools 時退回 Chrome callback 模式', () => {
    const chromeApi: DevToolsNamespace = {}
    const resolved = resolveDevToolsApi({ chrome: { devtools: chromeApi } })
    expect(resolved).toEqual({ devtools: chromeApi, isPromiseBased: false })
  })

  it('兩者皆不存在時回傳 null', () => {
    expect(resolveDevToolsApi({})).toBeNull()
  })
})

describe('isGeckoBrowser', () => {
  it('識別 Firefox 與 Zen Browser UA', () => {
    const zenUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:136.0) Gecko/20100101 Firefox/136.0'
    expect(isGeckoBrowser(zenUa)).toBe(true)
  })

  it('排除 Chrome / Chromium UA', () => {
    const chromeUa =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36'
    expect(isGeckoBrowser(chromeUa)).toBe(false)
    expect(isGeckoBrowser('')).toBe(false)
  })
})

describe('readResponseContent', () => {
  it('Firefox/Zen Promise 模式：解析 [content, mimeType] 陣列', async () => {
    const req = {
      getContent: vi.fn(() => Promise.resolve(['{"ok":true}', 'application/json'])),
    }
    const content = await readResponseContent(req, true)
    expect(content).toBe('{"ok":true}')
    expect(req.getContent).toHaveBeenCalledWith()
  })

  it('Firefox/Zen Promise 模式：合法空 body（204）保留為空字串', async () => {
    const req = {
      getContent: vi.fn(() => Promise.resolve(['', 'text/plain'])),
    }
    expect(await readResponseContent(req, true)).toBe('')
  })

  it('Firefox/Zen Promise 模式：reject 時回傳 null 以便重試', async () => {
    const req = {
      getContent: vi.fn(() => Promise.reject(new Error('unavailable'))),
    }
    expect(await readResponseContent(req, true)).toBeNull()
  })

  it('Chrome callback 模式：透過 callback 讀取 content', async () => {
    const req = {
      getContent: vi.fn((cb?: (content: string, encoding: string) => void) => {
        cb?.('{"users":[]}', '')
      }),
    }
    expect(await readResponseContent(req, false)).toBe('{"users":[]}')
  })

  it('Chrome callback 模式：content 為 null/undefined 時回傳 null', async () => {
    const req = {
      getContent: vi.fn((cb?: (content: string, encoding: string) => void) => {
        cb?.(undefined as unknown as string, '')
      }),
    }
    expect(await readResponseContent(req, false)).toBeNull()
  })

  it('缺少 getContent 方法時安全回傳 null', async () => {
    expect(await readResponseContent({}, true)).toBeNull()
    expect(await readResponseContent({}, false)).toBeNull()
  })
})

describe('inferResourceType', () => {
  it('優先使用 Chrome 提供的 _resourceType 並轉小寫', () => {
    expect(inferResourceType({ _resourceType: 'XHR' })).toBe('xhr')
  })

  it('Firefox/Zen 無 _resourceType 時依 X-Requested-With 判斷 xhr', () => {
    expect(
      inferResourceType({
        request: {
          url: 'https://api.example.com/data',
          headers: [{ name: 'X-Requested-With', value: 'XMLHttpRequest' }],
        },
      })
    ).toBe('xhr')
  })

  it('依 Sec-Fetch-Dest 推斷各種資源類型', () => {
    expect(
      inferResourceType({
        request: { headers: [{ name: 'Sec-Fetch-Dest', value: 'empty' }] },
      })
    ).toBe('fetch')
    expect(
      inferResourceType({
        request: { headers: [{ name: 'sec-fetch-dest', value: 'document' }] },
      })
    ).toBe('document')
    expect(
      inferResourceType({
        request: { headers: [{ name: 'Sec-Fetch-Dest', value: 'script' }] },
      })
    ).toBe('script')
    expect(
      inferResourceType({
        request: { headers: [{ name: 'Sec-Fetch-Dest', value: 'style' }] },
      })
    ).toBe('stylesheet')
    expect(
      inferResourceType({
        request: { headers: [{ name: 'Sec-Fetch-Dest', value: 'image' }] },
      })
    ).toBe('image')
  })

  it('無 Sec-Fetch-Dest 時依 response mimeType 推斷，且 SVG 不誤判為 xml fetch', () => {
    expect(
      inferResourceType({
        response: { content: { mimeType: 'application/json; charset=utf-8' } },
      })
    ).toBe('fetch')
    expect(
      inferResourceType({
        response: { content: { mimeType: 'image/svg+xml' } },
      })
    ).toBe('image')
    expect(
      inferResourceType({
        response: { content: { mimeType: 'text/css' } },
      })
    ).toBe('stylesheet')
    expect(
      inferResourceType({
        response: { content: { mimeType: 'application/javascript' } },
      })
    ).toBe('script')
    expect(
      inferResourceType({
        response: { content: { mimeType: 'text/html; charset=utf-8' } },
      })
    ).toBe('document')
  })

  it('最後退回 URL 副檔名判斷，無特徵則回傳 other', () => {
    expect(inferResourceType({ request: { url: 'https://cdn.example.com/app.mjs?v=1' } })).toBe('script')
    expect(inferResourceType({ request: { url: 'https://cdn.example.com/logo.webp' } })).toBe('image')
    expect(inferResourceType({ request: { url: 'https://cdn.example.com/unknown' } })).toBe('other')
  })
})

describe('resolveColorScheme', () => {
  it('依 DevTools themeName 決定（Chrome default / Firefox light 皆為淺色）', () => {
    expect(resolveColorScheme('dark', false)).toBe('dark')
    expect(resolveColorScheme('default', true)).toBe('light')
    expect(resolveColorScheme('light', true)).toBe('light')
  })

  it('無 themeName 或未知值時退回系統偏好', () => {
    expect(resolveColorScheme(undefined, true)).toBe('dark')
    expect(resolveColorScheme(undefined, false)).toBe('light')
    expect(resolveColorScheme('high-contrast', true)).toBe('dark')
  })
})
