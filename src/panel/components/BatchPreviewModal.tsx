import { useState, useEffect, useMemo } from 'react'
import { X, Copy, Download, Check, Loader2 } from 'lucide-react'
import { NetworkRequest } from '../../types'
import {
  generateMarkdownTable,
  generateAllCurls,
  formatResponsesAsJson,
  generatePostmanCollection,
  generateMockoonEnvironment,
  generateApiMockExport,
  copyToClipboard,
  downloadTextFile,
} from '../utils/copyUtils'
import { formatBytes } from '../utils/formatters'

export type BatchFormatKey = 'markdown' | 'curls' | 'responses' | 'postman' | 'mockoon' | 'apimock'

interface BatchPreviewModalProps {
  requests: NetworkRequest[]
  initialFormat: BatchFormatKey
  ensureBodies: (reqs: NetworkRequest[]) => Promise<NetworkRequest[]>
  onClose: () => void
  onNotify: (message: string, type?: 'success' | 'error') => void
}

const FORMATS: {
  key: BatchFormatKey
  label: string
  filename: string
  mime: string
  build: (reqs: NetworkRequest[]) => string
}[] = [
  {
    key: 'markdown',
    label: 'cURL + Response',
    filename: 'network-enhance-bundle.md',
    mime: 'text/markdown;charset=utf-8',
    build: generateMarkdownTable,
  },
  {
    key: 'curls',
    label: 'All cURLs',
    filename: 'network-enhance-curls.sh',
    mime: 'text/x-shellscript;charset=utf-8',
    build: generateAllCurls,
  },
  {
    key: 'responses',
    label: 'All Responses',
    filename: 'network-enhance-responses.json',
    mime: 'application/json;charset=utf-8',
    build: formatResponsesAsJson,
  },
  {
    key: 'postman',
    label: 'Postman v2.1',
    filename: 'network-enhance-postman.json',
    mime: 'application/json;charset=utf-8',
    build: generatePostmanCollection,
  },
  {
    key: 'mockoon',
    label: 'Mockoon',
    filename: 'network-enhance-mockoon.json',
    mime: 'application/json;charset=utf-8',
    build: generateMockoonEnvironment,
  },
  {
    key: 'apimock',
    label: 'API Mock JSON',
    filename: 'network-enhance-api-mock.json',
    mime: 'application/json;charset=utf-8',
    build: generateApiMockExport,
  },
]

export default function BatchPreviewModal({
  requests,
  initialFormat,
  ensureBodies,
  onClose,
  onNotify,
}: BatchPreviewModalProps) {
  const [activeFormat, setActiveFormat] = useState<BatchFormatKey>(initialFormat)
  const [filledRequests, setFilledRequests] = useState<NetworkRequest[] | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    setFilledRequests(null)
    void ensureBodies(requests).then((filled) => {
      if (!cancelled) setFilledRequests(filled)
    })
    return () => {
      cancelled = true
    }
  }, [requests, ensureBodies])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', handleEsc, true)
    return () => document.removeEventListener('keydown', handleEsc, true)
  }, [onClose])

  const currentSpec = FORMATS.find((f) => f.key === activeFormat) ?? FORMATS[0]
  const content = useMemo(() => {
    if (!filledRequests) return ''
    return currentSpec.build(filledRequests)
  }, [filledRequests, currentSpec])

  const handleCopy = async () => {
    if (!content) return
    try {
      await copyToClipboard(content)
      setCopied(true)
      onNotify(`Copied ${currentSpec.label} (${requests.length})!`, 'success')
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      onNotify('Copy failed — check clipboard permission', 'error')
    }
  }

  const handleDownload = () => {
    if (!content) return
    downloadTextFile(content, currentSpec.filename, currentSpec.mime)
    onNotify(`Downloaded ${currentSpec.filename}`, 'success')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-4xl max-h-[85vh] bg-[#161b22] border border-[#30363d] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#30363d] bg-[#1c2128]">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-[#e6edf3] truncate">
              Batch Copy Preview
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-500/20 text-sky-300 ring-1 ring-inset ring-sky-400/35 tabular-nums">
              {requests.length} {requests.length === 1 ? 'request' : 'requests'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#30363d]"
            title="Close preview (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Tabs */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-[#30363d] bg-[#161b22] flex-wrap">
          <div className="flex items-center gap-1 flex-wrap">
            {FORMATS.map((fmt) => {
              const active = fmt.key === activeFormat
              return (
                <button
                  key={fmt.key}
                  onClick={() => setActiveFormat(fmt.key)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'bg-[#21262d] text-slate-300 hover:text-white hover:bg-[#2b313a]'
                  }`}
                >
                  {fmt.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            {filledRequests && (
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {formatBytes(content.length)} · {content.split('\n').length} lines
              </span>
            )}
            <button
              onClick={handleDownload}
              disabled={!filledRequests}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[#21262d] hover:bg-[#2b313a] text-slate-200 border border-[#30363d] text-xs font-medium disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Download</span>
            </button>
            <button
              onClick={() => {
                void handleCopy()
              }}
              disabled={!filledRequests}
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : `Copy All (${requests.length})`}</span>
            </button>
          </div>
        </div>

        {/* Preview Code Body */}
        <div className="flex-1 overflow-auto bg-[#0d1117] p-4 min-h-[240px]">
          {!filledRequests ? (
            <div className="flex items-center justify-center h-48 gap-2 text-slate-400 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span>Loading response bodies…</span>
            </div>
          ) : (
            <pre className="text-xs font-mono text-[#e6edf3] whitespace-pre-wrap break-all leading-6 select-text">
              {content}
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}
