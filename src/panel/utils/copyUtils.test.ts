import { describe, it, expect } from 'vitest'
import {
  generateCurl,
  generateAllCurls,
  generatePostmanCollection,
  generateMockoonEnvironment,
  generateApiMockExport,
  generateMarkdownTable,
  formatResponsesAsJson,
  formatJsonPath,
  formatNodeValue,
} from './copyUtils'
import { NetworkRequest } from '../../types'

function makeRequest(overrides: Partial<NetworkRequest> = {}): NetworkRequest {
  return {
    id: 'req-1',
    url: 'https://api.example.com/users',
    method: 'GET',
    status: 200,
    statusText: 'OK',
    time: 0,
    size: 0,
    mimeType: 'application/json',
    resourceType: 'fetch',
    requestHeaders: [],
    responseHeaders: [],
    requestBody: null,
    responseBody: null,
    startedDateTime: '',
    ...overrides,
  }
}

describe('generateCurl', () => {
  it('用 POSIX 安全序列逃逸 header value 中的單引號', () => {
    const req = makeRequest({
      requestHeaders: [{ name: 'X-Owner', value: "O'Brien" }],
    })
    const curl = generateCurl(req)

    // POSIX 單引號字串內反斜線無逃逸作用，正確逃逸序列是 '\''
    expect(curl).toContain("-H 'X-Owner: O'\\''Brien'")
    // 不應使用無效的反斜線逃逸（貼到 shell 會語法錯誤）
    expect(curl).not.toContain("O\\'Brien")
  })

  it('逃逸 URL 中的單引號', () => {
    const req = makeRequest({ url: "https://x.com/a'b" })
    const curl = generateCurl(req)
    expect(curl).toContain("curl 'https://x.com/a'\\''b'")
  })

  it('逃逸 request body 中的單引號', () => {
    const req = makeRequest({ method: 'POST', requestBody: `{"name":"O'Brien"}` })
    const curl = generateCurl(req)
    expect(curl).toContain(`--data-raw '{"name":"O'\\''Brien"}'`)
  })

  it('過濾 content-length header、保留其他 header', () => {
    const req = makeRequest({
      requestHeaders: [
        { name: 'Content-Length', value: '42' },
        { name: 'Authorization', value: 'Bearer xyz' },
      ],
    })
    const curl = generateCurl(req)
    expect(curl).not.toContain('Content-Length')
    expect(curl).toContain("-H 'Authorization: Bearer xyz'")
  })

  it('無 request body 時不產生 --data-raw', () => {
    const curl = generateCurl(makeRequest({ requestBody: null }))
    expect(curl).not.toContain('--data-raw')
  })

  it('包含 -X 方法與基本格式', () => {
    const curl = generateCurl(makeRequest({ method: 'DELETE', url: 'https://x.com/a' }))
    expect(curl).toContain("curl 'https://x.com/a'")
    expect(curl).toContain('-X DELETE')
  })
})

describe('generatePostmanCollection', () => {
  it('正確解析 query 並過濾 host 與 content-length header', () => {
    const req = makeRequest({
      url: 'https://api.example.com/v1/items?page=2',
      method: 'POST',
      requestHeaders: [
        { name: 'Host', value: 'api.example.com' },
        { name: 'Content-Length', value: '12' },
        { name: 'Accept', value: 'application/json' },
      ],
      requestBody: '{"k":"v"}',
    })
    const parsed = JSON.parse(generatePostmanCollection([req]))
    expect(parsed.item).toHaveLength(1)
    expect(parsed.item[0].request.url.query).toEqual([{ key: 'page', value: '2' }])
    expect(parsed.item[0].request.header).toEqual([{ key: 'Accept', value: 'application/json' }])
    expect(parsed.item[0].request.body.raw).toBe('{"k":"v"}')
  })

  it('非標準 URL 不拋錯並退回安全結構', () => {
    const parsed = JSON.parse(generatePostmanCollection([makeRequest({ url: 'not a url' })]))
    expect(parsed.item[0].request.url.host).toEqual(['unknown'])
  })
})

describe('generateMockoonEnvironment', () => {
  it('合併相同 method + endpoint 的多個回應並過濾編碼 header', () => {
    const reqs = [
      makeRequest({
        id: 'req-1',
        url: 'https://api.example.com/v1/users',
        status: 200,
        responseBody: '{"ok":true}',
        responseHeaders: [
          { name: 'Content-Encoding', value: 'gzip' },
          { name: 'X-Custom', value: '1' },
        ],
      }),
      makeRequest({
        id: 'req-2',
        url: 'https://api.example.com/v1/users?page=2',
        status: 404,
        statusText: 'Not Found',
        responseBody: '{"error":"missing"}',
      }),
    ]
    const env = JSON.parse(generateMockoonEnvironment(reqs))
    expect(env.routes).toHaveLength(1)
    expect(env.routes[0].endpoint).toBe('v1/users')
    expect(env.routes[0].responses).toHaveLength(2)
    expect(env.routes[0].responses[0].headers).toEqual([{ key: 'X-Custom', value: '1' }])
  })
})

describe('generateApiMockExport & generateMarkdownTable', () => {
  it('API Mock 匯出自動解析 JSON 並保留非 JSON 原字串', () => {
    const items = JSON.parse(
      generateApiMockExport([
        makeRequest({ requestBody: '{"a":1}', responseBody: 'plain-text' }),
      ])
    )
    expect(items[0].requestBody).toEqual({ a: 1 })
    expect(items[0].responseBody).toBe('plain-text')
  })

  it('Markdown 匯出包含 cURL 與格式化 Response', () => {
    const md = generateMarkdownTable([makeRequest({ responseBody: '{"ok":1}' })])
    expect(md).toContain('### cURL')
    expect(md).toContain('### Response')
    expect(md).toContain('"ok": 1')
  })

  it('一次匯出多筆請求（GET/POST/DELETE）的完整 cURL + 格式化 Response', () => {
    const md = generateMarkdownTable([
      makeRequest({
        id: 'req-1',
        method: 'GET',
        url: 'https://api.example.com/v2/users',
        status: 200,
        statusText: 'OK',
        requestHeaders: [{ name: 'Authorization', value: 'Bearer token-1' }],
        responseBody: '{"total":2}',
      }),
      makeRequest({
        id: 'req-2',
        method: 'POST',
        url: 'https://api.example.com/v2/orders',
        status: 201,
        statusText: 'Created',
        requestBody: '{"sku":"SN-1"}',
        responseBody: '{"orderId":"ORD-1"}',
      }),
      makeRequest({
        id: 'req-3',
        method: 'DELETE',
        url: 'https://api.example.com/v2/sessions/current',
        status: 404,
        statusText: 'Not Found',
        responseBody: '{"error":"NOT_FOUND"}',
      }),
    ])

    expect(md).toContain('## 1. GET /v2/users')
    expect(md).toContain("## 2. POST /v2/orders")
    expect(md).toContain('## 3. DELETE /v2/sessions/current')
    expect(md).toContain("-H 'Authorization: Bearer token-1'")
    expect(md).toContain(`--data-raw '{"sku":"SN-1"}'`)
    expect(md).toContain('"orderId": "ORD-1"')
    expect(md).toContain('"error": "NOT_FOUND"')
  })
})

describe('generateAllCurls', () => {
  it('空陣列回傳空字串，單筆不加註解前綴', () => {
    expect(generateAllCurls([])).toBe('')
    const single = generateAllCurls([makeRequest({ method: 'GET', url: 'https://api.example.com/a' })])
    expect(single.startsWith("curl 'https://api.example.com/a'")).toBe(true)
    expect(single).not.toContain('# 1.')
  })

  it('多筆時加上編號註解並以空行分隔', () => {
    const output = generateAllCurls([
      makeRequest({ id: '1', method: 'GET', url: 'https://api.example.com/users', status: 200 }),
      makeRequest({ id: '2', method: 'POST', url: 'https://api.example.com/orders', status: 201 }),
    ])
    expect(output).toContain('# 1. GET /users (200)\ncurl ')
    expect(output).toContain('\n\n# 2. POST /orders (201)\ncurl ')
  })
})

describe('formatResponsesAsJson & JSON 節點複製輔助', () => {
  it('單筆回傳格式化 JSON，多筆包裝為陣列', () => {
    expect(formatResponsesAsJson([makeRequest({ responseBody: '{"a":1}' })])).toBe('{\n  "a": 1\n}')
    const multi = JSON.parse(
      formatResponsesAsJson([
        makeRequest({ id: '1', responseBody: '{"a":1}' }),
        makeRequest({ id: '2', responseBody: '{"b":2}' }),
      ])
    )
    expect(multi).toHaveLength(2)
    expect(multi[1].response).toEqual({ b: 2 })
  })

  it('formatJsonPath 正確處理標準 key、陣列索引與含特殊字元 key', () => {
    expect(formatJsonPath([])).toBe('$')
    expect(formatJsonPath(['data', 'items', 0, 'name'])).toBe('data.items[0].name')
    expect(formatJsonPath(['headers', 'content-type'])).toBe('headers["content-type"]')
  })

  it('formatNodeValue 字串去引號、物件格式化', () => {
    expect(formatNodeValue('hello')).toBe('hello')
    expect(formatNodeValue(null)).toBe('null')
    expect(formatNodeValue({ a: 1 })).toBe('{\n  "a": 1\n}')
  })
})
