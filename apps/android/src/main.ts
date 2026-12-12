/**
 * Android 应用入口。
 *
 * 执行顺序不能变：
 *  1) globals   —— 注入 Buffer / process / Promise.withResolvers；
 *  2) preload   —— 通过 contextBridge 把 window.api 挂好（同步，形状与桌面版一致）；
 *  3) bootstrap —— 装配组合根、注册 IPC handler（异步，invoke 内部会等待）；
 *  4) renderer  —— 原样挂载桌面版 Vue 应用。
 */
import './platform/globals'
import '../../../src/preload/index'
import './bootstrap'
import '@renderer/main'
