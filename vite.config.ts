import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const FIREFOX_GECKO_SETTINGS = {
  gecko: {
    id: 'network-enhance@audichuang.github.io',
    strict_min_version: '128.0',
  },
}

export default defineConfig(({ mode }) => {
  const isFirefox = mode === 'firefox'
  const outDir = isFirefox ? 'dist-firefox' : 'dist'

  return {
    plugins: [
      tailwindcss(),
      react(),
      {
        name: 'copy-extension-files',
        closeBundle() {
          const manifestPath = resolve(__dirname, 'manifest.json')
          const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'))

          if (isFirefox) {
            manifest.browser_specific_settings = FIREFOX_GECKO_SETTINGS
          }

          writeFileSync(
            resolve(__dirname, outDir, 'manifest.json'),
            JSON.stringify(manifest, null, 2) + '\n',
            'utf-8'
          )

          const iconsDir = resolve(__dirname, outDir, 'icons')
          if (!existsSync(iconsDir)) {
            mkdirSync(iconsDir, { recursive: true })
          }
          for (const icon of ['icon16.png', 'icon48.png', 'icon128.png']) {
            copyFileSync(
              resolve(__dirname, 'icons', icon),
              resolve(iconsDir, icon)
            )
          }
        },
      },
    ],
    build: {
      outDir,
      rollupOptions: {
        input: {
          panel: resolve(__dirname, 'src/panel/index.html'),
          devtools: resolve(__dirname, 'src/devtools/devtools.html'),
        },
        output: {
          entryFileNames: 'assets/[name].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
      emptyOutDir: true,
    },
  }
})
