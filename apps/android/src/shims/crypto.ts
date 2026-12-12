/** node:crypto 的浏览器实现：同步 createHash('sha1'|'sha256') + randomUUID */
import { sha1 } from '@noble/hashes/sha1'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'

type HashInput = string | Uint8Array | ArrayBuffer | ArrayBufferView | number[]

function toBytes(data: HashInput): Uint8Array {
  if (typeof data === 'string') return new TextEncoder().encode(data)
  if (data instanceof Uint8Array) return data
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  return Uint8Array.from(data)
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((n, c) => n + c.byteLength, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

export interface BrowserHash {
  update(data: HashInput): BrowserHash
  digest(encoding?: 'hex' | 'binary'): string | Uint8Array
}

export function createHash(algorithm: string): BrowserHash {
  const algo = algorithm.toLowerCase().replace('-', '')
  const chunks: Uint8Array[] = []
  const hash: BrowserHash = {
    update(data: HashInput): BrowserHash {
      chunks.push(toBytes(data))
      return hash
    },
    digest(encoding: 'hex' | 'binary' = 'binary'): string | Uint8Array {
      const all = concat(chunks)
      const bytes = algo === 'sha1' ? sha1(all) : algo === 'sha256' ? sha256(all) : sha256(all)
      return encoding === 'hex' ? bytesToHex(bytes) : bytes
    }
  }
  return hash
}

export function randomUUID(): string {
  return globalThis.crypto.randomUUID()
}

export default { createHash, randomUUID }
