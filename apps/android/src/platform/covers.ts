/**
 * 封面 blob URL 注册表。
 *
 * 桌面版封面走 book://local/covers/... 自定义协议，WebView 没有这个 scheme。
 * 构建期把 api.ts#coverUrl 改读这里：
 *  - 写封面时（repository.writeCover -> writeFile）同步登记 blob URL；
 *  - 冷启动时 preloadCovers() 从 VFS 全量恢复，保证 Vue 首帧渲染就有封面；
 *  - 找不到时由 api.ts 回退到 placeholderCover 渐变占位图。
 */
import { vfs, pathBase } from './vfs'

const urls = new Map<string, string>()

function mimeOf(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'png': return 'image/png'
    case 'webp': return 'image/webp'
    case 'gif': return 'image/gif'
    case 'svg': return 'image/svg+xml'
    case 'jpeg':
    case 'jpg':
    default: return 'image/jpeg'
  }
}

export function registerCover(fileName: string, bytes: Uint8Array): void {
  if (!fileName || !bytes.byteLength) return
  const previous = urls.get(fileName)
  if (previous) URL.revokeObjectURL(previous)
  // 复制一份，避免 VFS 里复用的 ArrayBuffer 被后续写入改动
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  urls.set(fileName, URL.createObjectURL(new Blob([copy], { type: mimeOf(fileName) })))
}

export function coverUrlOf(fileName: string): string | undefined {
  return urls.get(fileName)
}

export function isCoverPath(path: string): boolean {
  return /\/covers\/[^/]+$/.test(path)
}

/** 冷启动：把已落盘的封面全部恢复成可加载 URL */
export async function preloadCovers(): Promise<void> {
  const keys = await vfs.keys('/')
  for (const key of keys) {
    if (!isCoverPath(key)) continue
    const rec = await vfs.getRecord(key)
    if (rec && rec.kind === 'file' && rec.bytes.byteLength) {
      registerCover(pathBase(key), rec.bytes)
    }
  }
}
