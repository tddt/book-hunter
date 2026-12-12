/**
 * Android 启动装配。
 *
 * 与桌面版 src/main/index.ts 的差别只有「壳」：
 *  - 不创建 BrowserWindow / 启动屏 / 自定义协议，改用同进程 fakeWindow 转发事件；
 *  - createContainer() 与 registerIpc() 完全复用桌面版组合根与 57 个 handler；
 *  - ready Promise 保证 preload 挂上的 window.api.invoke 在 handler 注册完成前会等待。
 */
import { setIpcReady } from './shims/electron'
import { vfs } from './platform/vfs'
import { preloadCovers } from './platform/covers'
import { hydrateSyncMirror } from './shims/fs'
import { busEmit } from './platform/events'
import { createContainer } from '@main/container'
import { registerIpc } from '@main/ipc'
import { PATHS } from '@main/env'
import type { AppInfo } from '@shared/types'

let releaseReady!: () => void
const ready = new Promise<void>((resolve) => {
  releaseReady = resolve
})
setIpcReady(ready)

/** WindowEventBus 只依赖 isDestroyed / webContents.send，用最小对象满足接口 */
const fakeWindow = {
  isDestroyed: () => false,
  webContents: {
    isDestroyed: () => false,
    send: (channel: string, payload: unknown) => busEmit(channel, payload)
  }
}

async function start(): Promise<void> {
  try {
    await vfs.open()
    await hydrateSyncMirror()
    await preloadCovers()

    const container = await createContainer()
    container.events.attach(fakeWindow as never)
    registerIpc(container, {
      getWindow: () => fakeWindow as never,
      takePendingFiles: () => [],
      getAppInfo: async (): Promise<AppInfo> => ({
        version: '2.3.1',
        platform: 'android',
        isDev: false,
        dataDir: PATHS.data,
        libraryDir: PATHS.assets,
        associated: false
      })
    })
    releaseReady()
  } catch (error) {
    // 即使启动失败也要放开 invoke，让界面拿到明确报错而不是永久 pending
    releaseReady()
    const message = error instanceof Error ? error.message : String(error)
    console.error('[书猎 Android] 启动失败', error)
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('shulie:app-error', { detail: `启动失败：${message}` }))
    }, 600)
  }
}

export const bootstrap: Promise<void> = start()
