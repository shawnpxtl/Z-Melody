import tips from './Tips'

let instance
let prevTips
let prevX = 0
let prevY = 0
let isDraging = false
let showTimer = null

const LANDMARK_TAGS = new Set(['SECTION', 'ASIDE', 'NAV', 'HEADER', 'MAIN', 'ARTICLE', 'BODY', 'HTML'])

const getTipText = el => {
  if (!el || !el.tagName || LANDMARK_TAGS.has(el.tagName)) return null
  return el.getAttribute('aria-label') && el.getAttribute('ignore-tip') == null ? el.getAttribute('aria-label') : null
}

const getTips = el =>
  el
    ? getTipText(el)
      ? getTipText(el)
      : el.parentNode === document.body || el.parentNode === document.documentElement
        ? null
        : getTips(el.parentNode)
    : null

const isContextMenuOpen = () => [...document.querySelectorAll('ul[role="toolbar"]')].some(ul => ul.getBoundingClientRect().width > 0 && window.getComputedStyle(ul).opacity !== '0')

const showTipsNow = event => {
  if (isDraging) return
  if (isContextMenuOpen()) return
  // Use the element actually under the pointer now, not a stale target from a click that opened a modal/detail view
  const currentTarget = (typeof event.clientX === 'number' && typeof event.clientY === 'number' && document.elementFromPoint(event.clientX, event.clientY)) || event.target
  if (!currentTarget) return
  const target = currentTarget.closest ? currentTarget.closest('ul[role="toolbar"]') : null
  if (target) return
  let msg = getTips(currentTarget)?.trim()
  if (!msg) return
  prevTips = msg
  instance = tips({
    message: msg,
    autoCloseTime: 10000,
    position: {
      top: event.y + 12,
      left: event.x + 8,
    },
  }, {
    beforeClose(closeInstance) {
      if (instance !== closeInstance) return
      prevTips = null
      instance = null
    },
  })
}

const showTips = event => {
  if (showTimer) clearTimeout(showTimer)
  showTimer = setTimeout(() => {
    showTimer = null
    showTipsNow(event)
  }, 400)
}
showTips.cancel = () => {
  if (showTimer) { clearTimeout(showTimer); showTimer = null }
}

const hideTips = () => {
  showTips.cancel()
  if (!instance) return
  instance.cancel()
}

const setTips = tips => {
  if (!instance) return
  instance.setTips(tips)
}

const updateTips = event => {
  if (isDraging) return
  if (!instance) return showTips(event)
  setTimeout(() => {
    let msg = getTips(event.target)
    if (!msg || prevTips === msg) return
    setTips(msg)
    prevTips = msg
  })
}

setTimeout(() => {
  document.body.addEventListener('mousemove', event => {
    if ((event.x == prevX && event.y == prevY) || isDraging) return
    prevX = event.x
    prevY = event.y
    hideTips()
    showTips(event)
  })

  document.body.addEventListener('click', updateTips)

  document.body.addEventListener('contextmenu', hideTips)

  window.app_event.on('focus', () => {
    hideTips()
  })
  window.app_event.on('dragStart', () => {
    isDraging = true
    hideTips()
  })
  window.app_event.on('dragEnd', () => {
    isDraging = false
  })
})
