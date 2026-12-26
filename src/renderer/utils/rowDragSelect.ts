import { ref, onBeforeUnmount } from '@common/utils/vueTools'

interface RowDragSelectOptions {
  onRangeSelect: (anchor: number, hover: number, additive: boolean) => void
  getScrollContainer?: () => HTMLElement | null
}

/**
 * 行拖动多选（按住左键拖过多行连续选中，支持 Ctrl 追加与边缘自动滚动）。
 * 行元素需带 data-row-idx="索引" 属性。
 */
export const useRowDragSelect = (options: RowDragSelectOptions) => {
  const isDragging = ref(false)
  let anchorIndex = 0
  let additive = false
  let startX = 0
  let startY = 0
  let lastX = 0
  let lastY = 0
  let moved = false
  let justDragged = false
  let edgeDir = 0
  let rafId = 0

  const updateAtPoint = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest('[data-row-idx]')
    if (!el) return
    const hoverIndex = Number((el as HTMLElement).dataset.rowIdx)
    if (!Number.isFinite(hoverIndex)) return
    options.onRangeSelect(anchorIndex, hoverIndex, additive)
  }

  const updateEdgeDir = () => {
    const sc = options.getScrollContainer?.()
    if (!sc) {
      edgeDir = 0
      return
    }
    const rect = sc.getBoundingClientRect()
    if (lastY > rect.top && lastY < rect.top + 28) edgeDir = -1
    else if (lastY < rect.bottom && lastY > rect.bottom - 28) edgeDir = 1
    else edgeDir = 0
  }

  const tick = () => {
    if (!isDragging.value) return
    if (edgeDir !== 0) {
      const sc = options.getScrollContainer?.()
      if (sc) sc.scrollTop += edgeDir * 14
      updateAtPoint(lastX, lastY)
    }
    rafId = window.requestAnimationFrame(tick)
  }

  const stopDrag = () => {
    if (!isDragging.value) return
    isDragging.value = false
    edgeDir = 0
    if (rafId) window.cancelAnimationFrame(rafId)
    rafId = 0
    document.removeEventListener('mousemove', onMove, true)
    document.removeEventListener('mouseup', stopDrag, true)
    document.body.classList.remove('zune-row-dragging')
    if (moved) {
      justDragged = true
      window.setTimeout(() => { justDragged = false }, 120)
    }
  }

  const onMove = (event: MouseEvent) => {
    if (!isDragging.value) return
    lastX = event.clientX
    lastY = event.clientY
    if (!moved && Math.hypot(lastX - startX, lastY - startY) > 3) moved = true
    if (!moved) return
    updateAtPoint(lastX, lastY)
    updateEdgeDir()
  }

  const startDrag = (event: MouseEvent, index: number, additiveMode = false) => {
    if (event.button !== 0) return
    const target = event.target as HTMLElement | null
    if (target?.closest('button, a, input, [data-no-drag-select]')) {
      // 自定义整行 <button> 在调用处自行处理，这里只排除行内嵌套按钮
      if (target.closest('[data-row-idx]') !== target.closest('button, a, input, [data-no-drag-select]')) return
      if (target.closest('a, input, [data-no-drag-select]')) return
    }
    justDragged = false
    anchorIndex = index
    additive = additiveMode
    startX = lastX = event.clientX
    startY = lastY = event.clientY
    moved = false
    edgeDir = 0
    isDragging.value = true
    document.body.classList.add('zune-row-dragging')
    document.addEventListener('mousemove', onMove, true)
    document.addEventListener('mouseup', stopDrag, true)
    rafId = window.requestAnimationFrame(tick)
  }

  // 拖动结束后紧跟的那一次 click 不再做单行重置选中
  const consumeDragClick = () => {
    if (!justDragged) return false
    justDragged = false
    return true
  }

  onBeforeUnmount(() => {
    isDragging.value = false
    if (rafId) window.cancelAnimationFrame(rafId)
    document.removeEventListener('mousemove', onMove, true)
    document.removeEventListener('mouseup', stopDrag, true)
    document.body.classList.remove('zune-row-dragging')
  })

  return { isDragging, startDrag, consumeDragClick }
}
