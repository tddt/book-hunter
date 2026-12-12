/** node:path 的浏览器实现：统一按 POSIX 语义，桌面版 PATHS 生成的都是 /data/... 路径 */
export const sep = '/'
export const delimiter = ':'

export function normalize(p: string): string {
  const absolute = p.startsWith('/')
  const out: string[] = []
  for (const part of p.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (out.length && out[out.length - 1] !== '..') out.pop()
      else if (!absolute) out.push('..')
      continue
    }
    out.push(part)
  }
  const body = out.join('/')
  if (absolute) return `/${body}`
  return body || '.'
}

export function join(...parts: string[]): string {
  return normalize(parts.filter((p) => p !== undefined && p !== null && p !== '').join('/'))
}

export function resolve(...parts: string[]): string {
  return normalize(`/${parts.filter(Boolean).join('/')}`)
}

export function dirname(p: string): string {
  const n = normalize(p)
  if (n === '/') return '/'
  const i = n.lastIndexOf('/')
  if (i < 0) return '.'
  if (i === 0) return '/'
  return n.slice(0, i)
}

export function basename(p: string, ext?: string): string {
  const n = normalize(p)
  const name = n.slice(n.lastIndexOf('/') + 1)
  if (ext && name.endsWith(ext) && name.length > ext.length) return name.slice(0, -ext.length)
  return name
}

export function extname(p: string): string {
  const name = basename(p)
  const i = name.lastIndexOf('.')
  return i > 0 ? name.slice(i) : ''
}

export function isAbsolute(p: string): boolean {
  return p.startsWith('/')
}

export const posix = { sep, normalize, join, resolve, dirname, basename, extname, isAbsolute }
export default { sep, delimiter, normalize, join, resolve, dirname, basename, extname, isAbsolute, posix }
