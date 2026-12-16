import { RefObject } from 'react'
import { Search, Trash2, X, Circle, Pause } from 'lucide-react'
import { FilterState, ResourceType } from '../../types'

interface FilterBarProps {
  filter: FilterState
  onFilterChange: (filter: FilterState) => void
  onClear: () => void
  isRecording: boolean
  onToggleRecording: () => void
  totalCount: number
  filteredCount: number
  searchInputRef: RefObject<HTMLInputElement | null>
}

const RESOURCE_TABS: { key: ResourceType; label: string }[] = [
  { key: 'fetch', label: 'Fetch / XHR' },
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
  totalCount,
  filteredCount,
  searchInputRef,
}: FilterBarProps) {
  return (
    <div className="flex flex-col border-b border-[#30363d] bg-[#161b22] select-none flex-shrink-0">
      {/* 上排：錄製狀態、清空、搜尋框、Status 與 Method 篩選 */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <button
          onClick={onToggleRecording}
          className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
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
          <span>{isRecording ? 'Recording' : 'Paused'}</span>
        </button>

        <button
          onClick={onClear}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#21262d] text-slate-300 hover:text-white hover:bg-[#2b313a] ring-1 ring-inset ring-[#30363d] transition-colors"
          title="Clear all requests"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        {/* 搜尋輸入框 */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search URL, path, method…"
            value={filter.search}
            onChange={(e) => onFilterChange({ ...filter, search: e.target.value })}
            className="w-full h-8 pl-9 pr-12 text-[13px] bg-[#0d1117] text-[#e6edf3] placeholder:text-slate-500 border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400 transition-colors"
          />
          {filter.search ? (
            <button
              onClick={() => onFilterChange({ ...filter, search: '' })}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-white rounded"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-[#21262d] border border-[#30363d] rounded pointer-events-none">
              /
            </kbd>
          )}
        </div>

        <select
          value={filter.statusFilter}
          onChange={(e) =>
            onFilterChange({ ...filter, statusFilter: e.target.value as FilterState['statusFilter'] })
          }
          className="h-8 px-2.5 text-xs font-medium bg-[#21262d] text-[#e6edf3] border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400"
          aria-label="Filter by status"
        >
          <option value="all">All Status</option>
          <option value="2xx">2xx OK</option>
          <option value="3xx">3xx Redirect</option>
          <option value="4xx">4xx Client</option>
          <option value="5xx">5xx Server</option>
        </select>

        <select
          value={filter.methodFilter}
          onChange={(e) =>
            onFilterChange({ ...filter, methodFilter: e.target.value as FilterState['methodFilter'] })
          }
          className="h-8 px-2.5 text-xs font-medium bg-[#21262d] text-[#e6edf3] border border-[#30363d] rounded-lg focus:outline-none focus:border-sky-400"
          aria-label="Filter by HTTP method"
        >
          <option value="all">All Methods</option>
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="DELETE">DELETE</option>
          <option value="PATCH">PATCH</option>
        </select>
      </div>

      {/* 下排：資源類型 Pill 切換 + 請求總數 */}
      <div className="flex items-center justify-between gap-2 px-3 pb-2">
        <div className="flex items-center gap-1 bg-[#0d1117] p-0.5 rounded-lg border border-[#30363d]/80 overflow-x-auto">
          {RESOURCE_TABS.map((tab) => {
            const active = filter.resourceType === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => onFilterChange({ ...filter, resourceType: tab.key })}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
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
              <span className="text-[#e6edf3] font-semibold">{totalCount}</span> requests
            </span>
          ) : (
            <span>
              <span className="text-[#e6edf3] font-semibold">{filteredCount}</span> / {totalCount} requests
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
