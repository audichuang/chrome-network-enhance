import { useRef, useEffect } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Terminal, Braces, Radio } from 'lucide-react'
import { NetworkRequest } from '../../types'
import {
  formatBytes,
  formatTime,
  getStatusBadgeClass,
  getMethodBadgeClass,
  extractName,
  extractDomain,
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
  showDetailColumns: boolean
  onSelect: (id: string, allIds: string[], event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => void
  onContextSelect: (id: string, allIds: string[]) => void
  onSelectAll: () => void
  onContextMenu: (e: React.MouseEvent) => void
  onQuickCopyCurl: (req: NetworkRequest) => void
  onQuickCopyResponse: (req: NetworkRequest) => void
}

const ROW_HEIGHT = 34

export default function RequestTable({
  requests,
  allIds,
  selectedIds,
  focusedId,
  activeDetailId,
  searchTerm,
  showDetailColumns,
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
    <div className="flex flex-col h-full min-w-0 bg-[#18181b]">
      {/* 表頭 */}
      <div className="flex items-center h-7 text-[11px] bg-[#1f1f23] border-b border-zinc-800 flex-shrink-0 text-zinc-400 font-medium select-none">
        <div className="w-8 flex items-center justify-center flex-shrink-0">
          <input
            ref={selectAllRef}
            type="checkbox"
            checked={allSelected}
            onChange={onSelectAll}
            className="rounded border-zinc-600 accent-sky-500 cursor-pointer"
            aria-label="Select all visible requests"
          />
        </div>
        <div className="w-14 px-1 flex-shrink-0">Method</div>
        <div className="flex-1 px-1.5 min-w-0">Name</div>
        {showDetailColumns && (
          <>
            <div className="w-14 px-1.5 flex-shrink-0 text-center">Status</div>
            <div className="w-16 px-1.5 flex-shrink-0 text-right">Size</div>
            <div className="w-16 px-2 flex-shrink-0 text-right">Time</div>
          </>
        )}
      </div>

      {/* 虛擬列表 */}
      <div ref={parentRef} className="flex-1 overflow-auto min-w-0">
        <div style={{ height: `${virtualizer.getTotalSize()}px`, width: '100%', position: 'relative' }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const req = requests[virtualRow.index]
            const isSelected = selectedIds.has(req.id)
            const isFocused = focusedId === req.id
            const isActiveDetail = activeDetailId === req.id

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
                  'group flex items-center text-xs cursor-pointer border-b border-zinc-800/60 transition-colors',
                  isSelected
                    ? 'bg-sky-500/20 hover:bg-sky-500/25'
                    : isActiveDetail
                      ? 'bg-zinc-800/80'
                      : 'hover:bg-zinc-800/50',
                  isFocused ? 'outline outline-1 outline-offset-[-1px] outline-sky-400/70' : '',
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
                <div className="w-8 flex items-center justify-center flex-shrink-0">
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
                    className="rounded border-zinc-600 accent-sky-500 cursor-pointer"
                    aria-label={`Select ${req.method} ${req.url}`}
                  />
                </div>

                {/* Method 膠囊 */}
                <div className="w-14 px-1 flex-shrink-0">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold leading-none ${getMethodBadgeClass(req.method)}`}
                  >
                    {req.method}
                  </span>
                </div>

                {/* 名稱與網域 */}
                <div className="flex-1 px-1.5 min-w-0 flex items-center gap-1.5" title={req.url}>
                  <span className="truncate text-zinc-100 font-medium">
                    <HighlightText text={extractName(req.url)} highlight={searchTerm} />
                  </span>
                  {showDetailColumns && (
                    <span className="hidden md:inline truncate text-[11px] text-zinc-500">
                      {extractDomain(req.url)}
                    </span>
                  )}
                </div>

                {/* Hover 快捷複製按鈕 */}
                <div className="flex items-center gap-0.5 px-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex-shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onQuickCopyCurl(req)
                    }}
                    className="p-1 rounded text-zinc-400 hover:text-sky-300 hover:bg-zinc-700/80 transition-colors"
                    title="Quick copy cURL"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onQuickCopyResponse(req)
                    }}
                    className="p-1 rounded text-zinc-400 hover:text-emerald-300 hover:bg-zinc-700/80 transition-colors"
                    title="Quick copy Response"
                  >
                    <Braces className="w-3.5 h-3.5" />
                  </button>
                </div>

                {showDetailColumns && (
                  <>
                    <div className="w-14 px-1.5 flex-shrink-0 text-center">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-medium leading-none tabular-nums ${getStatusBadgeClass(req.status)}`}
                      >
                        {req.status || '—'}
                      </span>
                    </div>
                    <div className="w-16 px-1.5 text-zinc-400 text-[11px] font-mono tabular-nums text-right flex-shrink-0">
                      {formatBytes(req.size)}
                    </div>
                    <div className="w-16 px-2 text-zinc-400 text-[11px] font-mono tabular-nums text-right flex-shrink-0">
                      {formatTime(req.time)}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>

        {requests.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 h-48 px-6 text-center text-zinc-400 text-xs">
            <Radio className="w-6 h-6 text-zinc-600" />
            <div className="text-zinc-300 font-medium">No requests captured</div>
            <div className="text-zinc-500 max-w-sm">
              Navigate or trigger API calls to inspect requests. Select multiple rows to batch-copy cURLs, responses, or exports.
            </div>
            {isGecko && (
              <div className="text-zinc-500 text-[11px] mt-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-800">
                Firefox / Zen tip: open the built-in Network tab once if capture hasn&apos;t started yet.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
