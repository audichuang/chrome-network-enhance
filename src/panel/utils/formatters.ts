export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1)
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export function formatTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0 ms'
  if (ms < 1) return '<1 ms'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export function getStatusColor(status: number): string {
  if (status >= 200 && status < 300) return 'text-emerald-400'
  if (status >= 300 && status < 400) return 'text-sky-400'
  if (status >= 400 && status < 500) return 'text-amber-400'
  if (status >= 500) return 'text-rose-400'
  return 'text-zinc-400'
}

export function getStatusBadgeClass(status: number): string {
  if (status >= 200 && status < 300) return 'bg-emerald-500/20 text-emerald-300 ring-1 ring-inset ring-emerald-400/35'
  if (status >= 300 && status < 400) return 'bg-sky-500/20 text-sky-300 ring-1 ring-inset ring-sky-400/35'
  if (status >= 400 && status < 500) return 'bg-amber-500/20 text-amber-300 ring-1 ring-inset ring-amber-400/35'
  if (status >= 500) return 'bg-rose-500/20 text-rose-300 ring-1 ring-inset ring-rose-400/35'
  return 'bg-slate-500/20 text-slate-300 ring-1 ring-inset ring-slate-400/35'
}

export function getMethodColor(method: string): string {
  switch (method.toUpperCase()) {
    case 'GET':
      return 'text-emerald-400'
    case 'POST':
      return 'text-amber-400'
    case 'PUT':
      return 'text-sky-400'
    case 'DELETE':
      return 'text-rose-400'
    case 'PATCH':
      return 'text-violet-400'
    default:
      return 'text-slate-400'
  }
}

export function getMethodBadgeClass(method: string): string {
  switch (method.toUpperCase()) {
    case 'GET':
      return 'bg-emerald-500/18 text-emerald-300 ring-1 ring-inset ring-emerald-400/30'
    case 'POST':
      return 'bg-amber-500/18 text-amber-300 ring-1 ring-inset ring-amber-400/30'
    case 'PUT':
      return 'bg-sky-500/18 text-sky-300 ring-1 ring-inset ring-sky-400/30'
    case 'DELETE':
      return 'bg-rose-500/18 text-rose-300 ring-1 ring-inset ring-rose-400/30'
    case 'PATCH':
      return 'bg-violet-500/18 text-violet-300 ring-1 ring-inset ring-violet-400/30'
    default:
      return 'bg-slate-500/20 text-slate-300 ring-1 ring-inset ring-slate-400/30'
  }
}

export function formatJson(str: string | null): string {
  if (!str) return ''
  try {
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return str
  }
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

export function extractPath(url: string): string {
  try {
    const parsed = new URL(url)
    return parsed.pathname + parsed.search
  } catch {
    return url
  }
}

export function extractName(url: string): string {
  try {
    const parsed = new URL(url)
    const segments = parsed.pathname.split('/').filter(Boolean)
    return segments.length > 0 ? segments[segments.length - 1] : parsed.pathname
  } catch {
    const parts = url.split('/')
    return parts[parts.length - 1] || url
  }
}
