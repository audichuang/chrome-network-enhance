import { useRef, useEffect, useState } from 'react'
import {
  Terminal,
  Braces,
  Send,
  ListTree,
  Package,
  Server,
  FileJson,
  FileCode2,
  XCircle,
  Download,
} from 'lucide-react'
import { NetworkRequest } from '../../types'
import { formatJson } from '../utils/formatters'
import {
  generateAllCurls,
  generatePostmanCollection,
  generateMockoonEnvironment,
  generateMarkdownTable,
  generateApiMockExport,
  formatHeaders,
  formatResponsesAsJson,
  copyToClipboard,
  downloadTextFile,
} from '../utils/copyUtils'

interface ContextMenuProps {
  x: number
  y: number
  selectedRequests: NetworkRequest[]
  ensureBodies: (reqs: NetworkRequest[]) => Promise<NetworkRequest[]>
  onClose: () => void
  onNotify: (message: string, type?: 'success' | 'error') => void
  onClearSelection: () => void
}

export default function ContextMenu({
  x,
  y,
  selectedRequests,
  ensureBodies,
  onClose,
  onNotify,
  onClearSelection,
}: ContextMenuProps) {
  const count = selectedRequests.length
  const single = count === 1
  const menuRef = useRef<HTMLDivElement>(null)
  const [adjustedPos, setAdjustedPos] = useState({ left: x, top: y })

  // render 後測量選單尺寸，超出 viewport 則校正位置
  useEffect(() => {
    const el = menuRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    let left = x
    let top = y
    if (top + rect.height > vh) {
      top = Math.max(4, y - rect.height)
    }
    if (left + rect.width > vw) {
      left = Math.max(4, vw - rect.width - 4)
    }
    setAdjustedPos({ left, top })
  }, [x, y])

  const handleAction = async (
    action: (reqs: NetworkRequest[]) => string | Promise<string>,
    successMessage: string,
    requiresBody?: boolean
  ) => {
    try {
      const filledRequests = requiresBody ? await ensureBodies(selectedRequests) : selectedRequests
      const text = await action(filledRequests)
      await copyToClipboard(text)
      onNotify(successMessage, 'success')
    } catch (err) {
      console.error('Copy failed:', err)
      onNotify('Copy failed — check clipboard permission', 'error')
    }
    onClose()
  }

  const handleDownload = async (
    action: (reqs: NetworkRequest[]) => string,
    filename: string,
    mimeType: string,
    requiresBody?: boolean
  ) => {
    try {
      const filledRequests = requiresBody ? await ensureBodies(selectedRequests) : selectedRequests
      downloadTextFile(action(filledRequests), filename, mimeType)
      onNotify(`Downloaded ${filename}`, 'success')
    } catch (err) {
      console.error('Download failed:', err)
      onNotify('Download failed', 'error')
    }
    onClose()
  }

  return (
    <div
      ref={menuRef}
      style={{ position: 'fixed', left: adjustedPos.left, top: adjustedPos.top, zIndex: 1000 }}
      className="bg-[#1c2128] border border-[#30363d] rounded-xl shadow-2xl py-1.5 min-w-[240px]"
      onClick={(e) => e.stopPropagation()}
    >
      {count >= 1 && (
        <>
          <MenuItem
            icon={<FileCode2 className="w-3.5 h-3.5 text-sky-400" />}
            label={single ? 'Copy cURL + Response' : `Copy cURL + Response (${count})`}
            onClick={() =>
              handleAction(
                (reqs) => generateMarkdownTable(reqs),
                single ? 'Copied cURL + Response!' : `Copied ${count} requests (cURL + Response)!`,
                true
              )
            }
          />
          <MenuItem
            icon={<Terminal className="w-3.5 h-3.5 text-sky-300" />}
            label={single ? 'Copy as cURL' : `Copy All cURLs (${count})`}
            onClick={() =>
              handleAction(
                (reqs) => generateAllCurls(reqs),
                single ? 'cURL copied!' : `Copied ${count} cURL commands!`
              )
            }
          />
          <MenuItem
            icon={<Braces className="w-3.5 h-3.5 text-emerald-400" />}
            label={single ? 'Copy Response' : `Copy All Responses (${count})`}
            onClick={() =>
              handleAction(
                (reqs) => formatResponsesAsJson(reqs),
                single ? 'Response copied!' : `Copied ${count} responses!`,
                true
              )
            }
          />

          {single && (
            <>
              <Divider />
              <MenuItem
                icon={<Send className="w-3.5 h-3.5 text-amber-400" />}
                label="Copy Request Body"
                onClick={() =>
                  handleAction(
                    (reqs) => formatJson(reqs[0].requestBody || ''),
                    'Request body copied!'
                  )
                }
              />
              <MenuItem
                icon={<ListTree className="w-3.5 h-3.5 text-zinc-400" />}
                label="Copy Headers"
                onClick={() =>
                  handleAction(
                    (reqs) =>
                      formatHeaders(reqs[0].requestHeaders) +
                      '\n\n' +
                      formatHeaders(reqs[0].responseHeaders),
                    'Headers copied!'
                  )
                }
              />
            </>
          )}

          <Divider />
          <MenuItem
            icon={<Package className="w-3.5 h-3.5 text-orange-400" />}
            label={`Export to Postman${count > 1 ? ` (${count})` : ''}`}
            onClick={() =>
              handleAction((reqs) => generatePostmanCollection(reqs), 'Postman collection copied!')
            }
            trailingAction={
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  void handleDownload(
                    generatePostmanCollection,
                    'network-enhance-postman.json',
                    'application/json;charset=utf-8'
                  )
                }}
                className="p-1 text-zinc-400 hover:text-amber-300 rounded hover:bg-zinc-700"
                title="Download Postman JSON"
              >
                <Download className="w-3 h-3" />
              </button>
            }
          />
          <MenuItem
            icon={<Server className="w-3.5 h-3.5 text-teal-400" />}
            label={`Export to Mockoon${count > 1 ? ` (${count})` : ''}`}
            onClick={() =>
              handleAction(
                (reqs) => generateMockoonEnvironment(reqs),
                'Mockoon environment copied!',
                true
              )
            }
            trailingAction={
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  void handleDownload(
                    generateMockoonEnvironment,
                    'network-enhance-mockoon.json',
                    'application/json;charset=utf-8',
                    true
                  )
                }}
                className="p-1 text-zinc-400 hover:text-amber-300 rounded hover:bg-zinc-700"
                title="Download Mockoon JSON"
              >
                <Download className="w-3 h-3" />
              </button>
            }
          />
          <MenuItem
            icon={<FileJson className="w-3.5 h-3.5 text-cyan-400" />}
            label={`Copy for API Mock${count > 1 ? ` (${count})` : ''}`}
            onClick={() =>
              handleAction(
                (reqs) => generateApiMockExport(reqs),
                'API Mock JSON copied!',
                true
              )
            }
          />
          <Divider />
        </>
      )}

      <MenuItem
        icon={<XCircle className="w-3.5 h-3.5 text-zinc-400" />}
        label="Clear Selection"
        onClick={() => {
          onClearSelection()
          onClose()
        }}
      />
    </div>
  )
}

function MenuItem({
  icon,
  label,
  onClick,
  trailingAction,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  trailingAction?: React.ReactNode
}) {
  return (
    <div className="flex items-center px-1.5">
      <button
        className="flex-1 flex items-center gap-2 px-2 py-1.5 text-left text-xs rounded-md hover:bg-sky-500/20 text-zinc-200 hover:text-white transition-colors"
        onClick={onClick}
      >
        <span className="flex-shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </button>
      {trailingAction && <div className="ml-0.5 flex-shrink-0">{trailingAction}</div>}
    </div>
  )
}

function Divider() {
  return <div className="my-1 border-t border-[#30363d]" />
}
