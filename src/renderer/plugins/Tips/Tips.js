import Tips from './Tips.vue'
import { createApp } from 'vue'

export default ({ position, message, autoCloseTime } = {}, props = {}) => {
  if (!position) return null
  const host = document.createElement('div')
  document.body.appendChild(host)

  let timer = null
  let closed = false
  let destroyed = false
  let proxy = null
  let app = null

  const clearTimer = () => {
    if (timer) { clearTimeout(timer); timer = null }
  }

  const destroy = () => {
    if (destroyed) return
    destroyed = true
    clearTimer()
    try { app && app.unmount() } catch (_) {}
    if (host.parentNode) host.parentNode.removeChild(host)
  }

  app = createApp(Tips, {
    afterLeave() { destroy() },
  })
  proxy = app.mount(host)

  proxy.visible = true
  proxy.message = message || ''
  proxy.position.top = position.top || 0
  proxy.position.left = position.left || 0

  const scheduleAutoClose = (time) => {
    clearTimer()
    if (!time) return
    timer = setTimeout(() => handle.cancel(), time)
  }

  const handle = {
    cancel: () => {
      if (closed) return
      closed = true
      clearTimer()
      try { props.beforeClose && props.beforeClose(handle) } catch (_) {}
      if (proxy) proxy.visible = false
      // 兜底：即使过渡 after-leave 未触发，也在 400ms 后强制清理 DOM
      setTimeout(destroy, 400)
    },
    setTips: (text) => {
      if (closed || !proxy) return
      proxy.message = text
      scheduleAutoClose(autoCloseTime)
    },
  }

  scheduleAutoClose(autoCloseTime)
  return handle
}
