/**
 * Android 构建期替换 src/main/infra/formats/pdf.ts。
 *
 * 原实现用 `new Function('return import(specifier)')` 懒加载 pdfjs-dist ESM：
 * WebView 的 CSP 会拦 new Function，Vite 也无法静态打包裸 specifier。
 * MVP 先明确降级；P1 可改为浏览器版 pdfjs + worker 后恢复 PDF 转码。
 */
import type { NormalizedBook } from '../../../../src/main/infra/formats/normalized'

export interface PdfParseOptions {
  fileName?: string
  password?: string
  pagesPerChapter?: number
}

export async function parsePdf(_bytes: Uint8Array, _options: PdfParseOptions = {}): Promise<NormalizedBook> {
  throw new Error('Android 版暂不支持 PDF 转码，请先用桌面版的格式转换工具转成 EPUB 再导入')
}
