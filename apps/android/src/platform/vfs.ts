/**
 * 浏览器虚拟文件系统（IndexedDB）。
 *
 * 桌面版所有落盘路径都由 src/main/env.ts 的 PATHS 生成（/data/library/...），
 * 这里用扁平 key -> {bytes, kind} 的模型原样承接，于是 AtomicJsonStore 的
 * 「写 .tmp 再 rename」原子语义、MiniSearch 索引持久化、正文缓存都不用改一行。
 *
 * 另有一层 staged 内存区：文件选择器 / 拖拽拿到的是 File 对象，
 * getFilePath() 必须同步返回路径（preload 契约如此），因此先同步登记，
 * 等真正 readFile / stat 时再惰性读取字节。
 */
const DB_NAME = 'shulie-bookhunter-vfs'
const DB_VERSION = 1
const STORE = 'files'

export interface VfsRecord {
  bytes: Uint8Array
  kind: 'file' | 'dir'
}

interface StagedRecord {
  file?: File
  bytes?: Uint8Array
  size: number
}

const staged = new Map<string, StagedRecord>()
let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'path' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'))
    })
  }
  return dbPromise
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode)
        const req = run(transaction.objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error || new Error('书库读写失败'))
      })
  )
}

/** 同步登记一个 File，返回可用于 import:paths 的虚拟绝对路径 */
export function stageFile(file: File): string {
  const safe = (file.name || 'book.epub').replace(/[\\/:*?"<>|]/g, '_')
  const path = `/__picker__/${randomId()}/${safe}`
  staged.set(path, { file, size: file.size })
  return path
}

/** 同步登记一段内存字节（供测试与内部工具使用） */
export function stageBytes(bytes: Uint8Array, name: string): string {
  const path = `/__picker__/${randomId()}/${name.replace(/[\\/:*?"<>|]/g, '_')}`
  staged.set(path, { bytes, size: bytes.byteLength })
  return path
}

function randomId(): string {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

async function stagedBytes(rec: StagedRecord): Promise<Uint8Array> {
  if (rec.bytes) return rec.bytes
  if (rec.file) {
    rec.bytes = new Uint8Array(await rec.file.arrayBuffer())
    return rec.bytes
  }
  return new Uint8Array(0)
}

export const vfs = {
  async open(): Promise<void> {
    await openDb()
  },

  async getRecord(path: string): Promise<VfsRecord | null> {
    const s = staged.get(path)
    if (s) return { bytes: await stagedBytes(s), kind: 'file' }
    const row = await tx<{ path: string; bytes: Uint8Array; kind: 'file' | 'dir' } | undefined>(
      'readonly',
      (store) => store.get(path) as IDBRequest<{ path: string; bytes: Uint8Array; kind: 'file' | 'dir' } | undefined>
    )
    if (!row) return null
    return { bytes: row.bytes || new Uint8Array(0), kind: row.kind || 'file' }
  },

  async put(path: string, bytes: Uint8Array, kind: 'file' | 'dir' = 'file'): Promise<void> {
    staged.delete(path)
    await tx('readwrite', (store) => store.put({ path, bytes, kind }) as IDBRequest<IDBValidKey>)
  },

  async del(path: string): Promise<void> {
    staged.delete(path)
    await tx('readwrite', (store) => store.delete(path) as unknown as IDBRequest<undefined>)
  },

  /** 只遍历 key，不把 EPUB 二进制拉进内存 */
  async keys(prefix: string): Promise<string[]> {
    const db = await openDb()
    return new Promise<string[]>((resolve, reject) => {
      const out: string[] = []
      const transaction = db.transaction(STORE, 'readonly')
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`)
      const req = transaction.objectStore(STORE).openKeyCursor(range)
      req.onsuccess = () => {
        const cursor = req.result
        if (!cursor) return resolve(out)
        out.push(String(cursor.key))
        cursor.continue()
      }
      req.onerror = () => reject(req.error || new Error('书库目录读取失败'))
    })
  },

  async rmPrefix(prefix: string): Promise<void> {
    const keys = await vfs.keys(prefix)
    for (const key of keys) await vfs.del(key)
  },

  async size(path: string): Promise<number> {
    const s = staged.get(path)
    if (s) return s.size
    const rec = await vfs.getRecord(path)
    return rec?.bytes.byteLength || 0
  }
}

export function pathBase(path: string): string {
  const parts = path.split('/')
  return parts[parts.length - 1] || ''
}
