/**
 * 用桌面版 assets/icon.png 生成 Android 各密度启动图标。
 *
 * 不依赖 Pillow / ImageMagick：借助已启动的 Chrome CDP，用 <canvas> 缩放并导出 PNG。
 * 前置：chrome --headless=new --remote-debugging-port=27777 <任意页面>
 *
 * 产出：
 *  - mipmap-{mdpi..xxxhdpi}/ic_launcher.png        方形
 *  - mipmap-{mdpi..xxxhdpi}/ic_launcher_round.png  圆形裁剪
 *  - mipmap-{mdpi..xxxhdpi}/ic_launcher_foreground.png  自适应图标前景（内容居中留白）
 *  - values/ic_launcher_background.xml             暖白 #F7F5F0
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const APP = path.resolve(HERE, '..')
const PROJECT = path.resolve(APP, '../..')
const RES = path.join(APP, 'android/app/src/main/res')
const CDP = process.env['CDP_PORT'] || '27777'
const icon = readFileSync(path.join(PROJECT, 'assets/icon.png')).toString('base64')

const DENSITIES = [
  { dir: 'mipmap-mdpi', launcher: 48, foreground: 108 },
  { dir: 'mipmap-hdpi', launcher: 72, foreground: 162 },
  { dir: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
  { dir: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
  { dir: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 }
]

async function connect() {
  const targets = await fetch(`http://127.0.0.1:${CDP}/json/list`).then((r) => r.json())
  const page = targets.find((t) => t.type === 'page')
  if (!page) throw new Error('没有可用的 Chrome 页面')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = reject
  })
  let seq = 0
  const pending = new Map()
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)
    }
  }
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
  return { ws, send }
}

async function main() {
  const { ws, send } = await connect()
  await send('Runtime.enable')

  const expression = `(async () => {
    const img = new Image();
    img.src = 'data:image/png;base64,${icon}';
    await img.decode();
    const make = (size, round, foreground) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      if (round) {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
      }
      // 自适应图标前景：内容缩到 62%，四周留透明安全区
      const scale = foreground ? 0.62 : 1;
      const d = size * scale;
      ctx.drawImage(img, (size - d) / 2, (size - d) / 2, d, d);
      return c.toDataURL('image/png').split(',')[1];
    };
    const out = {};
    for (const item of ${JSON.stringify(DENSITIES)}) {
      out[item.dir] = {
        launcher: make(item.launcher, false, false),
        round: make(item.launcher, true, false),
        foreground: make(item.foreground, false, true)
      };
    }
    return out;
  })()`

  const result = await send('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true
  })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
  const data = result.result.value

  for (const item of DENSITIES) {
    const dir = path.join(RES, item.dir)
    mkdirSync(dir, { recursive: true })
    for (const [name, b64] of Object.entries(data[item.dir])) {
      const file = name === 'launcher' ? 'ic_launcher.png' : name === 'round' ? 'ic_launcher_round.png' : 'ic_launcher_foreground.png'
      writeFileSync(path.join(dir, file), Buffer.from(b64, 'base64'))
    }
    console.log(`[icon] ${item.dir}: ${item.launcher}px / foreground ${item.foreground}px`)
  }

  writeFileSync(
    path.join(RES, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#F7F5F0</color>\n</resources>\n`
  )
  console.log('[icon] values/ic_launcher_background.xml -> #F7F5F0')
  ws.close()
}

main().catch((error) => {
  console.error('生成图标失败：', error)
  process.exit(1)
})
