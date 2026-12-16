import { useState, useRef, useEffect } from 'react'
import {
  Terminal,
  Braces,
  FileCode2,
  Download,
  ChevronDown,
  X,
  Loader2,
  Copy,
  CheckSquare,
} from 'lucide-react'
import { NetworkRequest } from '../../types'
import {
  generateAllCurls,
  formatResponsesAsJson,
  generateMarkdownTable,
  generatePostmanCollection,
  generateMockoonEnvironment,
  generateApiMockExport,
  copyToClipboard,
  downloadTextFile,
} from '../utils/copyUtils'

interface SelectionActionBarProps {
  selectedRequests: NetworkRequest[]
  ensureBodies: (requests: NetworkRequest[]) => Promise<NetworkRequest[]>
  onClearSelection: () => void
  onNotify: (message: string, type?: 'success' | 'error') => void
}

type BusyKey = 'curl' | 'response' | 'markdown' | 'export' | null

export default function SelectionActionBar({
  selectedRequests,
  ensureBodies,
  onClearSelection,
  onNotify,
}: SelectionActionBarProps) {
  const [busy, setBusy] = useState<BusyKey>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const count = selectedRequests.length

  useEffect(() => {
    if (!exportOpen) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setExportOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [exportOpen])

  if (count === 0) return null

  const runCopy = async (
    key: BusyKey,
    build: (reqs: NetworkRequest[]) => string,
    successMessage: string,
    requiresBody = false
  ) => {
    if (busy) return
    setBusy(key)
    try {
      const filled = requiresBody ? await ensureBodies(selectedRequests) : selectedRequests
      const content = build(filled)
      await copyToClipboard(content)
      onNotify(successMessage, 'success')
    } catch (err) {
      console.error('Batch copy failed:', err)
      onNotify('Copy failed — check clipboard permission', 'error')
    } finally {
      setBusy(null)
      setExportOpen(false)
    }
  }

  const runDownload = async (
    build: (reqs: NetworkRequest[]) => string,
    filename: string,
    mimeType: string,
    requiresBody = false
  ) => {
    if (busy) return
    setBusy('export')
    try {
      const filled = requiresBody ? await ensureBodies(selectedRequests) : selectedRequests
      downloadTextFile(build(filled), filename, mimeType)
      onNotify(`Downloaded ${filename}`, 'success')
    } catch (err) {
      console.error('Export download failed:', err)
      onNotify('Download failed', 'error')
    } finally {
      setBusy(null)
      setExportOpen(false)
    }
  }

  const exportItems = [
    {
      label: 'Postman Collection v2.1',
      filename: 'network-enhance-postman.json',
      mime: 'application/json;charset=utf-8',
      requiresBody: false,
      build: generatePostmanCollection,
      copiedMsg: `Postman collection (${count}) copied!`,
    },
    {
      label: 'Mockoon Environment',
      filename: 'network-enhance-mockoon.json',
      mime: 'application/json;charset=utf-8',
      requiresBody: true,
      build: generateMockoonEnvironment,
      copiedMsg: `Mockoon environment (${count}) copied!`,
    },
    {
      label: 'API Mock JSON',
      filename: 'network-enhance-api-mock.json',
      mime: 'application/json;charset=utf-8',
      requiresBody: true,
      build: generateApiMockExport,
      copiedMsg: `API Mock JSON (${count}) copied!`,
    },
    {
      label: 'cURL Shell Script (.sh)',
      filename: 'network-enhance-curls.sh',
      mime: 'text/x-shellscript;charset=utf-8',
      requiresBody: false,
      build: generateAllCurls,
      copiedMsg: `${count} cURL command${count > 1 ? 's' : ''} copied!`,
    },
    {
      label: 'Markdown Report (.md)',
      filename: 'network-enhance-report.md',
      mime: 'text/markdown;charset=utf-8',
      requiresBody: true,
      build: generateMarkdownTable,
      copiedMsg: `Markdown (${count}) copied!`,
    },
  ]

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 bg-sky-950/40 border-b border-sky-500/25 text-xs flex-shrink-0 select-none">
      <div className="inline-flex items-center gap-1.5 text-sky-300 font-medium mr-1 tabular-nums">
        <CheckSquare className="w-3.5 h-3.5" />
        <span>{count} selected</span>
      </div>

      {/* 主操作：Copy cURL / Copy All cURLs */}
      <button
        onClick={() =>
          runCopy(
            'curl',
            generateAllCurls,
            count > 1 ? `Copied ${count} cURL commands!` : 'cURL copied!'
          )
        }
        disabled={busy !== null}
        className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-medium transition-colors disabled:opacity-60"
        title="Copy cURL command(s) (⌘C / Ctrl+C)"
      >
        {busy === 'curl' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Terminal className="w-3 h-3" />}
        <span>{count > 1 ? `Copy All cURLs (${count})` : 'Copy cURL'}</span>
      </button>

      {/* Copy Response / Copy All Responses */}
      <button
        onClick={() =>
          runCopy(
            'response',
            formatResponsesAsJson,
            count > 1 ? `Copied ${count} responses!` : 'Response copied!',
            true
          )
        }
        disabled={busy !== null}
        className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700/80 transition-colors disabled:opacity-60"
        title="Fetch and copy response body as JSON"
      >
        {busy === 'response' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Braces className="w-3 h-3 text-emerald-400" />}
        <span>{count > 1 ? `Copy All Responses (${count})` : 'Copy Response'}</span>
      </button>

      {/* Copy cURL + Response (Markdown) */}
      <button
        onClick={() =>
          runCopy(
            'markdown',
            generateMarkdownTable,
            count > 1 ? `Copied ${count} requests (cURL + Response)!` : 'cURL + Response copied!',
            true
          )
        }
        disabled={busy !== null}
        className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700/80 transition-colors disabled:opacity-60"
        title="Copy cURL + formatted Response as Markdown (great for AI / Slack / Issues)"
      >
        {busy === 'markdown' ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileCode2 className="w-3 h-3 text-violet-400" />}
        <span>cURL + Response</span>
      </button>

      {/* Export 下拉選單（支援複製與直接下載） */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setExportOpen((prev) => !prev)}
          disabled={busy !== null}
          className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700/80 transition-colors disabled:opacity-60"
        >
          {busy === 'export' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3 text-amber-400" />}
          <span>Export</span>
          <ChevronDown className="w-3 h-3 text-zinc-400" />
        </button>

        {exportOpen && (
          <div className="absolute left-0 top-full mt-1 w-64 bg-[#242429] border border-zinc-700/90 rounded-lg shadow-xl py-1 z-50">
            <div className="px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              Click to copy · Icon to download
            </div>
            {exportItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between px-2 py-0.5 hover:bg-zinc-800/90 group"
              >
                <button
                  onClick={() => runCopy('export', item.build, item.copiedMsg, item.requiresBody)}
                  className="flex-1 flex items-center gap-2 px-1.5 py-1 text-left text-xs text-zinc-200 group-hover:text-white"
                >
                  <Copy className="w-3 h-3 text-zinc-400 group-hover:text-sky-400 flex-shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
                <button
                  onClick={() => runDownload(item.build, item.filename, item.mime, item.requiresBody)}
                  className="p-1.5 text-zinc-400 hover:text-amber-300 hover:bg-zinc-700/80 rounded transition-colors"
                  title={`Download ${item.filename}`}
                >
                  <Download className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 清除選取 */}
      <button
        onClick={onClearSelection}
        className="ml-auto inline-flex items-center gap-1 h-6 px-2 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors"
        title="Clear selection (Esc)"
      >
        <X className="w-3 h-3" />
        <span className="hidden sm:inline">Clear</span>
      </button>
    </div>
  )
}
