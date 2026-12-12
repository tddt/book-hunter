/**
 * 同进程事件总线。
 *
 * 桌面版 WindowEventBus 通过 BrowserWindow.webContents.send 推事件，
 * Android 版 main 与 renderer 跑在同一个 WebView 里，直接用监听器集合转发，
 * 于是 EventMap 的 11 个事件（导入进度、书库变更、翻译进度…）语义完全不变。
 */
type Handler = (payload: unknown) => void

const listeners = new Map<string, Set<Handler>>()

export function busOn(channel: string, handler: Handler): () => void {
  let set = listeners.get(channel)
  if (!set) {
    set = new Set<Handler>()
    listeners.set(channel, set)
  }
  set.add(handler)
  return () => {
    set?.delete(handler)
    if (set && set.size === 0) listeners.delete(channel)
  }
}

export function busEmit(channel: string, payload: unknown): void {
  const set = listeners.get(channel)
  if (!set) return
  // 复制一份，允许监听器在回调里取消订阅
  for (const handler of [...set]) {
    try {
      handler(payload)
    } catch (error) {
      console.error(`[事件 ${channel}]`, error)
    }
  }
}
