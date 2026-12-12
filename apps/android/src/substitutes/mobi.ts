/**
 * Android 构建期替换 src/main/infra/formats/mobi.ts。
 * 原实现依赖解析库把内嵌图片写到临时目录 + ESM 动态 import，WebView 侧不成立。
 */
import type { ImportFormat, NormalizedBook } from '../../../../src/main/infra/formats/normalized'

export interface MobiParseOptions {
  fileName?: string
  format?: ImportFormat
}

export async function parseMobi(_bytes: Uint8Array, _options: MobiParseOptions = {}): Promise<NormalizedBook> {
  throw new Error('Android 版暂不支持 MOBI / AZW3 转码，请先用桌面版转成 EPUB 再导入')
}
