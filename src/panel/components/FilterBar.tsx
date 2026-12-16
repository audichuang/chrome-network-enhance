import { RefObject } from 'react'
import {
  Search,
  Trash2,
  X,
  Circle,
  Pause,
  Pin,
  Columns2,
  Rows2,
  Sparkles,
} from 'lucide-react'
import { FilterState, LayoutMode, ResourceType } from '../../types'

interface FilterBarProps {
  filter: FilterState
  onFilterChange: (filter: FilterState) => void
  onClear: () => void
  isRecording: boolean
  onToggleRecording: () => void
  preserveLog: boolean
  onTogglePreserveLog: () => void
  layoutMode: LayoutMode
  effectiveOrientation: 'horizontal' | 'vertical'
  onCycleLayoutMode: () => void
  totalCount: number
  filteredCount: number
  searchInputRef: RefObject<HTMLInputElement | null>
}

const RESOURCE_TABS: { key: ResourceType; label: string }[] = [
  { key: 'fetch', label: 'Fetch/XHR' },
  { key: 'all', label: 'All' },
  { key: 'document', label: 'Doc' },
  { key: 'script', label: 'JS' },
  { key: 'stylesheet', label: 'CSS' },
  { key: 'image', label: 'Img' },
]

export default function FilterBar({
  filter,
  onFilterChange,
  onClear,
  isRecording,
  onToggleRecording,
  preserveLog,
  onTogglePreserveLog,
  layoutMode,
  effectiveOrientation,
  onCycleLayoutMode,
  totalCount,
  filteredCount,
  searchInputRef,
}: FilterBarProps) {
  const layoutTitle =
    layoutMode === 'auto'
      ? `Layout: Auto (${effectiveOrientation === 'horizontal' ? 'Side-by-side' : 'Top / Bottom'}) — click to switch`
      : layoutMode === 'horizontal'
        ? 'Layout: Side-by-side — click to switch'
        : 'Layout: Top / Bottom — click to switch'

  return (
    <div className="flex flex-col border-b border-[#30363d] bg-[#161b22] select-none flex-shrink-0">
      {/* 上排：錄製、清空、Preserve log、搜尋框、篩選、佈局切換 */}
      <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-2">
        <button
          onClick={onToggleRecording}
          className={`inline-flex items-center gap-1.5 h-8 px-2 rounded-lg text-xs font-semibold transition-colors flex-shrink-0 ${
            isRecording
              ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 ring-1 ring-inset ring-rose-400/40'
              : 'bg-[#21262d] text-slate-300 hover:bg-[#2b313a] ring-1 ring-inset ring-[#30363d]'
          }`}
          title={isRecording ? 'Pause recording' : 'Resume recording'}
        >
          {isRecording ? (
            <Circle className="w-2.5 h-2.5 fill-rose-400 text-rose-400 animate-pulse" />
          ) : (
            <Pause className="w-3.5 h-3.5" />
          )}
          <span className="hidden md:inline">{isRecording ? 'Recording' : 'Paused'}</span>
        </button>

        <button
          onClick={onClear}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#21262d] text-slate-300 hover:text-white hover:bg-[#2b313a] ring-1 ring-inset ring-[#30363d] transition-colors flex-shrink-0"
          title="Clear all requests"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onTogglePreserveLog}
          className={`inline-flex items-center gap-1 h-8 px-2 rounded-lg text-xs font-medium transition-colors flex-shrink-0 ${
            preserveLog
              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-inset ring-amber-400/40'
              : 'bg-[#21262d] text-slate-400 hover:text-slate-100 hover:bg-[#2b313a] ring-1 ring-inset ring-[#30363d]'
          }`}
          title={preserveLog ? 'Preserve log: ON (keep requests on navigation)' : 'Preserve log: OFF (clear on page navigation)'}
          aria-pressed={preserveLog}
        >
          <Pin className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Preserve</span>
        </button>

        {/* 搜尋輸入框（支援 -term 負向排除） */}
        <div className="relative flex-1 min-w-[140px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Filter URL (e.g. api -ping)…"
            value={filter.search}
            onChange={(e) => onFilterChange({ ...filter, search: e.target.value })}
            className="w-full h-8 pl-8 pr-8 text-[13px] bg-[#0d1117] text-[#e6edf3] placeholder:text-slate-500 border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400 transition-colors"
          />
          {filter.search ? (
            <button
              onClick={() => onFilterChange({ ...filter, search: '' })}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-white rounded"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-[#21262d] border border-[#30363d] rounded pointer-events-none">
              /
            </kbd>
          )}
        </div>

        <select
          value={filter.statusFilter}
          onChange={(e) =>
            onFilterChange({ ...filter, statusFilter: e.target.value as FilterState['statusFilter'] })
          }
          className="h-8 px-2 text-xs font-medium bg-[#21262d] text-[#e6edf3] border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400"
          aria-label="Filter by status"
        >
          <option value="all">Status</option>
          <option value="2xx">2xx</option>
          <option value="3xx">3xx</option>
          <option value="4xx">4xx</option>
          <option value="5xx">5xx</option>
        </select>

        <select
          value={filter.methodFilter}
          onChange={(e) =>
            onFilterChange({ ...filter, methodFilter: e.target.value as FilterState['methodFilter'] })
          }
          className="h-8 px-2 text-xs font-medium bg-[#21262d] text-[#e6edf3] border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400"
          aria-label="Filter by HTTP method"
        >
          <option value="all">Method</option>
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="DELETE">DELETE</option>
          <option value="PATCH">PATCH</option>
        </select>

        <button
          onClick={onCycleLayoutMode}
          className="inline-flex items-center gap-1 h-8 px-2 rounded-lg bg-[#21262d] text-slate-300 hover:text-white hover:bg-[#2b313a] ring-1 ring-inset ring-[#30363d] text-xs transition-colors flex-shrink-0"
          title={layoutTitle}
        >
          {layoutMode === 'auto' ? (
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
          ) : layoutMode === 'horizontal' ? (
            <Columns2 className="w-3.5 h-3.5 text-sky-400" />
          ) : (
            <Rows2 className="w-3.5 h-3.5 text-sky-400" />
          )}
          <span className="hidden xl:inline capitalize">{layoutMode}</span>
        </button>
      </div>

      {/* 下排：資源類型 Pill 切換 + 請求總數 */}
      <div className="flex items-center justify-between gap-2 px-2.5 pb-1.5">
        <div className="flex items-center gap-0.5 bg-[#0d1117] p-0.5 rounded-lg border border-[#30363d]/80 overflow-x-auto">
          {RESOURCE_TABS.map((tab) => {
            const active = filter.resourceType === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => onFilterChange({ ...filter, resourceType: tab.key })}
                className={`px-2 py-0.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-sky-500/25 text-sky-200 ring-1 ring-inset ring-sky-400/50'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#21262d]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="text-xs text-slate-400 tabular-nums whitespace-nowrap flex-shrink-0">
          {filteredCount === totalCount ? (
            <span>
              <span className="text-[#e6edf3] font-semibold">{totalCount}</span> reqs
            </span>
          ) : (
            <span>
              <span className="text-[#e6edf3] font-semibold">{filteredCount}</span> / {totalCount}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
