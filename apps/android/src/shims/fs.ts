/**
 * node:fs 同步 API 的浏览器实现。
 *
 * 桌面版只有三处同步 IO：
 *  - env.ts#PATHS.ensure()  -> mkdirSync（VFS 是扁平 key，无需真实建目录）
 *  - theme.ts               -> 读写 theme-pref.json（首帧外观快照，极小文件）
 *  - window.ts              -> 读写 window-state.json（Android 不导入 window.ts）
 * 因此用内存镜像 + 异步回写 VFS 即可；真值始终在 library.json 的 AppSettings.theme。
 */
import { vfs } from '../platform/vfs'

const mirror = new Map<string, Uint8Array>()
const enc = new TextEncoder()
const dec = new TextDecoder()

function key(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

/** bootstrap 阶段把已持久化的小文件读回内存镜像 */
export async function hydrateSyncMirror(): Promise<void> {
  for (const name of ['/data/theme-pref.json', '/data/window-state.json']) {
    const rec = await vfs.getRecord(name)
    if (rec?.kind === 'file') mirror.set(name, rec.bytes)
  }
}

export function existsSync(path: string): boolean {
  if (mirror.has(key(path))) return true
  // 同步接口查不到 IndexedDB；由 hydrateSyncMirror 保证启动后的可见性
  return false
}

export function readFileSync(path: string, encoding?: string): string | Uint8Array {
  const bytes = mirror.get(key(path))
  if (!bytes) throw new Error(`ENOENT: no such file or directory, open '${path}'`)
  return encoding === 'utf8' ? dec.decode(bytes) : bytes
}

export function writeFileSync(path: string, data: string | Uint8Array, _encoding?: string): void {
  const k = key(path)
  const bytes = typeof data === 'string' ? enc.encode(data) : data
  mirror.set(k, bytes)
  void vfs.put(k, bytes, 'file').catch(() => undefined)
}

export function mkdirSync(_path: string, _options?: { recursive?: boolean }): void {
  /* VFS 扁平存储，目录按需由 key 前缀推导 */
}

export function unlinkSync(path: string): void {
  mirror.delete(key(path))
  void vfs.del(key(path)).catch(() => undefined)
}

export default { existsSync, readFileSync, writeFileSync, mkdirSync, unlinkSync }
