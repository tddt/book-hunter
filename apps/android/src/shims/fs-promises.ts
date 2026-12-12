/**
 * node:fs/promises 的浏览器实现（IndexedDB VFS）。
 *
 * 覆盖桌面版 src/main 全部调用：readFile / writeFile / mkdir / rename / unlink /
 * stat / readdir(withFileTypes) / copyFile / open(FileHandle.read) / access /
 * mkdtemp / rm。行为尽量贴 Node，尤其是 AtomicJsonStore 的 tmp+rename 原子写。
 */
import { vfs, pathBase } from '../platform/vfs'
import { registerCover, isCoverPath } from '../platform/covers'

const enc = new TextEncoder()
const dec = new TextDecoder()

type Data = string | Uint8Array | ArrayBuffer | ArrayBufferView

function toBytes(data: Data): Uint8Array {
  if (typeof data === 'string') return enc.encode(data)
  if (data instanceof Uint8Array) return data
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}

function stripTrailing(p: string): string {
  return p.replace(/\/+$/, '') || '/'
}

export function enoent(path: string): Error {
  const e = new Error(`ENOENT: no such file or directory, open '${path}'`) as Error & { code: string }
  e.code = 'ENOENT'
  return e
}

export async function readFile(path: string, encoding?: string | { encoding?: string }): Promise<Uint8Array | string> {
  const rec = await vfs.getRecord(stripTrailing(path))
  if (!rec || rec.kind !== 'file') throw enoent(path)
  const wantText = encoding === 'utf8' || (typeof encoding === 'object' && encoding?.encoding === 'utf8')
  if (wantText) return dec.decode(rec.bytes)
  // 返回 Uint8Array：ReaderService 依赖 .buffer / .byteOffset / .byteLength
  return rec.bytes
}

export async function writeFile(path: string, data: Data, _encoding?: string): Promise<void> {
  const bytes = toBytes(data)
  const key = stripTrailing(path)
  await vfs.put(key, bytes, 'file')
  // 封面同步登记 blob URL，保证 Vue 首帧就能显示
  if (isCoverPath(key)) registerCover(pathBase(key), bytes)
}

export async function mkdir(path: string, _options?: { recursive?: boolean }): Promise<void> {
  const key = stripTrailing(path)
  const existing = await vfs.getRecord(key)
  if (existing?.kind === 'dir') return
  await vfs.put(key, new Uint8Array(0), 'dir')
}

export async function rename(from: string, to: string): Promise<void> {
  const rec = await vfs.getRecord(stripTrailing(from))
  if (!rec) throw enoent(from)
  await vfs.put(stripTrailing(to), rec.bytes, rec.kind)
  await vfs.del(stripTrailing(from))
}

export async function unlink(path: string): Promise<void> {
  await vfs.del(stripTrailing(path))
}

export async function copyFile(from: string, to: string): Promise<void> {
  const rec = await vfs.getRecord(stripTrailing(from))
  if (!rec) throw enoent(from)
  await vfs.put(stripTrailing(to), rec.bytes, 'file')
}

export async function access(path: string): Promise<void> {
  const rec = await vfs.getRecord(stripTrailing(path))
  if (!rec) throw enoent(path)
}

export interface Stats {
  size: number
  isFile(): boolean
  isDirectory(): boolean
}

export async function stat(path: string): Promise<Stats> {
  const key = stripTrailing(path)
  const rec = await vfs.getRecord(key)
  if (rec) {
    const isDir = rec.kind === 'dir'
    return { size: isDir ? 0 : rec.bytes.byteLength, isFile: () => !isDir, isDirectory: () => isDir }
  }
  const children = await vfs.keys(`${key}/`)
  if (children.length) {
    return { size: 0, isFile: () => false, isDirectory: () => true }
  }
  throw enoent(path)
}

export interface Dirent {
  name: string
  isFile(): boolean
  isDirectory(): boolean
  isSymbolicLink(): boolean
}

export async function readdir(
  path: string,
  options?: { withFileTypes?: boolean }
): Promise<string[] | Dirent[]> {
  const key = stripTrailing(path)
  const prefix = `${key}/`
  const keys = await vfs.keys(prefix)
  const names = new Set<string>()
  for (const child of keys) {
    const rest = child.slice(prefix.length)
    const first = rest.split('/')[0]
    if (first && first !== '.dir') names.add(first)
  }
  const out: Dirent[] = []
  for (const name of names) {
    const full = `${prefix}${name}`
    const rec = await vfs.getRecord(full)
    const isDir = rec?.kind === 'dir' || (await vfs.keys(`${full}/`)).length > 0
    out.push({
      name,
      isFile: () => !isDir,
      isDirectory: () => isDir,
      isSymbolicLink: () => false
    })
  }
  return options?.withFileTypes ? out : out.map((d) => d.name)
}

export interface FileHandle {
  read(buffer: Uint8Array, offset: number, length: number, position: number): Promise<{ bytesRead: number; buffer: Uint8Array }>
  close(): Promise<void>
}

export async function open(path: string, _flags?: string): Promise<FileHandle> {
  const rec = await vfs.getRecord(stripTrailing(path))
  if (!rec || rec.kind !== 'file') throw enoent(path)
  return {
    async read(buffer, offset, length, position) {
      const slice = rec.bytes.subarray(position, position + length)
      buffer.set(slice, offset)
      return { bytesRead: slice.length, buffer }
    },
    async close() {
      /* VFS 无句柄资源 */
    }
  }
}

export async function mkdtemp(prefix: string): Promise<string> {
  const suffix = Math.random().toString(36).slice(2, 8)
  const dir = `${stripTrailing(prefix)}${suffix}`
  await mkdir(dir)
  return dir
}

export async function rm(path: string, _options?: { recursive?: boolean; force?: boolean }): Promise<void> {
  const key = stripTrailing(path)
  await vfs.del(key)
  await vfs.rmPrefix(`${key}/`)
}

export default { readFile, writeFile, mkdir, rename, unlink, copyFile, access, stat, readdir, open, mkdtemp, rm }
