import { useRef, useEffect } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Terminal, Braces, Radio, ArrowDown } from 'lucide-react'
import { NetworkRequest, SortField } from '../../types'
import {
  formatBytes,
  formatTime,
  getStatusBadgeClass,
  getMethodBadgeClass,
  extractName,
  extractDomain,
  extractPath,
} from '../utils/formatters'
import { isGeckoBrowser } from '../utils/devtoolsApi'
import HighlightText from './HighlightText'

interface RequestTableProps {
  requests: NetworkRequest[]
  allIds: string[]
  selectedIds: Set<string>
  focusedId: string | null
  activeDetailId: string | null
  searchTerm: string
  sortBy: SortField
  onSortChange: (sort: SortField) => void
  onSelect: (id: string, allIds: string[], event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => void
  onContextSelect: (id: string, allIds: string[]) => void
  onSelectAll: () => void
  onContextMenu: (e: React.MouseEvent) => void
  onQuickCopyCurl: (req: NetworkRequest) => void
  onQuickCopyResponse: (req: NetworkRequest) => void
}

const ROW_HEIGHT = 52

export default function RequestTable({
  requests,
  allIds,
  selectedIds,
  focusedId,
  activeDetailId,
  searchTerm,
  sortBy,
  onSortChange,
  onSelect,
  onContextSelect,
  onSelectAll,
  onContextMenu,
  onQuickCopyCurl,
  onQuickCopyResponse,
}: RequestTableProps) {
  const parentRef = useRef<HTMLDivElement>(null)
  const selectAllRef = useRef<HTMLInputElement>(null)
  const selectedInView = requests.reduce((acc, r) => acc + (selectedIds.has(r.id) ? 1 : 0), 0)
  const allSelected = requests.length > 0 && selectedInView === requests.length
  const someSelected = selectedInView > 0 && !allSelected
  const isGecko = isGeckoBrowser()

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected
    }
  }, [someSelected])

  const virtualizer = useVirtualizer({
    count: requests.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 15,
  })

  // 用於在滾動效果中獲取最新的 requests 而不觸發 scroll effect
  const requestsRef = useRef(requests)
  useEffect(() => {
    requestsRef.current = requests
  }, [requests])

  // 當 focusedId 變化時，滾動到焦點列
  useEffect(() => {
    if (focusedId) {
      const index = requestsRef.current.findIndex((r) => r.id === focusedId)
      if (index !== -1) {
        virtualizer.scrollToIndex(index, { align: 'auto' })
      }
    }
  }, [focusedId, virtualizer])

  return (
    <div className="flex flex-col h-full min-w-0 bg-[#0d1117]">
      {/* 表頭：全選 + 一鍵排序 */}
      <div className="flex items-center justify-between h-8 px-2.5 text-xs bg-[#161b22] border-b border-[#30363d] flex-shrink-0 text-slate-400 font-medium select-none">
        <div className="flex items-center gap-2">
          <input
            ref={selectAllRef}
            type="checkbox"
            checked={allSelected}
            onChange={onSelectAll}
            className="w-3.5 h-3.5 rounded border-[#484f58] accent-sky-500 cursor-pointer"
            aria-label="Select all visible requests"
          />
          <span>Requests</span>
        </div>
        <div className="flex items-center gap-1 text-[11px]">
          {(
            [
              { key: 'status', label: 'Status' },
              { key: 'size', label: 'Size' },
              { key: 'time', label: 'Time' },
            ] as const
          ).map((item) => {
            const active = sortBy === item.key
            return (
              <button
                key={item.key}
                onClick={() => onSortChange(active ? 'order' : item.key)}
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded transition-colors ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#21262d]'
                }`}
                title={active ? 'Reset to capture order' : `Sort by ${item.label} descending`}
              >
                <span>{item.label}</span>
                {active && <ArrowDown className="w-2.5 h-2.5" />}
              </button>
            )
          })}
        </div>
      </div>

      {/* 雙行高可讀性虛擬列表 */}
      <div ref={parentRef} className="flex-1 overflow-auto min-w-0">
        <div style={{ height: `${virtualizer.getTotalSize()}px`, width: '100%', position: 'relative' }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const req = requests[virtualRow.index]
            const isSelected = selectedIds.has(req.id)
            const isFocused = focusedId === req.id
            const isActiveDetail = activeDetailId === req.id
            const host = extractDomain(req.url)
            const path = extractPath(req.url)

            return (
              <div
                key={req.id}
                style={{
                  position: 'absolute',
                  top: `${virtualRow.start}px`,
                  left: 0,
                  width: '100%',
                  height: `${ROW_HEIGHT}px`,
                }}
                className={[
                  'group flex items-center gap-2.5 px-2.5 cursor-pointer border-b border-[#21262d] transition-colors',
                  isSelected
                    ? 'bg-sky-500/18 hover:bg-sky-500/24'
                    : isActiveDetail
                      ? 'bg-[#1c2330] border-l-2 border-l-sky-400'
                      : 'hover:bg-[#161b22]',
                  isFocused ? 'outline outline-1 outline-offset-[-1px] outline-sky-400/75' : '',
                ].join(' ')}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('input, button')) return
                  onSelect(req.id, allIds, e)
                }}
                onContextMenu={(e) => {
                  // 右擊未選取的列時先單選它，避免對「別的請求」執行批次操作；
                  // 若該列已在選取集合中則保持多選不變。
                  if (!selectedIds.has(req.id)) {
                    onContextSelect(req.id, allIds)
                  }
                  onContextMenu(e)
                }}
              >
                {/* Checkbox */}
                <input
                  type="checkbox"
                  checked={isSelected}
                  readOnly
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelect(req.id, allIds, {
                      shiftKey: e.shiftKey,
                      ctrlKey: e.ctrlKey || !e.shiftKey,
                      metaKey: e.metaKey,
                    })
                  }}
                  className="w-3.5 h-3.5 rounded border-[#484f58] accent-sky-500 cursor-pointer flex-shrink-0"
                  aria-label={`Select ${req.method} ${req.url}`}
                />

                {/* 兩行核心資訊 */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5" title={req.url}>
                  {/* 第一行：Method + 端點名 + Status */}
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center min-w-[44px] px-1.5 py-0.5 rounded text-[10px] font-mono font-bold leading-none flex-shrink-0 ${getMethodBadgeClass(req.method)}`}
                    >
                      {req.method}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-[#e6edf3]">
                      <HighlightText text={extractName(req.url)} highlight={searchTerm} />
                    </span>
                    <span
                      className={`ml-auto px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold leading-none tabular-nums flex-shrink-0 ${getStatusBadgeClass(req.status)}`}
                    >
                      {req.status || '—'}
                    </span>
                  </div>

                  {/* 第二行：網域路徑 + 大小耗時（Hover 時右側切換為快捷複製按鈕） */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="truncate text-[11px] font-mono text-slate-400">
                      <HighlightText text={`${host}${path}`} highlight={searchTerm} />
                    </span>

                    <div className="relative flex items-center flex-shrink-0">
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums group-hover:opacity-0 transition-opacity">
                        {formatBytes(req.size)} · {formatTime(req.time)}
                      </span>
                      <div className="absolute right-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            onQuickCopyCurl(req)
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#21262d] hover:bg-sky-500/25 text-sky-300 border border-[#30363d] text-[10px] font-medium"
                          title="Copy cURL"
                        >
                          <Terminal className="w-2.5 h-2.5" />
                          <span>cURL</span>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            onQuickCopyResponse(req)
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#21262d] hover:bg-emerald-500/25 text-emerald-300 border border-[#30363d] text-[10px] font-medium"
                          title="Copy Response"
                        >
                          <Braces className="w-2.5 h-2.5" />
                          <span>Resp</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {requests.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2.5 h-56 px-6 text-center text-slate-400 text-xs">
            <Radio className="w-7 h-7 text-slate-600" />
            <div className="text-sm text-[#e6edf3] font-semibold">No requests captured yet</div>
            <div className="text-slate-400 max-w-sm leading-5">
              Navigate or trigger API calls to capture requests. Select one or multiple rows to copy cURL + Response in one click.
            </div>
            {isGecko && (
              <div className="text-slate-300 text-xs mt-1 px-3 py-1.5 rounded-lg bg-[#161b22] border border-[#30363d]">
                Firefox / Zen tip: open the built-in Network tab once if capture hasn&apos;t started yet.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
