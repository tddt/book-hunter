/** node:os 的浏览器实现 */
export function tmpdir(): string {
  return '/tmp'
}

export function platform(): string {
  return 'android'
}

export function homedir(): string {
  return '/data'
}

export default { tmpdir, platform, homedir }
