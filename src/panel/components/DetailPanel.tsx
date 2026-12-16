import { useState, useMemo, useEffect } from 'react'
import {
  X,
  Copy,
  Terminal,
  ChevronRight,
  ChevronDown,
  Search,
  ChevronsUpDown,
  ChevronsDownUp,
  Route,
  Loader2,
} from 'lucide-react'
import { NetworkRequest } from '../../types'
import {
  formatBytes,
  formatJson,
  formatTime,
  getMethodBadgeClass,
  getStatusBadgeClass,
} from '../utils/formatters'
import {
  copyToClipboard,
  formatHeaders,
  formatJsonPath,
  formatNodeValue,
  generateCurl,
} from '../utils/copyUtils'
import { MAX_HIGHLIGHT_LENGTH, tokenizeJson, JsonTokenType } from '../utils/jsonHighlight'
import HighlightText from './HighlightText'

interface DetailPanelProps {
  request: NetworkRequest
  onClose: () => void
  onNotify: (message: string, type?: 'success' | 'error') => void
}

type TabType = 'headers' | 'payload' | 'preview' | 'response'

const TABS: { key: TabType; label: string }[] = [
  { key: 'preview', label: 'Preview' },
  { key: 'response', label: 'Response' },
  { key: 'payload', label: 'Payload' },
  { key: 'headers', label: 'Headers' },
]

export default function DetailPanel({ request, onClose, onNotify }: DetailPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('preview')

  const copyText = async (text: string, label: string) => {
    try {
      await copyToClipboard(text)
      onNotify(`${label} copied!`, 'success')
    } catch (err) {
      console.error('Copy failed:', err)
      onNotify('Copy failed — check clipboard permission', 'error')
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#18181b] min-w-0">
      {/* 頂部請求摘要列 */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 border-b border-zinc-800 bg-[#1f1f23] flex-shrink-0">
        <button
          onClick={onClose}
          className="p-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors flex-shrink-0"
          title="Close detail panel (Esc)"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold leading-none flex-shrink-0 ${getMethodBadgeClass(request.method)}`}
        >
          {request.method}
        </span>

        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium leading-none tabular-nums flex-shrink-0 ${getStatusBadgeClass(request.status)}`}
        >
          {request.status || '—'}
        </span>

        <button
          onClick={() => copyText(request.url, 'URL')}
          className="flex-1 min-w-0 text-left text-xs font-mono text-zinc-300 hover:text-white truncate transition-colors"
          title={`Click to copy URL:\n${request.url}`}
        >
          {request.url}
        </button>

        <span className="hidden lg:inline text-[11px] font-mono text-zinc-500 tabular-nums flex-shrink-0">
          {formatBytes(request.size)} · {formatTime(request.time)}
        </span>

        <button
          onClick={() => copyText(generateCurl(request), 'cURL')}
          className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700/80 text-[11px] font-medium transition-colors flex-shrink-0"
          title="Copy as cURL"
        >
          <Terminal className="w-3 h-3 text-sky-400" />
          <span>cURL</span>
        </button>
      </div>

      {/* Tab 切換列 */}
      <div className="flex items-center border-b border-zinc-800 bg-[#1b1b1f] px-2 flex-shrink-0 select-none">
        {TABS.map((tab) => {
          const active = activeTab === tab.key
          const hasPayload = tab.key === 'payload' && Boolean(request.requestBody)
          return (
            <button
              key={tab.key}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 ${
                active
                  ? 'text-sky-400 border-sky-400'
                  : 'text-zinc-400 border-transparent hover:text-zinc-200'
              }`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              {hasPayload && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
            </button>
          )
        })}
      </div>

      {/* Tab 內容區 */}
      <div className="flex-1 overflow-auto min-h-0">
        {activeTab === 'headers' && <HeadersTab request={request} onCopy={copyText} />}
        {activeTab === 'payload' && (
          <CodeTab
            content={request.requestBody}
            emptyMessage="No request payload"
            label="Payload"
            onCopy={copyText}
          />
        )}
        {activeTab === 'preview' && <PreviewTab request={request} onCopy={copyText} />}
        {activeTab === 'response' && (
          <CodeTab
            content={request.responseBody}
            emptyMessage="No response body"
            label="Response"
            onCopy={copyText}
            loadable
          />
        )}
      </div>
    </div>
  )
}

/* ─── Headers Tab ─── */
function HeadersTab({
  request,
  onCopy,
}: {
  request: NetworkRequest
  onCopy: (text: string, label: string) => void
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()

  const filterHeaders = <T extends { name: string; value: string }>(list: T[]) => {
    if (!needle) return list
    return list.filter(
      (h) => h.name.toLowerCase().includes(needle) || h.value.toLowerCase().includes(needle)
    )
  }

  const respHeaders = useMemo(() => filterHeaders(request.responseHeaders), [request.responseHeaders, needle])
  const reqHeaders = useMemo(() => filterHeaders(request.requestHeaders), [request.requestHeaders, needle])

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-zinc-800/80 bg-[#1b1b1f] sticky top-0 z-10">
        <div className="relative flex-1">
          <Search className="w-3 h-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter headers…"
            className="w-full h-6 pl-7 pr-6 text-xs bg-zinc-900 text-zinc-100 placeholder:text-zinc-500 border border-zinc-800 rounded focus:outline-none focus:border-sky-500/70"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-100"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <button
          onClick={() =>
            onCopy(
              formatHeaders(request.requestHeaders) + '\n\n' + formatHeaders(request.responseHeaders),
              'All headers'
            )
          }
          className="inline-flex items-center gap-1 h-6 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] border border-zinc-700/80 flex-shrink-0"
        >
          <Copy className="w-3 h-3" />
          <span>Copy All</span>
        </button>
      </div>

      <div className="text-xs">
        <Section title="General" defaultOpen>
          <InfoRow label="Request URL" value={request.url} highlight={query} onCopy={onCopy} />
          <InfoRow label="Request Method" value={request.method} highlight={query} onCopy={onCopy} />
          <InfoRow
            label="Status Code"
            value={`${request.status} ${request.statusText}`.trim()}
            highlight={query}
            onCopy={onCopy}
          />
          {request.serverIPAddress && (
            <InfoRow label="Remote Address" value={request.serverIPAddress} highlight={query} onCopy={onCopy} />
          )}
        </Section>

        <Section
          title={`Response Headers (${respHeaders.length})`}
          defaultOpen
          onCopySection={() => onCopy(formatHeaders(respHeaders), 'Response headers')}
        >
          {respHeaders.length === 0 ? (
            <div className="text-zinc-500 py-1">No matching response headers</div>
          ) : (
            respHeaders.map((h, i) => (
              <InfoRow key={`${h.name}-${i}`} label={h.name} value={h.value} highlight={query} onCopy={onCopy} />
            ))
          )}
        </Section>

        <Section
          title={`Request Headers (${reqHeaders.length})`}
          defaultOpen
          onCopySection={() => onCopy(formatHeaders(reqHeaders), 'Request headers')}
        >
          {reqHeaders.length === 0 ? (
            <div className="text-zinc-500 py-1">No matching request headers</div>
          ) : (
            reqHeaders.map((h, i) => (
              <InfoRow key={`${h.name}-${i}`} label={h.name} value={h.value} highlight={query} onCopy={onCopy} />
            ))
          )}
        </Section>
      </div>
    </div>
  )
}

/* ─── Preview Tab (searchable collapsible JSON tree + copy value/path) ─── */
interface TreeCommand {
  mode: 'default' | 'expand' | 'collapse'
  seq: number
}

function PreviewTab({
  request,
  onCopy,
}: {
  request: NetworkRequest
  onCopy: (text: string, label: string) => void
}) {
  const [search, setSearch] = useState('')
  const [command, setCommand] = useState<TreeCommand>({ mode: 'default', seq: 0 })

  // 切換請求時重置搜尋與展開命令
  useEffect(() => {
    setSearch('')
    setCommand({ mode: 'default', seq: 0 })
  }, [request.id])

  // useMemo 必須在任何 early return 之前（Rules of Hooks）；只在 responseBody 變更時重 parse。
  const parsed = useMemo<
    | { state: 'loading' }
    | { state: 'empty' }
    | { state: 'raw' }
    | { state: 'ok'; data: unknown }
  >(() => {
    if (request.responseBody === null) return { state: 'loading' }
    if (request.responseBody === '') return { state: 'empty' }
    try {
      return { state: 'ok', data: JSON.parse(request.responseBody) }
    } catch {
      return { state: 'raw' }
    }
  }, [request.responseBody])

  if (parsed.state === 'loading') {
    return <LoadingState message="Loading response…" />
  }
  if (parsed.state === 'empty') {
    return <EmptyState message="No response data" />
  }
  if (parsed.state === 'raw') {
    return (
      <div className="p-3">
        <pre className="text-xs font-mono whitespace-pre-wrap break-all text-zinc-300 leading-5">
          {request.responseBody}
        </pre>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Preview 工具列：樹內搜尋、全部展開/收合、複製 JSON */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-zinc-800/80 bg-[#1b1b1f] sticky top-0 z-10">
        <div className="relative flex-1">
          <Search className="w-3 h-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search JSON keys or values…"
            className="w-full h-6 pl-7 pr-6 text-xs bg-zinc-900 text-zinc-100 placeholder:text-zinc-500 border border-zinc-800 rounded focus:outline-none focus:border-sky-500/70"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-100"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          onClick={() => setCommand((c) => ({ mode: 'expand', seq: c.seq + 1 }))}
          className="inline-flex items-center gap-1 h-6 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] border border-zinc-700/80"
          title="Expand all nodes"
        >
          <ChevronsUpDown className="w-3 h-3" />
          <span className="hidden sm:inline">Expand</span>
        </button>

        <button
          onClick={() => setCommand((c) => ({ mode: 'collapse', seq: c.seq + 1 }))}
          className="inline-flex items-center gap-1 h-6 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] border border-zinc-700/80"
          title="Collapse to top level"
        >
          <ChevronsDownUp className="w-3 h-3" />
          <span className="hidden sm:inline">Collapse</span>
        </button>

        <button
          onClick={() => onCopy(formatJson(request.responseBody), 'JSON response')}
          className="inline-flex items-center gap-1 h-6 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] border border-zinc-700/80"
          title="Copy formatted JSON"
        >
          <Copy className="w-3 h-3 text-emerald-400" />
          <span>Copy</span>
        </button>
      </div>

      <div className="p-3 text-xs font-mono leading-5">
        <JsonTree
          key={request.id}
          data={parsed.data}
          level={0}
          path={[]}
          search={search.trim()}
          command={command}
          onCopy={onCopy}
        />
      </div>
    </div>
  )
}

/* ─── Code Tab (syntax-highlighted formatted JSON + Copy Pretty / Raw) ─── */
const TOKEN_COLOR: Record<JsonTokenType, string> = {
  key: 'text-violet-300',
  string: 'text-amber-200',
  number: 'text-emerald-300',
  boolean: 'text-sky-400',
  null: 'text-zinc-500',
  punct: 'text-zinc-400',
}

function CodeTab({
  content,
  emptyMessage,
  label,
  onCopy,
  loadable,
}: {
  content: string | null
  emptyMessage: string
  label: string
  onCopy: (text: string, label: string) => void
  loadable?: boolean
}) {
  const { formatted, isJson } = useMemo(() => {
    if (!content) return { formatted: '', isJson: false }
    try {
      return { formatted: JSON.stringify(JSON.parse(content), null, 2), isJson: true }
    } catch {
      return { formatted: content, isJson: false }
    }
  }, [content])

  const tokens = useMemo(() => {
    if (!isJson || formatted.length > MAX_HIGHLIGHT_LENGTH) return null
    return tokenizeJson(formatted)
  }, [formatted, isJson])

  // 懶載入內容（response body）尚未載入時 content 為 null → 顯示 loading 而非假空狀態
  if (content === null && loadable) {
    return <LoadingState message="Loading response…" />
  }
  if (!content) {
    return <EmptyState message={emptyMessage} />
  }

  const lineCount = formatted.split('\n').length

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-zinc-800/80 bg-[#1b1b1f] sticky top-0 z-10 text-[11px] text-zinc-400">
        <span className="font-mono tabular-nums">
          {formatBytes(content.length)} · {lineCount} lines{isJson ? ' · JSON' : ''}
        </span>
        <div className="flex items-center gap-1.5">
          {isJson && (
            <button
              onClick={() => onCopy(content, `Raw ${label.toLowerCase()}`)}
              className="inline-flex items-center gap-1 h-6 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700/80"
              title="Copy compact raw text"
            >
              <Copy className="w-3 h-3" />
              <span>Copy Raw</span>
            </button>
          )}
          <button
            onClick={() => onCopy(formatted, label)}
            className="inline-flex items-center gap-1 h-6 px-2 rounded bg-sky-600/90 hover:bg-sky-500 text-white font-medium"
            title="Copy formatted content"
          >
            <Copy className="w-3 h-3" />
            <span>{isJson ? 'Copy Pretty' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <pre className="p-3 text-xs font-mono whitespace-pre-wrap break-all text-zinc-200 leading-5 select-text">
        {tokens
          ? tokens.map((tok, i) => (
              <span key={i} className={TOKEN_COLOR[tok.type]}>
                {tok.text}
              </span>
            ))
          : formatted}
      </pre>
    </div>
  )
}

/* ─── Collapsible JSON Tree ─── */
const BREADTH_LIMIT = 100

function subtreeMatches(data: unknown, keyName: string | undefined, needle: string, depth = 0): boolean {
  if (!needle) return true
  if (keyName !== undefined && keyName.toLowerCase().includes(needle)) return true
  if (data === null) return 'null'.includes(needle)
  if (typeof data !== 'object') return String(data).toLowerCase().includes(needle)
  if (depth > 8) return false
  if (Array.isArray(data)) {
    const limit = Math.min(data.length, 200)
    for (let i = 0; i < limit; i++) {
      if (subtreeMatches(data[i], String(i), needle, depth + 1)) return true
    }
    return false
  }
  const entries = Object.entries(data as Record<string, unknown>)
  const limit = Math.min(entries.length, 200)
  for (let i = 0; i < limit; i++) {
    if (subtreeMatches(entries[i][1], entries[i][0], needle, depth + 1)) return true
  }
  return false
}

function NodeActions({
  data,
  path,
  onCopy,
}: {
  data: unknown
  path: (string | number)[]
  onCopy: (text: string, label: string) => void
}) {
  const pathStr = formatJsonPath(path)
  return (
    <span className="inline-flex items-center gap-0.5 ml-2 opacity-0 group-hover/node:opacity-100 transition-opacity align-middle">
      <button
        onClick={(e) => {
          e.stopPropagation()
          onCopy(formatNodeValue(data), 'Value')
        }}
        className="p-0.5 rounded text-zinc-500 hover:text-emerald-300 hover:bg-zinc-800"
        title="Copy value"
      >
        <Copy className="w-3 h-3" />
      </button>
      {path.length > 0 && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onCopy(pathStr, 'Path')
          }}
          className="p-0.5 rounded text-zinc-500 hover:text-sky-300 hover:bg-zinc-800"
          title={`Copy path: ${pathStr}`}
        >
          <Route className="w-3 h-3" />
        </button>
      )}
    </span>
  )
}

function JsonTree({
  data,
  level,
  keyName,
  path,
  search,
  command,
  onCopy,
}: {
  data: unknown
  level: number
  keyName?: string
  path: (string | number)[]
  search: string
  command: TreeCommand
  onCopy: (text: string, label: string) => void
}) {
  const [collapsed, setCollapsed] = useState(level > 1)
  // 廣度截斷：大陣列/大物件只先渲染前 N 筆，避免一次掛載海量 DOM 造成凍結
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (command.seq === 0) return
    if (command.mode === 'expand') setCollapsed(false)
    if (command.mode === 'collapse') setCollapsed(level > 0)
  }, [command, level])

  const needle = search.toLowerCase()
  const forceOpen = Boolean(needle) && subtreeMatches(data, keyName, needle)
  const isCollapsed = forceOpen ? false : collapsed
  const indent = level * 14

  const renderKey = () =>
    keyName !== undefined ? (
      <>
        <span className="text-violet-300">
          <HighlightText text={keyName} highlight={search} />
        </span>
        <span className="text-zinc-500 mr-1.5">:</span>
      </>
    ) : null

  if (data === null || typeof data === 'boolean' || typeof data === 'number' || typeof data === 'string') {
    let valueNode: React.ReactNode
    if (data === null) {
      valueNode = <span className="text-zinc-500">null</span>
    } else if (typeof data === 'boolean') {
      valueNode = <span className="text-sky-400">{String(data)}</span>
    } else if (typeof data === 'number') {
      valueNode = (
        <span className="text-emerald-300">
          <HighlightText text={String(data)} highlight={search} />
        </span>
      )
    } else {
      valueNode = (
        <span className="text-amber-200 break-all">
          &quot;<HighlightText text={data} highlight={search} />&quot;
        </span>
      )
    }

    return (
      <div style={{ paddingLeft: indent }} className="group/node hover:bg-zinc-800/40 rounded px-1 -mx-1">
        {renderKey()}
        {valueNode}
        <NodeActions data={data} path={path} onCopy={onCopy} />
      </div>
    )
  }

  if (Array.isArray(data)) {
    if (data.length === 0) {
      return (
        <div style={{ paddingLeft: indent }} className="group/node hover:bg-zinc-800/40 rounded px-1 -mx-1">
          {renderKey()}
          <span className="text-zinc-500">[]</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
      )
    }

    const shown = showAll ? data : data.slice(0, BREADTH_LIMIT)
    return (
      <div style={{ paddingLeft: indent }}>
        <div
          className="group/node hover:bg-zinc-800/40 rounded px-1 -mx-1 cursor-pointer select-none inline-flex items-center"
          onClick={() => setCollapsed(!isCollapsed)}
        >
          {isCollapsed ? (
            <ChevronRight className="w-3 h-3 text-zinc-500 mr-0.5 flex-shrink-0" />
          ) : (
            <ChevronDown className="w-3 h-3 text-zinc-500 mr-0.5 flex-shrink-0" />
          )}
          {renderKey()}
          <span className="text-zinc-500">Array({data.length})</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
        {!isCollapsed && (
          <div>
            {shown.map((item, i) => (
              <JsonTree
                key={i}
                data={item}
                level={level + 1}
                keyName={String(i)}
                path={[...path, i]}
                search={search}
                command={command}
                onCopy={onCopy}
              />
            ))}
            {data.length > BREADTH_LIMIT && !showAll && (
              <button
                style={{ paddingLeft: (level + 1) * 14 }}
                className="block text-sky-400 hover:text-sky-300 text-xs py-0.5"
                onClick={() => setShowAll(true)}
              >
                … 顯示其餘 {data.length - BREADTH_LIMIT} 筆
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  if (typeof data === 'object') {
    const entries = Object.entries(data as Record<string, unknown>)
    if (entries.length === 0) {
      return (
        <div style={{ paddingLeft: indent }} className="group/node hover:bg-zinc-800/40 rounded px-1 -mx-1">
          {renderKey()}
          <span className="text-zinc-500">{'{}'}</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
      )
    }

    const shownEntries = showAll ? entries : entries.slice(0, BREADTH_LIMIT)
    return (
      <div style={{ paddingLeft: indent }}>
        <div
          className="group/node hover:bg-zinc-800/40 rounded px-1 -mx-1 cursor-pointer select-none inline-flex items-center"
          onClick={() => setCollapsed(!isCollapsed)}
        >
          {isCollapsed ? (
            <ChevronRight className="w-3 h-3 text-zinc-500 mr-0.5 flex-shrink-0" />
          ) : (
            <ChevronDown className="w-3 h-3 text-zinc-500 mr-0.5 flex-shrink-0" />
          )}
          {renderKey()}
          <span className="text-zinc-500">{isCollapsed ? `{… ${entries.length}}` : '{'}</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
        {!isCollapsed && (
          <div>
            {shownEntries.map(([k, v]) => (
              <JsonTree
                key={k}
                data={v}
                level={level + 1}
                keyName={k}
                path={[...path, k]}
                search={search}
                command={command}
                onCopy={onCopy}
              />
            ))}
            {entries.length > BREADTH_LIMIT && !showAll && (
              <button
                style={{ paddingLeft: (level + 1) * 14 }}
                className="block text-sky-400 hover:text-sky-300 text-xs py-0.5"
                onClick={() => setShowAll(true)}
              >
                … 顯示其餘 {entries.length - BREADTH_LIMIT} 個鍵
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ paddingLeft: indent }} className="group/node hover:bg-zinc-800/40 rounded px-1 -mx-1">
      {renderKey()}
      <span className="text-zinc-300">{String(data)}</span>
      <NodeActions data={data} path={path} onCopy={onCopy} />
    </div>
  )
}

/* ─── Shared Components ─── */
function Section({
  title,
  defaultOpen = false,
  onCopySection,
  children,
}: {
  title: string
  defaultOpen?: boolean
  onCopySection?: () => void
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="border-b border-zinc-800/80">
      <div className="flex items-center justify-between pr-2 hover:bg-zinc-800/40 transition-colors">
        <button
          className="flex-1 flex items-center gap-1.5 px-3 py-2 text-left"
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
          )}
          <span className="font-semibold text-zinc-200">{title}</span>
        </button>
        {onCopySection && (
          <button
            onClick={onCopySection}
            className="p-1 rounded text-zinc-500 hover:text-zinc-200 hover:bg-zinc-700/80 transition-colors"
            title={`Copy ${title}`}
          >
            <Copy className="w-3 h-3" />
          </button>
        )}
      </div>
      {open && <div className="px-3 pb-2">{children}</div>}
    </div>
  )
}

function InfoRow({
  label,
  value,
  highlight,
  onCopy,
}: {
  label: string
  value: string
  highlight: string
  onCopy: (text: string, label: string) => void
}) {
  return (
    <div className="group/row flex items-start py-0.5 px-1 -mx-1 gap-2 leading-5 rounded hover:bg-zinc-800/40">
      <span className="text-zinc-400 font-medium flex-shrink-0">
        <HighlightText text={label} highlight={highlight} />:
      </span>
      <span className="text-zinc-200 font-mono break-all min-w-0 flex-1 select-text">
        <HighlightText text={value} highlight={highlight} />
      </span>
      <button
        onClick={() => onCopy(value, label)}
        className="opacity-0 group-hover/row:opacity-100 p-0.5 rounded text-zinc-500 hover:text-sky-300 hover:bg-zinc-700/80 flex-shrink-0 transition-opacity"
        title={`Copy ${label}`}
      >
        <Copy className="w-3 h-3" />
      </button>
    </div>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center h-36 text-zinc-500 text-xs">{message}</div>
  )
}

function LoadingState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center h-36 text-zinc-400 text-xs gap-2">
      <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
      <span>{message}</span>
    </div>
  )
}
