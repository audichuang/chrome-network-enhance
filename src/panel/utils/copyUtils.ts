import { NetworkRequest, Header } from '../../types'
import { formatJson } from './formatters'

/**
 * 以 POSIX shell 單引號安全包裹字串。
 * 單引號字串內反斜線無逃逸作用，因此遇到 ' 要先關閉引號、插入逃逸的 '\''、再重啟引號。
 * 例：O'Brien → 'O'\''Brien'
 */
function shQuote(s: string): string {
  return "'" + s.replace(/'/g, "'\\''") + "'"
}

export function generateCurl(request: NetworkRequest): string {
  const parts = [`curl ${shQuote(request.url)}`]

  parts.push(`-X ${request.method}`)

  request.requestHeaders.forEach((header) => {
    if (header.name.toLowerCase() !== 'content-length') {
      parts.push(`-H ${shQuote(`${header.name}: ${header.value}`)}`)
    }
  })

  if (request.requestBody) {
    parts.push(`--data-raw ${shQuote(request.requestBody)}`)
  }

  return parts.join(' \\\n  ')
}

/**
 * 產出單筆或多筆請求的 cURL 腳本：
 * - 單筆直接回傳純 cURL 指令
 * - 多筆為每條加上 `# N. METHOD /path (status)` 註解並以空行分隔，可直接貼進終端或 AI 對話
 */
export function generateAllCurls(requests: NetworkRequest[]): string {
  if (requests.length === 0) return ''
  if (requests.length === 1) return generateCurl(requests[0])

  return requests
    .map((req, index) => {
      const statusPart = req.status ? ` (${req.status})` : ''
      return `# ${index + 1}. ${req.method} ${getUrlPath(req.url)}${statusPart}\n${generateCurl(req)}`
    })
    .join('\n\n')
}

export function generatePostmanCollection(requests: NetworkRequest[]): string {
  const collection = {
    info: {
      name: 'Exported from Network Enhance',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: requests.map((req) => {
      let protocol = 'http'
      let host: string[] = []
      let path: string[] = []
      let query: { key: string; value: string }[] = []

      try {
        const parsedUrl = new URL(req.url)
        protocol = parsedUrl.protocol.replace(':', '')
        host = parsedUrl.hostname.split('.')
        path = parsedUrl.pathname.split('/').filter(Boolean)
        query = Array.from(parsedUrl.searchParams.entries()).map(([key, value]) => ({
          key,
          value,
        }))
      } catch {
        // 安全退回 (fallback)：處理非標準或不合規的 URL
        protocol = 'http'
        host = ['unknown']
        path = [req.url]
        query = []
      }

      return {
        name: getUrlPath(req.url),
        request: {
          method: req.method,
          header: req.requestHeaders
            .filter((h) => !['host', 'content-length'].includes(h.name.toLowerCase()))
            .map((h) => ({ key: h.name, value: h.value })),
          url: {
            raw: req.url,
            protocol,
            host,
            path,
            query,
          },
          body: req.requestBody
            ? {
                mode: 'raw',
                raw: req.requestBody,
                options: { raw: { language: 'json' } },
              }
            : undefined,
        },
        response: [],
      }
    }),
  }

  return JSON.stringify(collection, null, 2)
}

export function generateMarkdownTable(requests: NetworkRequest[]): string {
  const sections: string[] = []

  requests.forEach((req, index) => {
    const section = [
      `## ${index + 1}. ${req.method} ${getUrlPath(req.url)}`,
      '',
      `**URL:** \`${req.url}\``,
      '',
      `**Status:** ${req.status} ${req.statusText}`,
      '',
      '### cURL',
      '```bash',
      generateCurl(req),
      '```',
      '',
      '### Response',
      '```json',
      req.responseBody ? formatJson(req.responseBody) : '(empty)',
      '```',
      '',
      '---',
      '',
    ]
    sections.push(section.join('\n'))
  })

  return sections.join('\n')
}

export function generateMockoonEnvironment(requests: NetworkRequest[]): string {
  // 將相同 path + method 的請求合併為同一 route 的多個 responses
  const routeMap = new Map<string, { method: string; endpoint: string; responses: NetworkRequest[] }>()

  requests.forEach((req) => {
    const endpoint = getUrlPath(req.url).replace(/^\//, '') // Mockoon endpoint 不含前導斜線
    const key = `${req.method}:${endpoint}`
    if (!routeMap.has(key)) {
      routeMap.set(key, { method: req.method, endpoint, responses: [] })
    }
    routeMap.get(key)!.responses.push(req)
  })

  const routes = Array.from(routeMap.values()).map((route) => ({
    uuid: crypto.randomUUID(),
    documentation: `${route.method} /${route.endpoint}`,
    method: route.method.toLowerCase(),
    endpoint: route.endpoint,
    type: 'http',
    responses: route.responses.map((req) => ({
      uuid: crypto.randomUUID(),
      body: req.responseBody || '',
      latency: 0,
      statusCode: req.status,
      label: `${req.status} ${req.statusText}`,
      headers: req.responseHeaders
        .filter((h) => !['transfer-encoding', 'content-encoding', 'content-length'].includes(h.name.toLowerCase()))
        .map((h) => ({ key: h.name, value: h.value })),
      rules: [],
      sendFile: false,
      filePath: '',
    })),
    enabled: true,
    randomResponse: false,
    sequentialResponse: false,
    alwaysFakeResponses: false,
    callbacks: [],
  }))

  const environment = {
    uuid: crypto.randomUUID(),
    name: 'Exported from Network Enhance',
    endpointPrefix: '',
    port: 3000,
    hostname: '0.0.0.0',
    tlsOptions: {
      enabled: false,
      key: '',
      cert: '',
      pfx: '',
      passphrase: '',
    },
    cors: {
      enabled: true,
      origin: '*',
      headers: 'Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With',
      credentials: true,
      methods: 'GET,PUT,POST,DELETE,HEAD,PATCH,OPTIONS',
    },
    headers: [
      { key: 'Content-Type', value: 'application/json' },
    ],
    proxyMode: false,
    proxyHost: '',
    proxyRemovePrefix: false,
    routes,
    data: [],
    callbacks: [],
    rootChildren: routes.map((r) => ({ type: 'route' as const, uuid: r.uuid })),
    variables: [],
    secrets: [],
    settings: {
      logTransaction: false,
      enableAdminApi: false,
      adminApiPort: 6000,
    },
  }

  return JSON.stringify(environment, null, 2)
}

export function formatHeaders(headers: Header[]): string {
  return headers.map((h) => `${h.name}: ${h.value}`).join('\n')
}

export function formatResponsesAsJson(requests: NetworkRequest[]): string {
  if (requests.length === 1) {
    const body = requests[0].responseBody
    return body ? formatJson(body) : ''
  }

  const responses = requests.map((req) => ({
    url: req.url,
    method: req.method,
    status: req.status,
    response: tryParseJson(req.responseBody),
  }))

  return JSON.stringify(responses, null, 2)
}

/**
 * 將路徑片段組合成標準點/括號記法（如 `data.items[0].name` 或 `meta["x-id"]`）
 */
export function formatJsonPath(segments: (string | number)[]): string {
  if (segments.length === 0) return '$'
  return segments
    .map((seg, idx) => {
      if (typeof seg === 'number') return `[${seg}]`
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(seg)) {
        return idx === 0 ? seg : `.${seg}`
      }
      return `[${JSON.stringify(seg)}]`
    })
    .join('')
}

/**
 * 格式化單一 JSON 節點的值以供複製（字串不額外包引號，物件/陣列縮排格式化）
 */
export function formatNodeValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (value === null) return 'null'
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}

/**
 * 觸發瀏覽器下載文字檔案（用於匯出 Postman / Mockoon / Markdown / cURL 腳本）
 */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'application/json;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * 產出 API Mock 匯入用的結構化 JSON
 * 通用格式，不假設 any 其它 request/response 結構
 */
export function generateApiMockExport(requests: NetworkRequest[]): string {
  const items = requests.map((req) => ({
    url: req.url,
    method: req.method,
    status: req.status,
    requestBody: tryParseJson(req.requestBody),
    responseBody: tryParseJson(req.responseBody),
  }))

  return JSON.stringify(items, null, 2)
}

function getUrlPath(url: string): string {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}

function tryParseJson(str: string | null): unknown {
  if (!str) return null
  try {
    return JSON.parse(str)
  } catch {
    return str
  }
}

export async function copyToClipboard(text: string): Promise<void> {
  // 方法 1: 使用 Clipboard API (現代瀏覽器)
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch (e) {
      console.warn('Clipboard API failed, trying fallback:', e)
    }
  }

  // 方法 2: 使用 document.execCommand (fallback)
  const textArea = document.createElement('textarea')
  textArea.value = text
  textArea.style.position = 'fixed'
  textArea.style.left = '-9999px'
  textArea.style.top = '-9999px'
  document.body.appendChild(textArea)
  textArea.focus()
  textArea.select()

  try {
    // execCommand 失敗時常回傳 false 而非拋例外（如失焦情境），
    // 必須檢查回傳值，否則「假成功」會誤顯示成功提示。
    const ok = document.execCommand('copy')
    if (!ok) {
      throw new Error('execCommand("copy") returned false')
    }
  } catch (e) {
    console.error('Copy failed:', e)
    throw e
  } finally {
    document.body.removeChild(textArea)
  }
}
