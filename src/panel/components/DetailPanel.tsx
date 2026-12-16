import { useState, useMemo, useEffect } from 'react'
import {
  X,
  Copy,
  Terminal,
  Braces,
  FileCode2,
  ChevronRight,
  ChevronDown,
  Search,
  ChevronsUpDown,
  ChevronsDownUp,
  Route,
  Loader2,
  Maximize2,
  Minimize2,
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
  generateMarkdownTable,
} from '../utils/copyUtils'
import { MAX_HIGHLIGHT_LENGTH, tokenizeJson, JsonTokenType } from '../utils/jsonHighlight'
import HighlightText from './HighlightText'

interface DetailPanelProps {
  request: NetworkRequest
  isMaximized: boolean
  onToggleMaximize: () => void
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

export default function DetailPanel({
  request,
  isMaximized,
  onToggleMaximize,
  onClose,
  onNotify,
}: DetailPanelProps) {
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
    <div className="flex flex-col h-full bg-[#0d1117] min-w-0">
      {/* 頂部請求摘要卡片 */}
      <div className="flex flex-col gap-2 px-3 py-2.5 border-b border-[#30363d] bg-[#161b22] flex-shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold leading-none ${getMethodBadgeClass(request.method)}`}
          >
            {request.method}
          </span>

          <span
            className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold leading-none tabular-nums ${getStatusBadgeClass(request.status)}`}
          >
            {request.status || '—'} {request.statusText}
          </span>

          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {formatBytes(request.size)} · {formatTime(request.time)}
          </span>

          {/* 一鍵快速複製區 */}
          <div className="ml-auto flex items-center gap-1.5">
            <button
              onClick={() => copyText(generateMarkdownTable([request]), 'cURL + Response')}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 ring-1 ring-inset ring-sky-400/40 text-xs font-semibold transition-colors"
              title="Copy cURL + formatted Response"
            >
              <FileCode2 className="w-3.5 h-3.5 text-sky-300" />
              <span>cURL + Resp</span>
            </button>
            <button
              onClick={() => copyText(generateCurl(request), 'cURL')}
              className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 border border-[#30363d] text-xs font-medium transition-colors"
              title="Copy cURL"
            >
              <Terminal className="w-3.5 h-3.5 text-sky-400" />
              <span>cURL</span>
            </button>
            <button
              onClick={() => {
                if (!request.responseBody) {
                  onNotify('Empty response body', 'error')
                  return
                }
                void copyText(formatJson(request.responseBody), 'Response')
              }}
              className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 border border-[#30363d] text-xs font-medium transition-colors"
              title="Copy Response JSON"
            >
              <Braces className="w-3.5 h-3.5 text-emerald-400" />
              <span>Resp</span>
            </button>
            <button
              onClick={onToggleMaximize}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#2b313a] transition-colors"
              title={isMaximized ? 'Restore split view' : 'Maximize detail panel'}
            >
              {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#2b313a] transition-colors"
              title="Close detail panel (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 完整 URL 列（點擊即可複製） */}
        <button
          onClick={() => copyText(request.url, 'URL')}
          className="group flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg bg-[#0d1117] hover:bg-[#111720] border border-[#30363d]/80 text-left transition-colors"
          title="Click to copy full URL"
        >
          <span className="flex-1 min-w-0 text-xs font-mono text-slate-200 group-hover:text-white truncate">
            {request.url}
          </span>
          <Copy className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 flex-shrink-0" />
        </button>
      </div>

      {/* Tab 切換列 */}
      <div className="flex items-center gap-1 border-b border-[#30363d] bg-[#161b22] px-3 flex-shrink-0 select-none">
        {TABS.map((tab) => {
          const active = activeTab === tab.key
          const hasPayload = tab.key === 'payload' && Boolean(request.requestBody)
          return (
            <button
              key={tab.key}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap border-b-2 ${
                active
                  ? 'text-sky-300 border-sky-400'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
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
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[#30363d] bg-[#161b22]/90 sticky top-0 z-10">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter headers…"
            className="w-full h-7 pl-8 pr-7 text-xs bg-[#0d1117] text-[#e6edf3] placeholder:text-slate-500 border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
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
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 text-xs font-medium border border-[#30363d] flex-shrink-0"
        >
          <Copy className="w-3.5 h-3.5" />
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
            <div className="text-slate-500 py-1.5">No matching response headers</div>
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
            <div className="text-slate-500 py-1.5">No matching request headers</div>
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
      <div className="p-4">
        <pre className="text-[13px] font-mono whitespace-pre-wrap break-all text-slate-200 leading-6">
          {request.responseBody}
        </pre>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Preview 工具列 */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[#30363d] bg-[#161b22]/90 sticky top-0 z-10">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search JSON keys or values…"
            className="w-full h-7 pl-8 pr-7 text-xs bg-[#0d1117] text-[#e6edf3] placeholder:text-slate-500 border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          onClick={() => setCommand((c) => ({ mode: 'expand', seq: c.seq + 1 }))}
          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 text-xs font-medium border border-[#30363d]"
          title="Expand all nodes"
        >
          <ChevronsUpDown className="w-3.5 h-3.5" />
          <span>Expand</span>
        </button>

        <button
          onClick={() => setCommand((c) => ({ mode: 'collapse', seq: c.seq + 1 }))}
          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 text-xs font-medium border border-[#30363d]"
          title="Collapse to top level"
        >
          <ChevronsDownUp className="w-3.5 h-3.5" />
          <span>Collapse</span>
        </button>

        <button
          onClick={() => onCopy(formatJson(request.responseBody), 'JSON response')}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-semibold ring-1 ring-inset ring-emerald-400/35"
          title="Copy formatted JSON"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>Copy JSON</span>
        </button>
      </div>

      <div className="p-4 text-[13px] font-mono leading-6">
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

/* ─── Code Tab (line numbers + syntax-highlighted JSON + Copy Pretty / Raw) ─── */
const TOKEN_COLOR: Record<JsonTokenType, string> = {
  key: 'text-sky-300',
  string: 'text-amber-200',
  number: 'text-emerald-300',
  boolean: 'text-violet-300',
  null: 'text-slate-500',
  punct: 'text-slate-400',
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

  const lines = formatted.split('\n')

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#30363d] bg-[#161b22]/90 sticky top-0 z-10 text-xs text-slate-400">
        <span className="font-mono tabular-nums">
          {formatBytes(content.length)} · {lines.length} lines{isJson ? ' · JSON' : ''}
        </span>
        <div className="flex items-center gap-1.5">
          {isJson && (
            <button
              onClick={() => onCopy(content, `Raw ${label.toLowerCase()}`)}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 border border-[#30363d] font-medium"
              title="Copy compact raw text"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Raw</span>
            </button>
          )}
          <button
            onClick={() => onCopy(formatted, label)}
            className="inline-flex items-center gap-1.5 h-7 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold"
            title="Copy formatted content"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{isJson ? 'Copy Pretty' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0 p-3 font-mono text-[13px] leading-6">
        {/* 行號欄 */}
        <div
          aria-hidden="true"
          className="pr-3 mr-3 text-right text-slate-600 select-none border-r border-[#21262d] tabular-nums flex-shrink-0"
        >
          {lines.map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>

        {/* 語法上色程式碼 */}
        <pre className="flex-1 m-0 whitespace-pre-wrap break-all text-[#e6edf3] select-text">
          {tokens
            ? tokens.map((tok, i) => (
                <span key={i} className={TOKEN_COLOR[tok.type]}>
                  {tok.text}
                </span>
              ))
            : formatted}
        </pre>
      </div>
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
    <span className="inline-flex items-center gap-1 ml-2.5 opacity-0 group-hover/node:opacity-100 transition-opacity align-middle font-sans">
      <button
        onClick={(e) => {
          e.stopPropagation()
          onCopy(formatNodeValue(data), 'Value')
        }}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#21262d] hover:bg-emerald-500/25 text-emerald-300 border border-[#30363d] text-[10px] font-medium leading-none"
        title="Copy value"
      >
        <Copy className="w-2.5 h-2.5" />
        <span>Value</span>
      </button>
      {path.length > 0 && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onCopy(pathStr, 'Path')
          }}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#21262d] hover:bg-sky-500/25 text-sky-300 border border-[#30363d] text-[10px] font-medium leading-none"
          title={`Copy path: ${pathStr}`}
        >
          <Route className="w-2.5 h-2.5" />
          <span>Path</span>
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
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (command.seq === 0) return
    if (command.mode === 'expand') setCollapsed(false)
    if (command.mode === 'collapse') setCollapsed(level > 0)
  }, [command, level])

  const needle = search.toLowerCase()
  const forceOpen = Boolean(needle) && subtreeMatches(data, keyName, needle)
  const isCollapsed = forceOpen ? false : collapsed

  const renderKey = () =>
    keyName !== undefined ? (
      <>
        <span className="text-sky-300">
          <HighlightText text={keyName} highlight={search} />
        </span>
        <span className="text-slate-500 mr-1.5">:</span>
      </>
    ) : null

  if (data === null || typeof data === 'boolean' || typeof data === 'number' || typeof data === 'string') {
    let valueNode: React.ReactNode
    if (data === null) {
      valueNode = <span className="text-slate-500">null</span>
    } else if (typeof data === 'boolean') {
      valueNode = <span className="text-violet-300">{String(data)}</span>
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
      <div className="group/node hover:bg-[#161b22] rounded px-1.5 -mx-1.5">
        {renderKey()}
        {valueNode}
        <NodeActions data={data} path={path} onCopy={onCopy} />
      </div>
    )
  }

  if (Array.isArray(data)) {
    if (data.length === 0) {
      return (
        <div className="group/node hover:bg-[#161b22] rounded px-1.5 -mx-1.5">
          {renderKey()}
          <span className="text-slate-500">[]</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
      )
    }

    const shown = showAll ? data : data.slice(0, BREADTH_LIMIT)
    return (
      <div>
        <div
          className="group/node hover:bg-[#161b22] rounded px-1.5 -mx-1.5 cursor-pointer select-none inline-flex items-center"
          onClick={() => setCollapsed(!isCollapsed)}
        >
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 mr-1 flex-shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 mr-1 flex-shrink-0" />
          )}
          {renderKey()}
          <span className="text-slate-400">Array({data.length})</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
        {!isCollapsed && (
          <div className="ml-2 pl-3.5 border-l border-[#21262d]">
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
                className="block text-sky-400 hover:text-sky-300 text-xs py-1 font-sans"
                onClick={() => setShowAll(true)}
              >
                Show remaining {data.length - BREADTH_LIMIT} items…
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
        <div className="group/node hover:bg-[#161b22] rounded px-1.5 -mx-1.5">
          {renderKey()}
          <span className="text-slate-500">{'{}'}</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
      )
    }

    const shownEntries = showAll ? entries : entries.slice(0, BREADTH_LIMIT)
    return (
      <div>
        <div
          className="group/node hover:bg-[#161b22] rounded px-1.5 -mx-1.5 cursor-pointer select-none inline-flex items-center"
          onClick={() => setCollapsed(!isCollapsed)}
        >
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 mr-1 flex-shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 mr-1 flex-shrink-0" />
          )}
          {renderKey()}
          <span className="text-slate-400">{isCollapsed ? `{… ${entries.length} keys}` : '{'}</span>
          <NodeActions data={data} path={path} onCopy={onCopy} />
        </div>
        {!isCollapsed && (
          <div className="ml-2 pl-3.5 border-l border-[#21262d]">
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
                className="block text-sky-400 hover:text-sky-300 text-xs py-1 font-sans"
                onClick={() => setShowAll(true)}
              >
                Show remaining {entries.length - BREADTH_LIMIT} keys…
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="group/node hover:bg-[#161b22] rounded px-1.5 -mx-1.5">
      {renderKey()}
      <span className="text-slate-200">{String(data)}</span>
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
    <div className="border-b border-[#21262d]">
      <div className="flex items-center justify-between pr-3 hover:bg-[#161b22] transition-colors">
        <button
          className="flex-1 flex items-center gap-1.5 px-3 py-2.5 text-left"
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400" />
          )}
          <span className="font-semibold text-[#e6edf3]">{title}</span>
        </button>
        {onCopySection && (
          <button
            onClick={onCopySection}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#21262d] hover:bg-[#2b313a] text-slate-300 border border-[#30363d] text-[11px]"
            title={`Copy ${title}`}
          >
            <Copy className="w-3 h-3" />
            <span>Copy</span>
          </button>
        )}
      </div>
      {open && <div className="px-4 pb-3">{children}</div>}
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
    <div className="group/row flex items-start py-1 px-2 -mx-2 gap-2 leading-5 rounded hover:bg-[#161b22]">
      <span className="text-slate-400 font-medium flex-shrink-0">
        <HighlightText text={label} highlight={highlight} />:
      </span>
      <span className="text-[#e6edf3] font-mono break-all min-w-0 flex-1 select-text">
        <HighlightText text={value} highlight={highlight} />
      </span>
      <button
        onClick={() => onCopy(value, label)}
        className="opacity-0 group-hover/row:opacity-100 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#21262d] hover:bg-sky-500/25 text-sky-300 border border-[#30363d] text-[10px] flex-shrink-0 transition-opacity"
        title={`Copy ${label}`}
      >
        <Copy className="w-2.5 h-2.5" />
        <span>Copy</span>
      </button>
    </div>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center h-40 text-slate-500 text-xs">{message}</div>
  )
}

function LoadingState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center h-40 text-slate-400 text-xs gap-2">
      <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
      <span>{message}</span>
    </div>
  )
}
