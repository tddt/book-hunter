/**
 * electron 的浏览器实现：让桌面版 preload / ipc / services 原样跑在 WebView 里。
 *
 * 关键约定：
 *  - ipcMain.handle 与 ipcRenderer.invoke 共用同一个 handler 表（同进程，无序列化开销）；
 *  - invoke 会等 setIpcReady() 注入的启动 Promise，避免首屏早于 registerIpc 触发
 *    「No handler registered」（桌面版由主进程注册顺序保证，这里用等待显式保证）；
 *  - contextBridge 直接把 api 挂到 globalThis，window.api 形状与桌面版完全一致；
 *  - 事件（EventMap 11 个通道）走同进程总线，WindowEventBus.attach(fakeWin) 后等价。
 */
import { busOn, busEmit } from '../platform/events'
import { pickFiles, acceptFromFilters } from '../platform/picker'
import { stageFile } from '../platform/vfs'

type Handler = (event: unknown, ...args: unknown[]) => unknown | Promise<unknown>
type Listener = (event: unknown, payload: unknown) => void

const handlers = new Map<string, Handler>()
const subscriptions = new Map<string, Map<Listener, () => void>>()
let ready: Promise<void> = Promise.resolve()

/** bootstrap 注入启动 Promise，桌面版无此 API，仅 shim 内部使用 */
export function setIpcReady(promise: Promise<void>): void {
  ready = promise
}

export const ipcMain = {
  handle(channel: string, fn: Handler): void {
    handlers.set(channel, fn)
  },
  removeHandler(channel: string): void {
    handlers.delete(channel)
  }
}

export const ipcRenderer = {
  invoke(channel: string, ...args: unknown[]): Promise<unknown> {
    return ready.then(() => {
      const fn = handlers.get(channel)
      if (!fn) return Promise.reject(new Error(`No handler registered for '${channel}'`))
      return Promise.resolve(fn({}, ...args))
    })
  },

  on(channel: string, listener: Listener): typeof ipcRenderer {
    const unsubscribe = busOn(channel, (payload) => listener({}, payload))
    let byListener = subscriptions.get(channel)
    if (!byListener) {
      byListener = new Map<Listener, () => void>()
      subscriptions.set(channel, byListener)
    }
    byListener.set(listener, unsubscribe)
    return ipcRenderer
  },

  removeListener(channel: string, listener: Listener): typeof ipcRenderer {
    const byListener = subscriptions.get(channel)
    byListener?.get(listener)?.()
    byListener?.delete(listener)
    return ipcRenderer
  },

  send(channel: string, payload: unknown): void {
    busEmit(channel, payload)
  }
}

export const contextBridge = {
  exposeInMainWorld(key: string, api: unknown): void {
    ;(globalThis as unknown as Record<string, unknown>)[key] = api
  }
}

export const webUtils = {
  /** 同步契约：先登记 File，返回虚拟路径，字节在首次 readFile 时惰性取出 */
  getPathForFile(file: File): string {
    return stageFile(file)
  }
}

export const app = {
  isPackaged: true,
  getPath(name: string): string {
    if (name === 'userData') return '/data'
    if (name === 'exe') return '/data/书猎'
    return `/data/${name}`
  },
  getVersion(): string {
    return '2.3.1'
  },
  quit(): void {
    /* Android 由系统管理生命周期 */
  },
  requestSingleInstanceLock(): boolean {
    return true
  },
  whenReady(): Promise<void> {
    return Promise.resolve()
  },
  on(): void {
    /* no-op */
  }
}

export interface OpenDialogOptions {
  title?: string
  properties?: string[]
  filters?: { name: string; extensions: string[] }[]
}

export const dialog = {
  async showOpenDialog(options: OpenDialogOptions): Promise<{ canceled: boolean; filePaths: string[] }> {
    const props = options.properties || []
    // 「选择书库存放目录」是桌面专属能力，Android 书库固定在应用私有数据区
    if (props.includes('createDirectory')) return { canceled: true, filePaths: [] }
    const paths = await pickFiles({
      multiple: props.includes('multiSelections') || props.includes('openDirectory'),
      accept: acceptFromFilters(options.filters || [])
    })
    return { canceled: paths.length === 0, filePaths: paths }
  }
}

export const shell = {
  async openExternal(url: string): Promise<void> {
    window.open(url, '_blank', 'noopener,noreferrer')
  },
  async openPath(_path: string): Promise<string> {
    return ''
  }
}

export const nativeTheme = {
  themeSource: 'system' as 'system' | 'light' | 'dark',
  get shouldUseDarkColors(): boolean {
    if (this.themeSource === 'dark') return true
    if (this.themeSource === 'light') return false
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  },
  on(): typeof nativeTheme {
    return nativeTheme
  },
  removeListener(): typeof nativeTheme {
    return nativeTheme
  }
}

export const Menu = { setApplicationMenu(): void {} }
export const protocol = {
  registerSchemesAsPrivileged(): void {},
  registerFileProtocol(): void {}
}

/** 只被 type-only import 使用；保留导出避免打包期解析报错 */
export class BrowserWindow {
  isDestroyed(): boolean {
    return false
  }
}

export default {
  app, dialog, shell, nativeTheme, Menu, protocol, BrowserWindow,
  ipcMain, ipcRenderer, contextBridge, webUtils
}
