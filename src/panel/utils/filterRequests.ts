import { FilterState, NetworkRequest, SortField } from '../../types'

export interface ParsedSearchQuery {
  includes: string[]
  excludes: string[]
  /** 傳給 HighlightText 的第一個正向關鍵字 */
  highlightTerm: string
}

/**
 * 解析搜尋字串：
 * - 以空白分隔多個條件（AND 語意）
 * - 以 `-` 開頭為負向排除（例如 `api -analytics -ping`）
 */
export function parseSearchQuery(raw: string): ParsedSearchQuery {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  const includes: string[] = []
  const excludes: string[] = []

  for (const token of tokens) {
    if (token.startsWith('-') && token.length > 1) {
      excludes.push(token.slice(1).toLowerCase())
    } else if (token !== '-') {
      includes.push(token.toLowerCase())
    }
  }

  return {
    includes,
    excludes,
    highlightTerm: includes[0] ?? '',
  }
}

/**
 * 依搜尋（含負向排除）、Status、Method、ResourceType 篩選並依指定欄位排序。
 */
export function filterAndSortRequests(
  requests: NetworkRequest[],
  filter: FilterState,
  sortBy: SortField
): NetworkRequest[] {
  const { includes, excludes } = parseSearchQuery(filter.search)

  const filtered = requests.filter((req) => {
    if (includes.length > 0 || excludes.length > 0) {
      const haystack = `${req.method} ${req.url} ${req.status}`.toLowerCase()
      for (const term of includes) {
        if (!haystack.includes(term)) return false
      }
      for (const term of excludes) {
        if (haystack.includes(term)) return false
      }
    }

    if (filter.statusFilter !== 'all') {
      const statusRange = parseInt(filter.statusFilter[0], 10)
      if (Math.floor(req.status / 100) !== statusRange) {
        return false
      }
    }

    if (filter.methodFilter !== 'all' && req.method !== filter.methodFilter) {
      return false
    }

    if (filter.resourceType !== 'all') {
      const resourceType = req.resourceType?.toLowerCase() || ''
      if (filter.resourceType === 'fetch') {
        if (!['xhr', 'fetch'].includes(resourceType) && !req.mimeType.includes('json')) {
          return false
        }
      } else if (resourceType !== filter.resourceType) {
        return false
      }
    }

    return true
  })

  if (sortBy === 'order') {
    return filtered
  }

  return [...filtered].sort((a, b) => {
    if (sortBy === 'time') return b.time - a.time
    if (sortBy === 'size') return b.size - a.size
    if (sortBy === 'status') return b.status - a.status
    return 0
  })
}
