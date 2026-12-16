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
  totalCount,
  filteredCount,
  searchInputRef,
}: FilterBarProps) {
  return (
    <div className="flex flex-col border-b border-zinc-800 bg-[#1f1f23] select-none flex-shrink-0">
      {/* 上排：錄製、清空、搜尋、狀態/方法篩選 */}
      <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5">
        <button
          onClick={onToggleRecording}
          className={`inline-flex items-center gap-1.5 h-7 px-2 rounded-md text-xs font-medium transition-colors ${
            isRecording
              ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 ring-1 ring-inset ring-rose-500/30'
              : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
          }`}
          title={isRecording ? 'Pause recording' : 'Resume recording'}
        >
          {isRecording ? (
            <Circle className="w-2.5 h-2.5 fill-rose-500 text-rose-500 animate-pulse" />
          ) : (
            <Pause className="w-3 h-3" />
          )}
          <span className="hidden sm:inline">{isRecording ? 'Rec' : 'Paused'}</span>
        </button>

        <button
          onClick={onClear}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          title="Clear all requests"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-0.5" />

        {/* 搜尋輸入框 */}
        <div className="relative flex-1 min-w-[160px]">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Filter URL, path, or keyword…"
            value={filter.search}
            onChange={(e) => onFilterChange({ ...filter, search: e.target.value })}
            className="w-full h-7 pl-8 pr-11 text-xs bg-zinc-900/90 text-zinc-100 placeholder:text-zinc-500 border border-zinc-800 rounded-md focus:outline-none focus:border-sky-500/70 focus:bg-zinc-900 transition-colors"
          />
          {filter.search ? (
            <button
              onClick={() => onFilterChange({ ...filter, search: '' })}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-zinc-400 hover:text-zinc-100 rounded"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center absolute right-2 top-1/2 -translate-y-1/2 px-1 py-0.5 text-[10px] font-mono text-zinc-500 bg-zinc-800/80 border border-zinc-700/80 rounded pointer-events-none">
              /
            </kbd>
          )}
        </div>

        <select
          value={filter.statusFilter}
          onChange={(e) =>
            onFilterChange({ ...filter, statusFilter: e.target.value as FilterState['statusFilter'] })
          }
          className="h-7 px-2 text-xs bg-zinc-900/90 text-zinc-200 border border-zinc-800 rounded-md focus:outline-none focus:border-sky-500/70"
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
          className="h-7 px-2 text-xs bg-zinc-900/90 text-zinc-200 border border-zinc-800 rounded-md focus:outline-none focus:border-sky-500/70"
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

      {/* 下排：資源類型 Pill 切換 + 計數 */}
      <div className="flex items-center justify-between gap-2 px-2.5 pb-1.5 pt-0.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {RESOURCE_TABS.map((tab) => {
            const active = filter.resourceType === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => onFilterChange({ ...filter, resourceType: tab.key })}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 ring-1 ring-inset ring-sky-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/80'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="text-[11px] text-zinc-400 tabular-nums whitespace-nowrap flex-shrink-0">
          {filteredCount === totalCount ? (
            <span>{totalCount} requests</span>
          ) : (
            <span>
              <span className="text-zinc-200 font-medium">{filteredCount}</span> / {totalCount} requests
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
