import { describe, it, expect } from 'vitest'
import { tokenizeJson } from './jsonHighlight'

describe('tokenizeJson', () => {
  it('正確分類 key、string、number、boolean、null 與 punct 且完整還原原字串', () => {
    const input = JSON.stringify(
      {
        id: 42,
        name: 'Alice "A"',
        active: true,
        deletedAt: null,
        ratio: -3.14,
      },
      null,
      2
    )

    const tokens = tokenizeJson(input)
    expect(tokens.map((t) => t.text).join('')).toBe(input)
    expect(tokens.some((t) => t.type === 'key' && t.text === '"id"')).toBe(true)
    expect(tokens.some((t) => t.type === 'number' && t.text === '42')).toBe(true)
    expect(tokens.some((t) => t.type === 'number' && t.text === '-3.14')).toBe(true)
    expect(tokens.some((t) => t.type === 'string' && t.text === '"Alice \\"A\\""')).toBe(true)
    expect(tokens.some((t) => t.type === 'boolean' && t.text === 'true')).toBe(true)
    expect(tokens.some((t) => t.type === 'null' && t.text === 'null')).toBe(true)
  })
})
