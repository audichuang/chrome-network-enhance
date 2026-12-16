import { describe, it, expect } from 'vitest'
import { formatBytes, formatTime, formatJson, extractName, extractPath, extractDomain } from './formatters'

describe('formatBytes', () => {
  it('安全處理 0、負數（Firefox 快取 -1）與非有限數值', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(-1)).toBe('0 B')
    expect(formatBytes(Number.NaN)).toBe('0 B')
  })

  it('正確轉換常見大小單位', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(1024 * 1024 * 2)).toBe('2 MB')
  })
})

describe('formatTime', () => {
  it('安全處理邊界值與常見毫秒/秒格式', () => {
    expect(formatTime(-5)).toBe('0 ms')
    expect(formatTime(0.4)).toBe('<1 ms')
    expect(formatTime(245.6)).toBe('246 ms')
    expect(formatTime(1500)).toBe('1.50 s')
  })
})

describe('formatJson', () => {
  it('格式化合法 JSON，無效字串原樣回傳，null 回空字串', () => {
    expect(formatJson('{"a":1}')).toBe('{\n  "a": 1\n}')
    expect(formatJson('plain text')).toBe('plain text')
    expect(formatJson(null)).toBe('')
  })
})

describe('URL 擷取工具', () => {
  it('正確擷取 domain、path 與 name', () => {
    const url = 'https://api.example.com/v1/users/42?expand=roles'
    expect(extractDomain(url)).toBe('api.example.com')
    expect(extractPath(url)).toBe('/v1/users/42?expand=roles')
    expect(extractName(url)).toBe('42')
    expect(extractName('https://api.example.com/')).toBe('/')
  })
})
