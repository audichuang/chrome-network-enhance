import { resolveDevToolsApi } from '../panel/utils/devtoolsApi'

const api = resolveDevToolsApi()

if (api?.devtools.panels) {
  // 前導斜線確保 Chrome 與 Firefox / Zen 皆從擴充套件根目錄解析
  const iconPath = '/icons/icon16.png'
  const pagePath = '/src/panel/index.html'
  if (api.isPromiseBased) {
    void Promise.resolve(api.devtools.panels.create('ReqBox', iconPath, pagePath)).then(() => {
      console.log('ReqBox panel created')
    })
  } else {
    api.devtools.panels.create('ReqBox', iconPath, pagePath, () => {
      console.log('ReqBox panel created')
    })
  }
}
