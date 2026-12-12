/**
 * Android Web 产物冒烟测试（Chrome DevTools Protocol）。
 *
 * 前置：
 *   npm run preview                   # 127.0.0.1:4173
 *   chrome --headless=new --remote-debugging-port=27777 <preview url>
 *          （避开 Windows TCP 排除端口段 9184-9283）
 *
 * 覆盖：桥接形状 -> app:ready -> Vue 挂载 -> 导入 EPUB -> 解析/封面 ->
 *       阅读字节与正文缓存 -> 全文检索 -> 阅读页渲染/全屏 -> 窄屏 tabbar -> 深色主题 ->
 *       触控滑动翻页 / 滚轮与热区回归 -> 返回书架让位恢复 -> 桌面宽度零回归。
 * 桌面与移动端共用同一阅读引擎，手势分支只对 pointerType==='touch' 生效。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CDP = process.env['CDP_PORT'] || '27777'
const APP_URL = process.env['APP_URL'] || 'http://127.0.0.1:4173/'
const fixture = readFileSync(path.join(HERE, 'fixtures/minimal.epub')).toString('base64')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function connect() {
  let targets = null
  for (let i = 0; i < 20; i += 1) {
    try {
      targets = await fetch(`http://127.0.0.1:${CDP}/json/list`).then((r) => r.json())
      break
    } catch {
      await sleep(300)
    }
  }
  if (!targets) throw new Error('连不上 Chrome DevTools，确认 --remote-debugging-port 已开启')
  const page = targets.find((t) => t.type === 'page' && t.url.includes(new URL(APP_URL).port)) ||
    targets.find((t) => t.type === 'page')
  if (!page) throw new Error('没有可用的页面 target')

  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = reject
  })

  let seq = 0
  const pending = new Map()
  const consoleErrors = []
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(msg.error.message))
      else resolve(msg.result)
    } else if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params?.exceptionDetails?.text || 'exception')
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      consoleErrors.push((msg.params.args || []).map((a) => a.value || a.description).join(' '))
    }
  }
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
  return { ws, send, consoleErrors }
}

async function main() {
  const { ws, send, consoleErrors } = await connect()
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Log.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 1, mobile: true
  })
  await send('Page.navigate', { url: APP_URL })
  await sleep(1800)
  // 每次跑都用干净书库，避免上一次的导入结果污染断言
  await send('Storage.clearDataForOrigin', {
    origin: new URL(APP_URL).origin,
    storageTypes: 'indexeddb,local_storage'
  })
  await send('Page.reload', { ignoreCache: true })
  await sleep(2200)

  const results = []
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', {
      expression: `(async () => { ${expr} })()`,
      awaitPromise: true,
      returnByValue: true
    })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''))
    return r.result.value
  }
  const check = async (name, expr, verify) => {
    try {
      const value = await evaluate(expr)
      const pass = verify ? verify(value) : true
      results.push({ name, pass, value })
    } catch (error) {
      results.push({ name, pass: false, value: String(error.message || error) })
    }
  }

  await check('window.api 桥接形状', `
    return {
      has: typeof window.api === 'object',
      fns: ['invoke','on','getFilePath'].every(k => typeof window.api?.[k] === 'function'),
      ua: navigator.userAgent.slice(0, 40)
    }`, (v) => v.has && v.fns)

  await check('app:ready', `
    const i = await window.api.invoke('app:ready');
    return { version: i.info.version, platform: i.info.platform, dataDir: i.info.dataDir }`,
    (v) => v.version === '2.3.1' && v.platform === 'android')

  await check('Vue 挂载 / 书架页', `
    return {
      mounted: (document.querySelector('#app')?.children.length || 0) > 0,
      library: !!document.querySelector('.library-view'),
      title: document.title
    }`, (v) => v.mounted && v.library)

  await check('窄屏底部 tabbar', `
    const t = document.querySelector('.tabbar');
    return { width: document.documentElement.clientWidth, display: t ? getComputedStyle(t).display : 'none' }`,
    (v) => v.width <= 640 && v.display !== 'none')

  const importExpr = `
    const b64 = '${fixture}';
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const file = new File([arr], 'minimal.epub', { type: 'application/epub+zip' });
    const p = window.api.getFilePath(file);
    const r = await window.api.invoke('import:paths', { paths: [p], copy: true });
    return { path: p, books: r.books.length, failed: r.failed, title: r.books[0]?.title, cover: r.books[0]?.cover }`

  let importResult = null
  try {
    importResult = await evaluate(importExpr)
    results.push({ name: '导入 EPUB（虚拟路径 -> 解析 -> 入库）', pass: importResult.books === 1 && importResult.failed.length === 0, value: importResult })
  } catch (error) {
    results.push({ name: '导入 EPUB（虚拟路径 -> 解析 -> 入库）', pass: false, value: String(error.message || error) })
  }

  await sleep(700)
  await check('书库快照 + 封面 blob URL', `
    const s = await window.api.invoke('library:list');
    const img = document.querySelector('.book-card img, .cover img, img[src^="blob:"]');
    return { count: s.books.length, cover: s.books[0]?.cover || '', blob: img?.src?.startsWith('blob:') || false }`,
    (v) => v.count === 1 && !!v.cover)

  await check('reader:load 字节 / reader:content 章节', `
    const s = await window.api.invoke('library:list');
    const id = s.books[0].id;
    const buf = await window.api.invoke('reader:load', id);
    const c = await window.api.invoke('reader:content', id);
    return { bytes: buf.byteLength, chapters: c?.chapters?.length || 0, hasText: (c?.chapters?.[0]?.text || '').includes('鸿蒙') }`,
    (v) => v.bytes > 1000 && v.chapters >= 1 && v.hasText)

  await check('全文检索（元数据 + 正文）', `
    const meta = await window.api.invoke('search:query', { text: '冒烟', limit: 10 });
    const full = await window.api.invoke('search:query', { text: '鸿蒙', content: true, limit: 10 });
    return { meta: meta.hits?.length ?? -1, full: full.hits?.length ?? -1, searchable: full.searchableBooks }`,
    (v) => v.meta >= 1 && v.full >= 1)

  await check('阅读页渲染（自研引擎 / CSS 多列）', `
    const s = await window.api.invoke('library:list');
    location.hash = '#/reader/' + s.books[0].id;
    await new Promise(r => setTimeout(r, 2200));
    const article = document.querySelector('.nr-article');
    const cs = article ? getComputedStyle(article) : null;
    return {
      article: !!article,
      text: (article?.textContent || '').includes('鸿蒙'),
      columns: cs?.columnWidth || cs?.columns || ''
    }`, (v) => v.article && v.text)

  // 阅读页是全屏页：tabbar / 侧栏 / 标题栏都退场，不能再给 tabbar 预留高度。
  // 这里量的是真实几何，不是 CSS 声明，能抓到「元素高度少一截」这类问题。
  await check('阅读页全屏（底部无 tabbar 留白）', `
    const shell = document.querySelector('.app-shell');
    const body = document.querySelector('.app-body');
    const root = document.querySelector('.reader-root');
    const nr = document.querySelector('.nr-root');
    const cs = getComputedStyle(shell);
    const rr = nr?.getBoundingClientRect();
    return {
      innerHeight: window.innerHeight,
      padBottom: parseFloat(cs.paddingBottom) || 0,
      appBodyHeight: Math.round(body.getBoundingClientRect().height),
      readerHeight: Math.round(root.getBoundingClientRect().height),
      nrBottom: rr ? Math.round(rr.bottom) : -1,
      gap: rr ? Math.round(window.innerHeight - rr.bottom) : -1,
      tabbar: !!document.querySelector('.tabbar')
    }`, (v) => v.padBottom === 0 && v.gap === 0 && !v.tabbar &&
      Math.abs(v.readerHeight - v.innerHeight) <= 1)

  await check('外观偏好持久化 + 主进程同步', `
    await window.api.invoke('settings:save', { theme: 'dark' });
    const saved = await window.api.invoke('settings:get');
    const native = await window.api.invoke('system:theme-set', 'dark');
    return { theme: saved.theme, nativeDark: native.dark }`,
    (v) => v.theme === 'dark' && v.nativeDark === true)

  // 首帧防闪链路：渲染层 bootstrapTheme() 从 localStorage 同步换肤
  try {
    await evaluate(`localStorage.setItem('shulie-theme', 'dark'); return true`)
    await send('Page.reload', { ignoreCache: true })
    await sleep(1800)
    results.push(await (async () => {
      const value = await evaluate(`return { theme: document.documentElement.dataset.theme, scheme: document.documentElement.style.colorScheme }`)
      return { name: '冷启动深色首帧（无白闪）', pass: value.theme === 'dark', value }
    })())
  } catch (error) {
    results.push({ name: '冷启动深色首帧（无白闪）', pass: false, value: String(error.message || error) })
  }

  // ---- 触控滑动翻页：用 CDP 派发真实 touch 事件，等价于真机手指 ----
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  await evaluate(`
    if (!document.querySelector('.nr-article')) {
      const id = (await window.api.invoke('library:list')).books[0].id;
      location.hash = '#/reader/' + id;
      await new Promise(r => setTimeout(r, 1800));
    }
    return true
  `)
  await sleep(600)

  const readPos = () => evaluate(`
    const flow = document.querySelector('.nr-flow');
    const zone = document.querySelector('.nr-next');
    const label = [...document.querySelectorAll('.muted')]
      .map(e => e.textContent || '').find(t => t.includes('第 ')) || '';
    return {
      transform: flow?.style.transform || '',
      label,
      touchAction: document.querySelector('.nr-root')
        ? getComputedStyle(document.querySelector('.nr-root')).touchAction : '',
      zoneWidth: zone ? Math.round(zone.getBoundingClientRect().width) : 0,
      hasArticle: !!document.querySelector('.nr-article')
    }
  `)
  const swipe = async (fromX, toX, fromY = 420, toY = 420, steps = 6) => {
    await send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: fromX, y: fromY, id: 1 }]
    })
    for (let i = 1; i <= steps; i += 1) {
      await send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{
          x: fromX + (toX - fromX) * i / steps,
          y: fromY + (toY - fromY) * i / steps,
          id: 1
        }]
      })
      await sleep(16)
    }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await sleep(480)
  }

  const before = await readPos()
  results.push({
    name: '触控环境就绪（touch-action / 窄屏热区）',
    pass: before.hasArticle && before.touchAction === 'none' && before.zoneWidth >= 30,
    value: before
  })

  await swipe(320, 90)
  const afterNext = await readPos()
  results.push({
    name: '左滑 -> 下一页',
    pass: afterNext.transform !== before.transform,
    value: { before: before.transform, after: afterNext.transform, label: afterNext.label }
  })

  await swipe(90, 320)
  const afterPrev = await readPos()
  results.push({
    name: '右滑 -> 回上一页',
    pass: afterPrev.transform === before.transform,
    value: { before: before.transform, after: afterPrev.transform, label: afterPrev.label }
  })

  await swipe(200, 178)                 // 22px 短滑，低于阈值
  await swipe(200, 200, 300, 520)      // 垂直滑，水平分量不足
  const afterNoise = await readPos()
  results.push({
    name: '短滑 / 垂直滑不误翻页',
    pass: afterNoise.transform === before.transform,
    value: { before: before.transform, after: afterNoise.transform }
  })

  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 420, deltaX: 0, deltaY: 120 })
  await sleep(480)
  const afterWheel = await readPos()
  results.push({
    name: '滚轮翻页未回归',
    pass: afterWheel.transform !== before.transform,
    value: { before: before.transform, after: afterWheel.transform }
  })

  await evaluate(`document.querySelector('.nr-prev')?.click(); return true`)
  await sleep(480)
  const afterZone = await readPos()
  results.push({
    name: '左右热区点击未回归',
    pass: afterZone.transform === before.transform,
    value: { before: before.transform, after: afterZone.transform, zoneWidth: before.zoneWidth }
  })

  // 条件化让位不能把书架页弄坏：离开阅读页后 tabbar 与 58px 让位都要回来
  await check('返回书架后 tabbar 让位恢复', `
    location.hash = '#/library';
    await new Promise(r => setTimeout(r, 1000));
    const shell = document.querySelector('.app-shell');
    const t = document.querySelector('.tabbar');
    return {
      padBottom: parseFloat(getComputedStyle(shell).paddingBottom) || 0,
      tabbar: !!t,
      display: t ? getComputedStyle(t).display : 'none'
    }`, (v) => v.padBottom === 58 && v.tabbar && v.display !== 'none')

  // 共享 CSS 改动不能影响桌面：>640px 时不该出现 tabbar，也不该有任何底部让位
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1200, height: 800, deviceScaleFactor: 1, mobile: false
  })
  await sleep(400)
  await check('桌面宽度零回归（侧栏 / 无 tabbar 让位）', `
    const shell = document.querySelector('.app-shell');
    const t = document.querySelector('.tabbar');
    const side = document.querySelector('.sidebar');
    return {
      width: document.documentElement.clientWidth,
      padBottom: parseFloat(getComputedStyle(shell).paddingBottom) || 0,
      tabbarDisplay: t ? getComputedStyle(t).display : 'none',
      sidebar: side ? getComputedStyle(side).display : 'none'
    }`, (v) => v.width > 640 && v.padBottom === 0 &&
      v.tabbarDisplay === 'none' && v.sidebar !== 'none')

  console.log('\n===== 书猎 Android Web 产物冒烟测试 =====')
  let failed = 0
  for (const r of results) {
    const flag = r.pass ? 'PASS' : 'FAIL'
    if (!r.pass) failed += 1
    console.log(`[${flag}] ${r.name}`)
    console.log('       ' + JSON.stringify(r.value))
  }
  console.log(`\n合计 ${results.length} 项，失败 ${failed} 项`)
  if (consoleErrors.length) {
    console.log('\n控制台错误（前 8 条）：')
    for (const e of consoleErrors.slice(0, 8)) console.log('  - ' + String(e).slice(0, 300))
  }
  ws.close()
  process.exit(failed ? 1 : 0)
}

main().catch((error) => {
  console.error('冒烟测试异常：', error)
  process.exit(1)
})
