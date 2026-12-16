import { useState, useCallback, useMemo, useEffect, useRef, useDeferredValue } from 'react'
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import { Toaster, toast } from 'sonner'
import { FilterState, NetworkRequest } from '../types'
import { useNetworkRequests } from './hooks/useNetworkRequests'
import { useSelection } from './hooks/useSelection'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import {
  copyToClipboard,
  formatResponsesAsJson,
  generateAllCurls,
  generateCurl,
} from './utils/copyUtils'
import FilterBar from './components/FilterBar'
import SelectionActionBar from './components/SelectionActionBar'
import BatchPreviewModal, { BatchFormatKey } from './components/BatchPreviewModal'
import RequestTable from './components/RequestTable'
import DetailPanel from './components/DetailPanel'
import ContextMenu from './components/ContextMenu'

function App() {
  const { requests, clearRequests, isRecording, toggleRecording, fetchResponseBody } = useNetworkRequests()
  const { selectedIds, handleSelect, clearSelection, selectAll } = useSelection()
  const [filter, setFilter] = useState<FilterState>({
    search: '',
    statusFilter: 'all',
    methodFilter: 'all',
    resourceType: 'fetch',
  })
  const deferredSearch = useDeferredValue(filter.search)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const [previewFormat, setPreviewFormat] = useState<BatchFormatKey | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [detailRequestId, setDetailRequestId] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: 'network-enhance-split-v2',
    panelIds: ['request-list', 'detail-panel'],
  })

  const filteredRequests = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase()
    return requests.filter((req) => {
      if (query && !req.url.toLowerCase().includes(query) && !req.method.toLowerCase().includes(query)) {
        return false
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
  }, [requests, deferredSearch, filter.statusFilter, filter.methodFilter, filter.resourceType])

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
  }, [])

  const handleClearSelection = useCallback(() => {
    clearSelection()
    setDetailRequestId(null)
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
      searchTerm={deferredSearch}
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

  return (
    <div className="flex flex-col h-full bg-[#0d1117] text-[#e6edf3]" onClick={closeContextMenu}>
      <FilterBar
        filter={filter}
        onFilterChange={setFilter}
        onClear={() => {
          clearRequests()
          setDetailRequestId(null)
          clearSelection()
          setFocusedId(null)
        }}
        isRecording={isRecording}
        onToggleRecording={toggleRecording}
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
          <Group
            orientation="horizontal"
            defaultLayout={defaultLayout}
            onLayoutChanged={onLayoutChanged}
            className="h-full"
          >
            <Panel id="request-list" defaultSize="42%" minSize="280px" className="min-w-0">
              {tableNode}
            </Panel>
            <Separator className="w-1 bg-[#21262d] hover:bg-sky-400/80 data-[separator=active]:bg-sky-400 transition-colors cursor-col-resize" />
            <Panel id="detail-panel" defaultSize="58%" minSize="320px" className="min-w-0">
              <DetailPanel
                request={detailRequest}
                onClose={handleCloseDetail}
                onNotify={notify}
              />
            </Panel>
          </Group>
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
        theme="dark"
        position="bottom-right"
        duration={2400}
        toastOptions={{
          style: {
            background: '#1c2128',
            border: '1px solid #30363d',
            color: '#e6edf3',
            fontSize: '13px',
          },
        }}
      />
    </div>
  )
}

export default App
