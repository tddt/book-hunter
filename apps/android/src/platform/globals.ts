/**
 * 全局对象注入。必须作为 bootstrap 的第一个 import。
 *
 * 桌面版 src/main 里散落着 Node 全局：
 *  - Buffer.alloc / Buffer.from(...).toString('base64')（导入指纹、在线封面）
 *  - process.pid / process.platform / process.cwd() / process.env（原子写临时名、文件关联）
 * 这里用 feross/buffer + 一个最小化 process 提供等价行为，源码不用改。
 */
import { Buffer } from 'buffer'

const g = globalThis as unknown as Record<string, unknown>

g.Buffer = Buffer
g.process = {
  pid: 1,
  platform: 'android',
  argv: [],
  env: {},
  cwd: () => '/',
  resourcesPath: '/',
  versions: { node: '22.0.0' }
}

/** Android System WebView 版本参差，补齐 Promise.withResolvers */
if (typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
  ;(Promise as unknown as { withResolvers: <T>() => PromiseWithResolvers<T> }).withResolvers =
    function withResolvers<T>(): PromiseWithResolvers<T> {
      let resolve!: (value: T | PromiseLike<T>) => void
      let reject!: (reason?: unknown) => void
      const promise = new Promise<T>((res, rej) => {
        resolve = res
        reject = rej
      })
      return { promise, resolve, reject }
    }
}
