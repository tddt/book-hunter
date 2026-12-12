/**
 * 用 <input type=file> 代替 Electron dialog.showOpenDialog。
 * 选中的每个 File 同步登记到 VFS，返回桌面版契约要求的「绝对路径」字符串数组，
 * ImportService / ToolsService 完全感知不到差异。
 */
import { stageFile } from './vfs'

export interface PickOptions {
  multiple?: boolean
  directory?: boolean
  accept?: string
}

/** 在 Capacitor WebView 中，原生侧通过 onShowFileChooser 接管这个 input */
export async function pickFiles(options: PickOptions = {}): Promise<string[]> {
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = options.multiple ?? true
  if (options.accept) input.accept = options.accept
  if (options.directory) {
    input.setAttribute('webkitdirectory', '')
    input.multiple = true
  }
  input.style.position = 'fixed'
  input.style.left = '-9999px'
  document.body.appendChild(input)

  try {
    const files = await new Promise<File[]>((resolve) => {
      let settled = false
      const done = (list: File[]): void => {
        if (settled) return
        settled = true
        resolve(list)
      }
      input.onchange = () => done(Array.from(input.files || []))
      // Android WebView 取消选择可能只触发 cancel，也可能都不触发，加兜底
      input.addEventListener('cancel', () => done([]), { once: true })
      input.click()
      window.setTimeout(() => {
        if (!settled && !input.files?.length) done([])
      }, 60000)
    })
    return files.map((file) => stageFile(file))
  } finally {
    input.remove()
  }
}

export function acceptFromFilters(filters: { extensions: string[] }[]): string {
  const exts = filters
    .flatMap((f) => f.extensions)
    .filter((e) => e && e !== '*')
    .map((e) => `.${e.replace(/^\./, '')}`)
  return [...new Set(exts)].join(',')
}
