import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

/**
 * Android 版构建配置（只在本目录生效，桌面版 electron.vite.config.ts 不动）。
 *
 * 设计要点：**桌面版 src/main 一行不改**。
 * 通过 resolve.alias 把所有 `node:*` / `electron` 导入重定向到本目录的浏览器实现，
 * 于是组合根、领域服务、EPUB 解析器、全文索引全部原样编译进 WebView；
 * 渲染层同样原样复用，唯一的构建期变换是封面 URL（见 coverUrlPlugin）。
 */
const APP = path.dirname(fileURLToPath(import.meta.url))
const PROJECT = path.resolve(APP, '../..')
const SHIMS = path.join(APP, 'src/shims')
const SUBS = path.join(APP, 'src/substitutes')

const pos = (p: string): string => p.replace(/\\/g, '/')
const shim = (f: string): string => pos(path.join(SHIMS, f))
const sub = (f: string): string => pos(path.join(SUBS, f))

/**
 * 桌面版 pdf.ts / mobi.ts 用 `new Function('return import(specifier)')` 懒加载 ESM，
 * 在 WebView CSP 下会被拦、Vite 也无法静态打包。构建期替换为友好降级实现：
 * Android MVP 支持 EPUB / TXT，PDF / MOBI 明确提示用桌面版转码后导入。
 */
const SUBSTITUTES = new Map<string, string>([
  [pos(path.join(PROJECT, 'src/main/infra/formats/pdf.ts')), sub('pdf.ts')],
  [pos(path.join(PROJECT, 'src/main/infra/formats/mobi.ts')), sub('mobi.ts')]
])

function desktopSubstitutes(): Plugin {
  return {
    name: 'shulie-android-substitutes',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer || importer.startsWith('\0')) return null
      if (!source.startsWith('.') && !source.startsWith('/') && !path.isAbsolute(source)) return null
      let abs = path.resolve(path.dirname(importer), source)
      if (!path.extname(abs)) abs += '.ts'
      return SUBSTITUTES.get(pos(abs)) || null
    }
  }
}

/** 把 book://local/covers/... 换成 WebView 可用的 blob: URL，桌面源码零改动 */
function coverUrlPlugin(): Plugin {
  return {
    name: 'shulie-android-cover-url',
    enforce: 'pre',
    transform(code, id) {
      const clean = pos(id.split('?')[0] || '')
      if (!clean.endsWith('/src/renderer/src/api.ts')) return null
      const needle = '`book://local/covers/${encodeURIComponent(cover)}`'
      if (!code.includes(needle)) {
        throw new Error('[android] api.ts 的 coverUrl 与预期不符，请检查构建期变换')
      }
      const head = `import { coverUrlOf } from '@mobile-platform/covers'\n`
      const tail = `
/** 构建期注入：WebView 没有 book:// 协议，改读封面 blob URL 注册表 */
function mobileCoverUrl(name: string): string {
  return coverUrlOf(name) || placeholderCover('书')
}
`
      return { code: head + code.replace(needle, 'mobileCoverUrl(cover)') + tail, map: null }
    }
  }
}

/**
 * 桌面源码位于 <repo>/src/**，Rollup 默认沿 importer 目录逐级向上找裸模块，
 * 会落到 <repo>/node_modules。CI 只在 apps/android 执行 npm ci，仓库根没有
 * 依赖树，因此把裸模块显式指向本工程 node_modules，再交回 Vite 的解析链读取
 * package.json 的 exports / module 字段，选出正确的 ESM 入口。
 * 子路径（如 @noble/hashes/sha256）原样保留，别名与 node: / electron 不介入。
 */
function mobileBareModules(): Plugin {
  return {
    name: 'shulie-android-bare-modules',
    enforce: 'pre',
    resolveId(source, importer, options) {
      if (!importer || !source || source.startsWith('\0')) return null
      if (source.startsWith('.') || source.startsWith('/') || path.isAbsolute(source)) return null
      if (source.startsWith('node:') || source === 'electron') return null
      if (/^@(shared|renderer|main|mobile-platform)(\/|$)/.test(source)) return null
      const head = source.startsWith('@')
        ? source.split('/').slice(0, 2).join('/')
        : source.split('/')[0]
      if (!existsSync(path.join(APP, 'node_modules', head))) return null
      const candidate = pos(path.join(APP, 'node_modules', source))
      return this.resolve(candidate, importer, { ...options, skipSelf: true })
    }
  }
}

export default defineConfig({
  root: APP,
  base: './',
  plugins: [desktopSubstitutes(), coverUrlPlugin(), mobileBareModules(), vue()],
  define: { global: 'globalThis' },
  resolve: {
    alias: [
      { find: '@shared', replacement: pos(path.join(PROJECT, 'src/shared')) },
      { find: '@renderer', replacement: pos(path.join(PROJECT, 'src/renderer/src')) },
      { find: '@main', replacement: pos(path.join(PROJECT, 'src/main')) },
      { find: '@mobile-platform', replacement: pos(path.join(APP, 'src/platform')) },
      { find: /^node:fs\/promises$/, replacement: shim('fs-promises.ts') },
      { find: /^node:fs$/, replacement: shim('fs.ts') },
      { find: /^node:path$/, replacement: shim('path.ts') },
      { find: /^node:crypto$/, replacement: shim('crypto.ts') },
      { find: /^node:os$/, replacement: shim('os.ts') },
      { find: /^node:timers\/promises$/, replacement: shim('timers.ts') },
      { find: /^node:util$/, replacement: shim('util.ts') },
      { find: /^node:child_process$/, replacement: shim('child-process.ts') },
      { find: /^electron$/, replacement: shim('electron.ts') }
    ]
  },
  server: { host: '127.0.0.1', port: 5174, strictPort: false },
  build: {
    outDir: 'www',
    emptyOutDir: true,
    target: 'chrome100',
    // Android System WebView 版本参差，避免过新的语法特性
    cssTarget: 'chrome100',
    rollupOptions: { input: path.join(APP, 'index.html') }
  }
})
