export type JsonTokenType = 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct'

export interface JsonToken {
  type: JsonTokenType
  text: string
}

/** 超過此長度改以純文字渲染，避免超大 JSON 語法剖析阻塞主線程 */
export const MAX_HIGHLIGHT_LENGTH = 150_000

const JSON_TOKEN_REGEX =
  /("(?:\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false)\b|\bnull\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g

/**
 * 將格式化後的 JSON 字串拆成語法高亮 token 陣列（零外部依賴）。
 */
export function tokenizeJson(formattedJson: string): JsonToken[] {
  const tokens: JsonToken[] = []
  let lastIndex = 0
  JSON_TOKEN_REGEX.lastIndex = 0

  let match: RegExpExecArray | null
  while ((match = JSON_TOKEN_REGEX.exec(formattedJson)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'punct', text: formattedJson.slice(lastIndex, match.index) })
    }

    const token = match[0]
    if (token.startsWith('"')) {
      if (token.endsWith(':')) {
        // 把尾端的 `:` 與空白拆回 punct，只替 key 本身上色
        const colonIdx = token.lastIndexOf(':')
        tokens.push({ type: 'key', text: token.slice(0, colonIdx) })
        tokens.push({ type: 'punct', text: token.slice(colonIdx) })
      } else {
        tokens.push({ type: 'string', text: token })
      }
    } else if (token === 'true' || token === 'false') {
      tokens.push({ type: 'boolean', text: token })
    } else if (token === 'null') {
      tokens.push({ type: 'null', text: token })
    } else {
      tokens.push({ type: 'number', text: token })
    }

    lastIndex = JSON_TOKEN_REGEX.lastIndex
  }

  if (lastIndex < formattedJson.length) {
    tokens.push({ type: 'punct', text: formattedJson.slice(lastIndex) })
  }

  return tokens
}
