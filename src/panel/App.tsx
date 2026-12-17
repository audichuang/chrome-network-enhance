import { useState, useCallback, useMemo, useEffect, useRef, useDeferredValue } from 'react'
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import { Toaster, toast } from 'sonner'
import { FilterState, LayoutMode, NetworkRequest, SortField } from '../types'
import { useNetworkRequests } from './hooks/useNetworkRequests'
import { useSelection } from './hooks/useSelection'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useColorScheme } from './hooks/useColorScheme'
import {
  copyToClipboard,
  formatResponsesAsJson,
  generateAllCurls,
  generateCurl,
} from './utils/copyUtils'
import { filterAndSortRequests, parseSearchQuery } from './utils/filterRequests'
import FilterBar from './components/FilterBar'
import SelectionActionBar from './components/SelectionActionBar'
import BatchPreviewModal, { BatchFormatKey } from './components/BatchPreviewModal'
import RequestTable from './components/RequestTable'
import DetailPanel from './components/DetailPanel'
import ContextMenu from './components/ContextMenu'

/** 寬度低於此閾值（例如 DevTools 停靠在螢幕右側）自動切換為上下分割 */
const NARROW_BREAKPOINT_PX = 760

function App() {
  const colorScheme = useColorScheme()
  const { selectedIds, handleSelect, clearSelection, selectAll } = useSelection()
  const [filter, setFilter] = useState<FilterState>({
    search: '',
    statusFilter: 'all',
    methodFilter: 'all',
    resourceType: 'fetch',
  })
  const [sortBy, setSortBy] = useState<SortField>('order')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('auto')
  const [detailMaximized, setDetailMaximized] = useState(false)
  const [containerWidth, setContainerWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  )
  const deferredSearch = useDeferredValue(filter.search)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const [previewFormat, setPreviewFormat] = useState<BatchFormatKey | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [detailRequestId, setDetailRequestId] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const handleAutoClear = useCallback(() => {
    clearSelection()
    setDetailRequestId(null)
    setDetailMaximized(false)
    setFocusedId(null)
    setPreviewFormat(null)
  }, [clearSelection])

  const {
    requests,
    clearRequests,
    isRecording,
    toggleRecording,
    preserveLog,
    togglePreserveLog,
    fetchResponseBody,
  } = useNetworkRequests({ onAutoClear: handleAutoClear })

  // 監聽面板容器寬度，在窄畫面（如 Dock to Right）自動切換上下分割
  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width && width > 0) {
        setContainerWidth(width)
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const effectiveOrientation: 'horizontal' | 'vertical' =
    layoutMode === 'auto'
      ? containerWidth < NARROW_BREAKPOINT_PX
        ? 'vertical'
        : 'horizontal'
      : layoutMode

  const horizontalLayout = useDefaultLayout({
    id: 'network-enhance-split-h-v22',
    panelIds: ['request-list', 'detail-panel'],
  })

  const verticalLayout = useDefaultLayout({
    id: 'network-enhance-split-v-v22',
    panelIds: ['request-list', 'detail-panel'],
  })

  const activeSplitLayout = effectiveOrientation === 'horizontal' ? horizontalLayout : verticalLayout

  const deferredFilter = useMemo(
    () => ({ ...filter, search: deferredSearch }),
    [filter, deferredSearch]
  )

  const filteredRequests = useMemo(
    () => filterAndSortRequests(requests, deferredFilter, sortBy),
    [requests, deferredFilter, sortBy]
  )

  const highlightTerm = useMemo(() => parseSearchQuery(deferredSearch).highlightTerm, [deferredSearch])

  const filteredIds = useMemo(() => filteredRequests.map((r) => r.id), [filteredRequests])

  const selectedRequests = useMemo(
    () => filteredRequests.filter((req) => selectedIds.has(req.id)),
    [filteredRequests, selectedIds]
  )

  const detailRequest = useMemo(
    () => (detailRequestId ? requests.find((r) => r.id === detailRequestId) || null : null),
    [requests, detailRequestId]
  )

  // 懶載入副作用：當選中的 detailRequestId 變更且該請求尚未載入 responseBody 時，發送 getContent 請求
  useEffect(() => {
    if (detailRequestId) {
      const req = requests.find((r) => r.id === detailRequestId)
      if (req && req.responseBody === null) {
        void fetchResponseBody(detailRequestId)
      }
    }
  }, [detailRequestId, requests, fetchResponseBody])

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    if (type === 'error') {
      toast.error(message)
    } else {
      toast.success(message)
    }
  }, [])

  // 並行補齊尚未載入的 response body，供批次操作與快速複製共用
  const ensureBodies = useCallback(
    async (reqs: NetworkRequest[]): Promise<NetworkRequest[]> => {
      return Promise.all(
        reqs.map(async (req) => {
          if (req.responseBody !== null) return req
          const body = await fetchResponseBody(req.id)
          return { ...req, responseBody: body }
        })
      )
    },
    [fetchResponseBody]
  )

  const handleSelectAll = useCallback(() => {
    selectAll(filteredIds)
  }, [selectAll, filteredIds])

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY })
  }, [])

  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])

  const handleCloseDetail = useCallback(() => {
    setDetailRequestId(null)
    setDetailMaximized(false)
  }, [])

  const handleCycleLayoutMode = useCallback(() => {
    setLayoutMode((prev) => {
      if (prev === 'auto') return 'horizontal'
      if (prev === 'horizontal') return 'vertical'
      return 'auto'
    })
  }, [])

  const handleRowClick = useCallback(
    (id: string, allIds: string[], event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => {
      handleSelect(id, allIds, event)
      setFocusedId(id)
      // 單擊時只有非多選才開啟詳情面板
      if (!event.shiftKey && !event.ctrlKey && !event.metaKey) {
        setDetailRequestId(id)
      }
    },
    [handleSelect]
  )

  const handleContextSelect = useCallback(
    (id: string, allIds: string[]) => {
      // 右鍵選取：單選該列並聚焦，但不開啟詳情面板
      handleSelect(id, allIds, { shiftKey: false, ctrlKey: false, metaKey: false })
      setFocusedId(id)
    },
    [handleSelect]
  )

  const handleFocusChange = useCallback((id: string | null) => {
    setFocusedId(id)
    if (id) setDetailRequestId(id)
  }, [])

  const handleExpandToggle = useCallback((id: string | null) => {
    setDetailRequestId(id)
    if (!id) setDetailMaximized(false)
  }, [])

  const handleClearSelection = useCallback(() => {
    clearSelection()
    setDetailRequestId(null)
    setDetailMaximized(false)
  }, [clearSelection])

  const handleFocusSearch = useCallback(() => {
    searchInputRef.current?.focus()
    searchInputRef.current?.select()
  }, [])

  const handleCopySelectedCurls = useCallback(async () => {
    if (selectedRequests.length === 0) return
    try {
      await copyToClipboard(generateAllCurls(selectedRequests))
      notify(
        selectedRequests.length > 1
          ? `Copied ${selectedRequests.length} cURL commands!`
          : 'cURL copied!'
      )
    } catch {
      notify('Copy failed — check clipboard permission', 'error')
    }
  }, [selectedRequests, notify])

  const handleQuickCopyCurl = useCallback(
    async (req: NetworkRequest) => {
      try {
        await copyToClipboard(generateCurl(req))
        notify('cURL copied!')
      } catch {
        notify('Copy failed — check clipboard permission', 'error')
      }
    },
    [notify]
  )

  const handleQuickCopyResponse = useCallback(
    async (req: NetworkRequest) => {
      try {
        const [filled] = await ensureBodies([req])
        const content = formatResponsesAsJson([filled])
        if (!content) {
          notify('Empty response body', 'error')
          return
        }
        await copyToClipboard(content)
        notify('Response copied!')
      } catch {
        notify('Copy failed — check clipboard permission', 'error')
      }
    },
    [ensureBodies, notify]
  )

  useKeyboardShortcuts({
    filteredIds,
    focusedId,
    expandedId: detailRequestId,
    selectedIds,
    onFocusChange: handleFocusChange,
    onExpandToggle: handleExpandToggle,
    onSelectAll: handleSelectAll,
    onClearSelection: handleClearSelection,
    onSelect: handleRowClick,
    onFocusSearch: handleFocusSearch,
    onCopySelectedCurls: () => {
      void handleCopySelectedCurls()
    },
  })

  const tableNode = (
    <RequestTable
      requests={filteredRequests}
      allIds={filteredIds}
      selectedIds={selectedIds}
      focusedId={focusedId}
      activeDetailId={detailRequestId}
      searchTerm={highlightTerm}
      sortBy={sortBy}
      onSortChange={setSortBy}
      onSelect={handleRowClick}
      onContextSelect={handleContextSelect}
      onSelectAll={handleSelectAll}
      onContextMenu={handleContextMenu}
      onQuickCopyCurl={(req) => {
        void handleQuickCopyCurl(req)
      }}
      onQuickCopyResponse={(req) => {
        void handleQuickCopyResponse(req)
      }}
    />
  )

  const detailNode = detailRequest ? (
    <DetailPanel
      request={detailRequest}
      isMaximized={detailMaximized}
      onToggleMaximize={() => setDetailMaximized((prev) => !prev)}
      onClose={handleCloseDetail}
      onNotify={notify}
    />
  ) : null

  return (
    <div
      ref={rootRef}
      className="flex flex-col h-full bg-canvas text-fg"
      onClick={closeContextMenu}
    >
      <FilterBar
        filter={filter}
        onFilterChange={setFilter}
        onClear={() => {
          clearRequests()
          handleAutoClear()
        }}
        isRecording={isRecording}
        onToggleRecording={toggleRecording}
        preserveLog={preserveLog}
        onTogglePreserveLog={togglePreserveLog}
        layoutMode={layoutMode}
        effectiveOrientation={effectiveOrientation}
        onCycleLayoutMode={handleCycleLayoutMode}
        totalCount={requests.length}
        filteredCount={filteredRequests.length}
        searchInputRef={searchInputRef}
      />

      <SelectionActionBar
        selectedRequests={selectedRequests}
        ensureBodies={ensureBodies}
        onOpenPreview={(fmt) => setPreviewFormat(fmt)}
        onClearSelection={clearSelection}
        onNotify={notify}
      />

      <div className="flex-1 min-h-0 min-w-0">
        {detailRequest ? (
          detailMaximized ? (
            detailNode
          ) : (
            <Group
              key={effectiveOrientation}
              orientation={effectiveOrientation}
              defaultLayout={activeSplitLayout.defaultLayout}
              onLayoutChanged={activeSplitLayout.onLayoutChanged}
              className="h-full"
            >
              <Panel
                id="request-list"
                defaultSize={effectiveOrientation === 'horizontal' ? '42%' : '40%'}
                minSize="20%"
                className="min-w-0 min-h-0"
              >
                {tableNode}
              </Panel>
              <Separator
                className={
                  effectiveOrientation === 'horizontal'
                    ? 'w-1 bg-control hover:bg-sky-400/80 data-[separator=active]:bg-sky-400 transition-colors cursor-col-resize'
                    : 'h-1 bg-control hover:bg-sky-400/80 data-[separator=active]:bg-sky-400 transition-colors cursor-row-resize'
                }
              />
              <Panel
                id="detail-panel"
                defaultSize={effectiveOrientation === 'horizontal' ? '58%' : '60%'}
                minSize="25%"
                className="min-w-0 min-h-0"
              >
                {detailNode}
              </Panel>
            </Group>
          )
        ) : (
          tableNode
        )}
      </div>

      {previewFormat && selectedRequests.length > 0 && (
        <BatchPreviewModal
          requests={selectedRequests}
          initialFormat={previewFormat}
          ensureBodies={ensureBodies}
          onClose={() => setPreviewFormat(null)}
          onNotify={notify}
        />
      )}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          selectedRequests={selectedRequests}
          ensureBodies={ensureBodies}
          onClose={closeContextMenu}
          onNotify={notify}
          onClearSelection={clearSelection}
        />
      )}

      <Toaster
        theme={colorScheme}
        position="bottom-right"
        duration={2400}
        toastOptions={{
          style: {
            background: 'var(--color-raised)',
            border: '1px solid var(--color-line)',
            color: 'var(--color-fg)',
            fontSize: '13px',
          },
        }}
      />
    </div>
  )
}

export default App
