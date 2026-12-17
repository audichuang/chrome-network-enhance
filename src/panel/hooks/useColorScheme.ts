import { useEffect, useState } from 'react'
import { ColorScheme, resolveColorScheme, resolveDevToolsApi } from '../utils/devtoolsApi'

const DARK_QUERY = '(prefers-color-scheme: dark)'

function readInitialScheme(): ColorScheme {
  const themeName = resolveDevToolsApi()?.devtools.panels?.themeName
  return resolveColorScheme(themeName, window.matchMedia(DARK_QUERY).matches)
}

/**
 * 跟隨 DevTools／系統深淺主題，並寫入 <html data-theme> 供 index.css 切換色票。
 * - Firefox / Zen：onThemeChanged 即時通知。
 * - Chrome：themeName 只在載入時可讀，執行中改以系統 prefers-color-scheme 變化觸發切換。
 */
export function useColorScheme(): ColorScheme {
  const [scheme, setScheme] = useState<ColorScheme>(readInitialScheme)

  useEffect(() => {
    document.documentElement.dataset.theme = scheme
  }, [scheme])

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY)
    const onMediaChange = (e: MediaQueryListEvent) => setScheme(e.matches ? 'dark' : 'light')
    media.addEventListener('change', onMediaChange)

    const themeEvent = resolveDevToolsApi()?.devtools.panels?.onThemeChanged
    const onThemeChanged = (themeName: string) => setScheme(resolveColorScheme(themeName, media.matches))
    themeEvent?.addListener(onThemeChanged)

    return () => {
      media.removeEventListener('change', onMediaChange)
      themeEvent?.removeListener(onThemeChanged)
    }
  }, [])

  return scheme
}
