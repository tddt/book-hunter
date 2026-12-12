/** node:util 的浏览器实现：只覆盖桌面版用到的 promisify */
export function promisify(fn: (...args: unknown[]) => unknown): (...args: unknown[]) => Promise<unknown> {
  return (...args: unknown[]) =>
    new Promise<unknown>((resolve, reject) => {
      const callback = (error: unknown, value?: unknown): void => {
        if (error) reject(error)
        else resolve(value)
      }
      try {
        fn(...args, callback)
      } catch (error) {
        reject(error)
      }
    })
}

export default { promisify }
