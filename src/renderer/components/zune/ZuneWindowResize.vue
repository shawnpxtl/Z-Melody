<template>
  <div v-if="canResize" :class="$style.root" aria-hidden="true">
    <div :class="[$style.handle, $style['edge-n']]" data-resize="n" @pointerdown="startResize('n', $event)" />
    <div :class="[$style.handle, $style['edge-s']]" data-resize="s" @pointerdown="startResize('s', $event)" />
    <div :class="[$style.handle, $style['edge-e']]" data-resize="e" @pointerdown="startResize('e', $event)" />
    <div :class="[$style.handle, $style['edge-w']]" data-resize="w" @pointerdown="startResize('w', $event)" />
    <div :class="[$style.handle, $style['edge-ne']]" data-resize="ne" @pointerdown="startResize('ne', $event)" />
    <div :class="[$style.handle, $style['edge-nw']]" data-resize="nw" @pointerdown="startResize('nw', $event)" />
    <div :class="[$style.handle, $style['edge-se']]" data-resize="se" @pointerdown="startResize('se', $event)" />
    <div :class="[$style.handle, $style['edge-sw']]" data-resize="sw" @pointerdown="startResize('sw', $event)" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount } from '@common/utils/vueTools'
import { rendererSend } from '@common/rendererIpc'
import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'
import { isMiniPlayer } from './miniPlayer'
import { isWindowFullScreen, isWindowMaximized } from './windowState'

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

const MIN_W = 1248
const MIN_H = 786
const canResize = computed(() => !isMiniPlayer.value && !isWindowMaximized.value && !isWindowFullScreen.value)

interface DragState {
  dir: ResizeDir
  startX: number
  startY: number
  x: number
  y: number
  w: number
  h: number
}
let dragging: DragState | null = null
let rafPending = false
let pendingDelta: { dx: number, dy: number } | null = null

const flushBounds = () => {
  rafPending = false
  if (!dragging || !pendingDelta) return
  const { dx, dy } = pendingDelta
  pendingDelta = null
  let x = dragging.x
  let y = dragging.y
  let w = dragging.w
  let h = dragging.h

  if (dragging.dir.includes('e')) w = Math.max(MIN_W, dragging.w + dx)
  if (dragging.dir.includes('s')) h = Math.max(MIN_H, dragging.h + dy)
  if (dragging.dir.includes('w')) {
    const nextW = Math.max(MIN_W, dragging.w - dx)
    x = dragging.x + (dragging.w - nextW)
    w = nextW
  }
  if (dragging.dir.includes('n')) {
    const nextH = Math.max(MIN_H, dragging.h - dy)
    y = dragging.y + (dragging.h - nextH)
    h = nextH
  }

  rendererSend(WIN_MAIN_RENDERER_EVENT_NAME.set_window_size, {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(w),
    height: Math.round(h),
  })
}

const onPointerMove = (e: PointerEvent) => {
  if (!dragging) return
  pendingDelta = { dx: e.screenX - dragging.startX, dy: e.screenY - dragging.startY }
  if (!rafPending) {
    rafPending = true
    requestAnimationFrame(flushBounds)
  }
}

let activeEl: HTMLElement | null = null
let activePointerId = -1

const stopResize = () => {
  if (activeEl && activePointerId >= 0) {
    try { activeEl.releasePointerCapture(activePointerId) } catch (_) {}
  }
  activeEl = null
  activePointerId = -1
  dragging = null
  pendingDelta = null
  window.removeEventListener('pointermove', onPointerMove, true)
  window.removeEventListener('pointerup', stopResize, true)
  window.removeEventListener('pointercancel', stopResize, true)
  window.removeEventListener('blur', stopResize)
}

const startResize = (dir: ResizeDir, e: PointerEvent) => {
  if (e.button !== 0 || !canResize.value) return
  e.preventDefault()
  e.stopPropagation()
  const el = e.currentTarget as HTMLElement | null
  if (el) {
    activeEl = el
    activePointerId = e.pointerId
    try { el.setPointerCapture(e.pointerId) } catch (_) {}
  }
  dragging = {
    dir,
    startX: e.screenX,
    startY: e.screenY,
    x: window.screenX,
    y: window.screenY,
    w: window.outerWidth,
    h: window.outerHeight,
  }
  window.addEventListener('pointermove', onPointerMove, true)
  window.addEventListener('pointerup', stopResize, true)
  window.addEventListener('pointercancel', stopResize, true)
  window.addEventListener('blur', stopResize)
}

onBeforeUnmount(stopResize)
</script>

<style lang="less" module>
.root {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 20000;
  -webkit-app-region: no-drag;
}
.handle {
  position: fixed;
  pointer-events: auto;
  background: transparent;
  -webkit-app-region: no-drag;
  touch-action: none;
}
.edge-n { top: 0; left: 12px; right: 12px; height: 7px; cursor: ns-resize; }
.edge-s { bottom: 0; left: 12px; right: 12px; height: 7px; cursor: ns-resize; }
.edge-e { right: 0; top: 12px; bottom: 12px; width: 7px; cursor: ew-resize; }
.edge-w { left: 0; top: 12px; bottom: 12px; width: 7px; cursor: ew-resize; }
.edge-ne { top: 0; right: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.edge-nw { top: 0; left: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.edge-se { bottom: 0; right: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.edge-sw { bottom: 0; left: 0; width: 14px; height: 14px; cursor: nesw-resize; }
</style>
