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
  Eye,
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
import { BatchFormatKey } from './BatchPreviewModal'

interface SelectionActionBarProps {
  selectedRequests: NetworkRequest[]
  ensureBodies: (requests: NetworkRequest[]) => Promise<NetworkRequest[]>
  onOpenPreview: (format: BatchFormatKey) => void
  onClearSelection: () => void
  onNotify: (message: string, type?: 'success' | 'error') => void
}

type BusyKey = 'curl' | 'response' | 'markdown' | 'export' | null

export default function SelectionActionBar({
  selectedRequests,
  ensureBodies,
  onOpenPreview,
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
      copiedMsg: `Copied ${count} cURL command${count > 1 ? 's' : ''}!`,
    },
    {
      label: 'Markdown Bundle (.md)',
      filename: 'network-enhance-bundle.md',
      mime: 'text/markdown;charset=utf-8',
      requiresBody: true,
      build: generateMarkdownTable,
      copiedMsg: `Copied ${count} cURL + Response bundle!`,
    },
  ]

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 bg-[#132238] border-b border-sky-500/35 text-xs flex-shrink-0 select-none">
      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-500/20 text-sky-200 font-semibold tabular-nums">
        <CheckSquare className="w-3.5 h-3.5 text-sky-400" />
        <span>{count}</span>
        <span className="hidden sm:inline">selected</span>
      </div>

      {/* 主操作 C 位：一次複製全部所選請求的 cURL + Response */}
      <button
        onClick={() =>
          runCopy(
            'markdown',
            generateMarkdownTable,
            count > 1
              ? `Copied ${count} requests (cURL + Response)!`
              : 'Copied cURL + Response!',
            true
          )
        }
        disabled={busy !== null}
        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold shadow-xs transition-colors disabled:opacity-60"
        title="Copy cURL + formatted Response for all selected requests in one click"
      >
        {busy === 'markdown' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FileCode2 className="w-3.5 h-3.5" />
        )}
        <span className="hidden sm:inline">
          {count > 1 ? `Copy cURL + Response (${count})` : 'Copy cURL + Response'}
        </span>
        <span className="sm:hidden">
          {count > 1 ? `cURL + Resp (${count})` : 'cURL + Resp'}
        </span>
      </button>

      {/* Copy All cURLs */}
      <button
        onClick={() =>
          runCopy(
            'curl',
            generateAllCurls,
            count > 1 ? `Copied ${count} cURL commands!` : 'cURL copied!'
          )
        }
        disabled={busy !== null}
        className="inline-flex items-center gap-1.5 h-7 px-2 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-[#e6edf3] border border-[#30363d] font-medium transition-colors disabled:opacity-60"
        title="Copy cURL command(s) only (⌘C / Ctrl+C)"
      >
        {busy === 'curl' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Terminal className="w-3.5 h-3.5 text-sky-400" />
        )}
        <span className="hidden md:inline">{count > 1 ? `Copy cURLs (${count})` : 'Copy cURL'}</span>
        <span className="md:hidden">cURL</span>
      </button>

      {/* Copy All Responses */}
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
        className="inline-flex items-center gap-1.5 h-7 px-2 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-[#e6edf3] border border-[#30363d] font-medium transition-colors disabled:opacity-60"
        title="Fetch and copy response JSON only"
      >
        {busy === 'response' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Braces className="w-3.5 h-3.5 text-emerald-400" />
        )}
        <span className="hidden md:inline">
          {count > 1 ? `Copy Responses (${count})` : 'Copy Response'}
        </span>
        <span className="md:hidden">Resp</span>
      </button>

      {/* 預覽即將複製的批次內容 */}
      <button
        onClick={() => onOpenPreview('markdown')}
        className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 border border-[#30363d] font-medium transition-colors"
        title="Inspect batch copy output before copying"
      >
        <Eye className="w-3.5 h-3.5 text-violet-300" />
        <span className="hidden sm:inline">Preview</span>
      </button>

      {/* Export 下拉選單 */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setExportOpen((prev) => !prev)}
          disabled={busy !== null}
          className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 border border-[#30363d] font-medium transition-colors disabled:opacity-60"
          title="Export or download selected requests"
        >
          {busy === 'export' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="hidden sm:inline">Export</span>
          <ChevronDown className="w-3 h-3 text-slate-400" />
        </button>

        {exportOpen && (
          <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 w-64 bg-[#1c2128] border border-[#30363d] rounded-xl shadow-2xl py-1.5 z-50">
            <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Click to copy · Icon to download
            </div>
            {exportItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between px-2 py-0.5 hover:bg-[#2b313a] group"
              >
                <button
                  onClick={() => runCopy('export', item.build, item.copiedMsg, item.requiresBody)}
                  className="flex-1 flex items-center gap-2 px-1.5 py-1.5 text-left text-xs text-slate-200 group-hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-400 flex-shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
                <button
                  onClick={() => runDownload(item.build, item.filename, item.mime, item.requiresBody)}
                  className="p-1.5 text-slate-400 hover:text-amber-300 hover:bg-[#30363d] rounded-md transition-colors"
                  title={`Download ${item.filename}`}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 清除選取 */}
      <button
        onClick={onClearSelection}
        className="ml-auto inline-flex items-center gap-1 h-7 px-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#21262d] transition-colors"
        title="Clear selection (Esc)"
      >
        <X className="w-3.5 h-3.5" />
        <span className="hidden lg:inline">Clear</span>
      </button>
    </div>
  )
}
