import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor 8 / Android 配置。
 *
 * - webDir 指向 Vite 产物 www/，与桌面版 out/renderer 完全隔离；
 * - androidScheme 用 http，页面从 http://localhost 加载，hash 路由与 CSP 都按同源处理；
 * - 不配置 server.url：发布包永远使用随包静态资源，开发态才用 `npm run dev` 在浏览器调试。
 */
const config: CapacitorConfig = {
  appId: 'io.github.tddt.bookhunter',
  appName: '书猎',
  webDir: 'www',
  server: {
    androidScheme: 'http'
  },
  android: {
    // 在线取书 / 翻译适配器会访问 https 书源；AllowMixedContent 只作用于 WebView，
    // 真正跨域仍需后续接入 CapacitorHttp 原生转发（见交付说明 P1）。
    allowMixedContent: false,
    backgroundColor: '#F7F5F0'
  }
}

export default config
