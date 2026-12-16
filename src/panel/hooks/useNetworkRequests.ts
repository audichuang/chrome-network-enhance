import { useState, useEffect, useCallback, useRef } from 'react'
import { NetworkRequest } from '../../types'
import {
  DevToolsNetworkRequest,
  inferResourceType,
  readResponseContent,
  resolveDevToolsApi,
} from '../utils/devtoolsApi'

let requestIdCounter = 0

export function useNetworkRequests(options?: { onAutoClear?: () => void }) {
  const [requests, setRequests] = useState<NetworkRequest[]>([])
  const [isRecording, setIsRecording] = useState(true)
  const [preserveLog, setPreserveLog] = useState(false)
  const isRecordingRef = useRef(isRecording)
  const preserveLogRef = useRef(preserveLog)
  const onAutoClearRef = useRef(options?.onAutoClear)

  useEffect(() => {
    onAutoClearRef.current = options?.onAutoClear
  }, [options?.onAutoClear])

  useEffect(() => {
    preserveLogRef.current = preserveLog
  }, [preserveLog])

  // 用於暫存原生的 DevTools Network Request 引用，以便後續點擊時懶載入 response body
  const requestRefs = useRef<Map<string, DevToolsNetworkRequest>>(new Map())
  const isPromiseBasedRef = useRef(false)

  // 用於批次更新請求，避免頻繁渲染造成卡頓
  const pendingRequestsRef = useRef<NetworkRequest[]>([])
  const updateTimerRef = useRef<number | null>(null)

  // 用於阻擋同一個 ID 重複請求 response body 的 Promise 快取 (in-flight guard)
  const inflightBodyRequestsRef = useRef<Map<string, Promise<string | null>>>(new Map())

  // 快取最新的 requests 狀態，以避免 fetchResponseBody callback 重複生成
  const requestsRef = useRef<NetworkRequest[]>([])
  useEffect(() => {
    requestsRef.current = requests
  }, [requests])

  useEffect(() => {
    isRecordingRef.current = isRecording
  }, [isRecording])

  // 清除定時器
  const clearUpdateTimer = () => {
    if (updateTimerRef.current !== null) {
      clearTimeout(updateTimerRef.current)
      updateTimerRef.current = null
    }
  }

  useEffect(() => {
    const api = resolveDevToolsApi()
    if (!api?.devtools.network) {
      if (import.meta.env.DEV) {
        // 僅於本機 Vite 開發預覽模式注入模擬資料，正式建置會被 tree-shake 移除
        setRequests([
          {
            id: 'demo-1',
            url: 'https://api.example.com/v2/users?page=1&limit=20',
            method: 'GET',
            status: 200,
            statusText: 'OK',
            time: 142,
            size: 1840,
            mimeType: 'application/json; charset=utf-8',
            resourceType: 'fetch',
            requestHeaders: [
              { name: 'Accept', value: 'application/json' },
              { name: 'Authorization', value: 'Bearer demo-token' },
            ],
            responseHeaders: [
              { name: 'content-type', value: 'application/json; charset=utf-8' },
              { name: 'cache-control', value: 'no-cache' },
            ],
            requestBody: null,
            responseBody: JSON.stringify({
              ok: true,
              total: 2,
              items: [
                { id: 101, name: 'Alice Lin', role: 'admin', active: true },
                { id: 102, name: 'Bob Chen', role: 'editor', active: false },
              ],
            }),
            startedDateTime: new Date().toISOString(),
            serverIPAddress: '104.21.10.1',
          },
          {
            id: 'demo-2',
            url: 'https://api.example.com/v2/orders',
            method: 'POST',
            status: 201,
            statusText: 'Created',
            time: 268,
            size: 620,
            mimeType: 'application/json',
            resourceType: 'fetch',
            requestHeaders: [{ name: 'Content-Type', value: 'application/json' }],
            responseHeaders: [{ name: 'content-type', value: 'application/json' }],
            requestBody: JSON.stringify({ sku: 'SN-2026', qty: 3 }),
            responseBody: JSON.stringify({ orderId: 'ORD-9981', status: 'confirmed', amount: 1290 }),
            startedDateTime: new Date().toISOString(),
          },
          {
            id: 'demo-3',
            url: 'https://api.example.com/v2/sessions/current',
            method: 'DELETE',
            status: 404,
            statusText: 'Not Found',
            time: 85,
            size: 192,
            mimeType: 'application/json',
            resourceType: 'xhr',
            requestHeaders: [{ name: 'X-Requested-With', value: 'XMLHttpRequest' }],
            responseHeaders: [{ name: 'content-type', value: 'application/json' }],
            requestBody: null,
            responseBody: JSON.stringify({ error: 'SESSION_NOT_FOUND', message: 'Session expired' }),
            startedDateTime: new Date().toISOString(),
          },
        ])
      } else {
        console.warn('DevTools Network API not available')
      }
      return
    }
    isPromiseBasedRef.current = api.isPromiseBased

    const handleRequestFinished = (request: DevToolsNetworkRequest) => {
      if (!isRecordingRef.current) return

      const id = `req-${++requestIdCounter}`
      const mimeType = request.response?.content?.mimeType || ''
      const url = request.request?.url || ''
      const rawSize = request.response?.content?.size ?? 0

      // 取得資源類型（Chrome 用 _resourceType，Firefox / Zen 由 Header / MIME / 副檔名推斷）
      const resourceType = inferResourceType(request)

      const networkRequest: NetworkRequest = {
        id,
        url,
        method: request.request?.method || 'GET',
        status: request.response?.status ?? 0,
        statusText: request.response?.statusText || '',
        time: Math.max(0, request.time || 0),
        size: rawSize > 0 ? rawSize : 0,
        mimeType,
        resourceType,
        requestHeaders: request.request?.headers || [],
        responseHeaders: request.response?.headers || [],
        requestBody: request.request?.postData?.text || null,
        responseBody: null, // 初始化為 null，點選時才懶載入
        startedDateTime: request.startedDateTime || '',
        serverIPAddress: request.serverIPAddress,
      }

      // 保存原生 Request 引用
      requestRefs.current.set(id, request)

      // 加入批次更新佇列
      pendingRequestsRef.current.push(networkRequest)

      if (updateTimerRef.current === null) {
        updateTimerRef.current = window.setTimeout(() => {
          const newReqs = [...pendingRequestsRef.current]
          pendingRequestsRef.current = []
          updateTimerRef.current = null
          if (newReqs.length > 0) {
            setRequests((prev) => [...prev, ...newReqs])
          }
        }, 150)
      }
    }

    const networkEvent = api.devtools.network.onRequestFinished
    const navigatedEvent = api.devtools.network.onNavigated

    const handleNavigated = () => {
      // 未開啟 Preserve log 時，換頁自動清空舊請求（貼近原生 DevTools Network）
      if (preserveLogRef.current) return
      clearUpdateTimer()
      pendingRequestsRef.current = []
      requestRefs.current.clear()
      inflightBodyRequestsRef.current.clear()
      setRequests([])
      onAutoClearRef.current?.()
    }

    networkEvent.addListener(handleRequestFinished)
    navigatedEvent?.addListener(handleNavigated)

    return () => {
      networkEvent.removeListener(handleRequestFinished)
      navigatedEvent?.removeListener(handleNavigated)
      clearUpdateTimer()
    }
  }, [])

  // 懶載入 Response Body（同時相容 Chrome callback 與 Firefox/Zen Promise）
  const fetchResponseBody = useCallback((id: string): Promise<string | null> => {
    // 1. 先確認是否已經載入過
    const target = requestsRef.current.find((r) => r.id === id)
    if (target && target.responseBody !== null) {
      return Promise.resolve(target.responseBody)
    }

    // 2. 檢查是否有正在進行的載入請求 (In-flight guard)
    const inflight = inflightBodyRequestsRef.current.get(id)
    if (inflight) {
      return inflight
    }

    // 3. 獲取原生的 Request 引用
    const nativeRequest = requestRefs.current.get(id)
    if (!nativeRequest) {
      return Promise.resolve(null)
    }

    // 4. 建立新的 Promise 進行非同步獲取並儲存
    const promise = readResponseContent(nativeRequest, isPromiseBasedRef.current).then((content) => {
      inflightBodyRequestsRef.current.delete(id)
      // content == null 代表 getContent 失敗。
      // 保留 responseBody = null 以允許之後重試，不要寫入 '' 毒化快取（否則會靜默產出空 mock）。
      // 注意：204/304/HEAD 等合法空 body 的 content 為 ''，仍走下方正常路徑寫入。
      if (content == null) {
        console.warn(`getContent failed for ${id}; response body left unloaded for retry.`)
        return null
      }
      setRequests((currentRequests) =>
        currentRequests.map((r) =>
          r.id === id ? { ...r, responseBody: content } : r
        )
      )
      return content
    })

    inflightBodyRequestsRef.current.set(id, promise)
    return promise
  }, [])

  const clearRequests = useCallback(() => {
    clearUpdateTimer()
    pendingRequestsRef.current = []
    requestRefs.current.clear()
    inflightBodyRequestsRef.current.clear()
    setRequests([])
  }, [])

  const toggleRecording = useCallback(() => {
    setIsRecording((prev) => !prev)
  }, [])

  const togglePreserveLog = useCallback(() => {
    setPreserveLog((prev) => !prev)
  }, [])

  return {
    requests,
    clearRequests,
    isRecording,
    toggleRecording,
    preserveLog,
    togglePreserveLog,
    fetchResponseBody,
  }
}
