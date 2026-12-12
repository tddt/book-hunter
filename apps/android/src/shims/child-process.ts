/**
 * node:child_process 的浏览器实现。
 * 桌面版只用它跑 reg.exe 做 Windows 文件关联；Android 上 getAssociationState()
 * 会因为 process.platform !== 'win32' 提前返回，所以这里直接拒绝即可。
 */
export function execFile(): never {
  throw new Error('Android 版不支持执行外部进程')
}

export default { execFile }
