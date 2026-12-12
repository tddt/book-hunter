/** node:timers/promises 的浏览器实现 */
export function setImmediate<T = void>(value?: T): Promise<T> {
  return new Promise<T>((resolve) => window.setTimeout(() => resolve(value as T), 0))
}

export function setTimeout<T = void>(ms = 0, value?: T): Promise<T> {
  return new Promise<T>((resolve) => window.setTimeout(() => resolve(value as T), ms))
}

export default { setImmediate, setTimeout }
