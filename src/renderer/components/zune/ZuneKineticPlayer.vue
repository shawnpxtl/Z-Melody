<template>
  <teleport to="#root">
    <div
      v-if="kineticPlayerOpen"
      ref="rootRef"
      :class="[$style.overlay, { [$style.exitFade]: exitPhase === 2 }]"
      role="dialog"
      ignore-tip
      aria-label="黑底斜排歌词播放界面"
      data-overlay="kinetic-player"
      @pointerdown="onOverlayPointerDown"
      @dblclick="onOverlayDblClick"
    >
      <!-- 双波槽：偶数波（正向）与奇数波（镜像）相邻重叠衔接，所有可见波次精确承载 -->
      <div v-for="sIdx in [0, 1]" :key="sIdx" :data-wave-slot="sIdx" style="display: contents">
        <div :ref="el => setEl(sIdx, 'cover', el)" :class="$style.itemBox" data-field="cover" ignore-tip style="opacity: 0">
          <div :class="$style.diamond">
            <img v-if="coverPic" :src="coverPic" alt="" draggable="false">
          </div>
        </div>
        <div :ref="el => setEl(sIdx, 'song', el)" :class="[$style.textItem, $style.songText]" data-field="song" :style="{ fontSize: songFontSize + 'px', opacity: 0 }">{{ songTitle }}</div>
        <div :ref="el => setEl(sIdx, 'meta', el)" :class="$style.metaRow" :style="{ fontSize: metaFontSize + 'px' }">
          <span :ref="el => setEl(sIdx, 'artist', el)" data-field="artist" :class="$style.artistText" style="opacity: 0">{{ artistName }}</span>
          <span :ref="el => setEl(sIdx, 'album', el)" data-field="album" :class="$style.albumText" style="opacity: 0">{{ albumName }}</span>
        </div>
        <div :ref="el => setEl(sIdx, 'time', el)" :class="$style.timeText" data-field="elapsed" :style="{ fontSize: timeFontSize + 'px', opacity: 0 }">{{ currentLabel }}</div>
        <div :ref="el => setEl(sIdx, 'lyric', el)" :class="$style.lyricText" data-field="lyric" :style="{ fontSize: lyricFontSize + 'px', opacity: 0 }">{{ currentLyricText }}</div>
      </div>

      <!-- 返回过场黑幕：先黑幕盖满屏幕，再整体淡出回到播放详情页 -->
      <div :class="[$style.exitCurtain, { [$style.exitCurtainOn]: exitPhase >= 1 }]" data-overlay-exit-curtain="1" />

      <!-- 隐形返回键：与播放详情页返回键同一位置，鼠标滑到才出现 -->
      <div :class="$style.tlHot" data-zone="back-hotspot">
        <button
          type="button"
          ignore-tip
          :class="$style.backOrb"
          data-control="kinetic-back"
          aria-label="返回播放列表"
          title="返回播放页"
          @click.stop="requestClose"
        >
          <zune-icon name="back" :size="backIconSize" :stroke-width="2.35" />
        </button>
      </div>

      <!-- 右上角窗口控制：与其他页面最小化/最大化/关闭全局同一位置，默认隐藏，鼠标移到右上角才出现 -->
      <div :class="$style.trHot" data-zone="window-hotspot">
        <div :class="$style.windowButtons" role="group" aria-label="窗口控制">
          <button type="button" ignore-tip aria-label="最小化" title="最小化" data-control="kinetic-min" @click.stop="minimize"><zune-icon name="minimize" :size="windowIconSize" :stroke-width="1.6" /></button>
          <button type="button" ignore-tip :aria-label="isWindowMaximized ? '还原' : '最大化'" :title="isWindowMaximized ? '还原' : '最大化'" data-control="kinetic-max" @click.stop="toggleMaximize"><zune-icon :name="isWindowMaximized ? 'restore' : 'maximize'" :size="windowIconSize" :stroke-width="1.55" /></button>
          <button type="button" ignore-tip :class="$style.windowClose" aria-label="关闭" title="关闭" data-control="kinetic-close" @click.stop="close"><zune-icon name="close" :size="windowIconSize" :stroke-width="1.55" /></button>
        </div>
      </div>

      <!-- 右下角动画速率：鼠标滑到右下角才出现，最高 3X，只控制页面动画 -->
      <div :class="$style.brHot" data-zone="rate-hotspot">
        <div :class="$style.rateBar" role="group" aria-label="动画速率">
          <span :class="$style.rateLabel">速率</span>
          <button
            v-for="r in rateOptions"
            :key="r"
            type="button"
            ignore-tip
            :class="[$style.rateBtn, { [$style.rateActive]: animRate === r }]"
            :data-rate="String(r)"
            :aria-label="'动画速率 ' + r + 'X'"
            :aria-pressed="animRate === r ? 'true' : 'false'"
            @click.stop="setAnimRate(r)"
          >{{ r }}X</button>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from '@common/utils/vueTools'
import ZuneIcon from './ZuneIcon.vue'
import { minWindow, maxWindow, closeWindow } from '@renderer/utils/ipc'
import { rendererSend } from '@common/rendererIpc'
import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'
import { isWindowMaximized, syncWindowMaximized } from './windowState'
import { closeKineticPlayer, computeWavePose, kineticPlayerOpen, type KineticDims } from './kineticPlayer'
import { musicInfo, isShowPlayerDetail } from '@renderer/store/player/state'
import { playProgress } from '@renderer/store/player/playProgress'
import { lyric } from '@renderer/store/player/lyric'

const backIconSize = 'clamp(19px, 1.35vw, 32px)'
const windowIconSize = 'clamp(12px, .78vw, 19px)'
const minimize = () => { minWindow() }
const toggleMaximize = () => { maxWindow() }
const close = () => { closeWindow() }

// 顶部拖动移动窗口（与首页/详情页同一套无边框拖动逻辑），双击空白处最大化/还原
interface StripDrag { id: number, startX: number, startY: number, lastX: number, lastY: number, winX: number, winY: number, ready: boolean, raf: boolean, moved: boolean, el: HTMLElement }
let stripDrag: StripDrag | null = null
const topDragLimit = () => Math.min(80, Math.max(56, (rootRef.value?.clientWidth ?? window.innerWidth) * 0.038))
const isTopNonButtonArea = (e: PointerEvent | MouseEvent) => {
  const target = e.target as HTMLElement | null
  if (target?.closest('button, a, input')) return false
  return e.clientY <= topDragLimit()
}
const stripMoveApply = () => {
  if (!stripDrag) return
  stripDrag.raf = false
  if (!stripDrag.ready || !stripDrag.moved) return
  const nx = Math.round(stripDrag.winX + (stripDrag.lastX - stripDrag.startX))
  const ny = Math.round(stripDrag.winY + (stripDrag.lastY - stripDrag.startY))
  rendererSend(WIN_MAIN_RENDERER_EVENT_NAME.set_window_size, { x: nx, y: ny })
}
const onStripMove = (e: PointerEvent) => {
  if (!stripDrag || e.pointerId !== stripDrag.id) return
  stripDrag.lastX = e.screenX
  stripDrag.lastY = e.screenY
  if (!stripDrag.moved && Math.hypot(e.screenX - stripDrag.startX, e.screenY - stripDrag.startY) > 3) {
    stripDrag.moved = true
    if (isWindowMaximized.value) {
      maxWindow()
      setTimeout(() => {
        if (!stripDrag) return
        stripDrag.winX = window.screenX
        stripDrag.winY = window.screenY
        stripDrag.startX = stripDrag.lastX
        stripDrag.startY = stripDrag.lastY
        stripDrag.ready = true
      }, 160)
    }
  }
  if (!stripDrag.raf) {
    stripDrag.raf = true
    requestAnimationFrame(stripMoveApply)
  }
}
const endStripDrag = () => {
  if (!stripDrag) return
  try { stripDrag.el?.releasePointerCapture(stripDrag.id) } catch (_) {}
  stripDrag = null
  window.removeEventListener('pointermove', onStripMove, true)
  window.removeEventListener('pointerup', endStripDrag, true)
  window.removeEventListener('pointercancel', endStripDrag, true)
  window.removeEventListener('blur', endStripDrag)
}
const onOverlayPointerDown = (e: PointerEvent) => {
  if (e.button !== 0 || exitPhase.value !== 0 || !isTopNonButtonArea(e)) return
  e.preventDefault()
  const el = e.currentTarget as HTMLElement
  stripDrag = { id: e.pointerId, startX: e.screenX, startY: e.screenY, lastX: e.screenX, lastY: e.screenY, winX: window.screenX, winY: window.screenY, ready: !isWindowMaximized.value, raf: false, moved: false, el }
  try { el.setPointerCapture(e.pointerId) } catch (_) {}
  window.addEventListener('pointermove', onStripMove, true)
  window.addEventListener('pointerup', endStripDrag, true)
  window.addEventListener('pointercancel', endStripDrag, true)
  window.addEventListener('blur', endStripDrag)
}
const onOverlayDblClick = (e: MouseEvent) => {
  if (!isTopNonButtonArea(e)) return
  e.preventDefault()
  toggleMaximize()
}

const rateOptions = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]
const animRate = ref(1)
const exitPhase = ref(0)

const rootRef = ref<HTMLElement | null>(null)
type FieldKey = 'cover' | 'song' | 'meta' | 'artist' | 'album' | 'time' | 'lyric'
const slotEls: Array<Record<string, HTMLElement | null>> = [{}, {}]
const setEl = (sIdx: number, key: FieldKey, el: unknown) => {
  slotEls[sIdx][key] = el instanceof HTMLElement ? el : null
}
const firstEl = (key: FieldKey): HTMLElement | null => slotEls[0][key] ?? slotEls[1][key]

const coverPic = computed(() => musicInfo.pic ?? '')
const songTitle = computed(() => musicInfo.name || '未知歌曲')
const artistName = computed(() => musicInfo.singer || '未知艺术家')
const albumName = computed(() => String(musicInfo.album || (musicInfo as any).meta?.albumName || '').trim() || '未知专辑')
// 歌词严格跟随播放进度：LX 歌词引擎按播放进度更新 lyric.text / lyric.line；间奏空行时顺延显示下一有效歌词行
const currentLyricText = computed(() => {
  const t = (lyric.text || '').trim()
  if (t) return t
  const lines = lyric.lines || []
  const idx = Math.max(0, lyric.line)
  for (let i = idx; i < lines.length; i++) {
    const lt = (lines[i]?.text ?? '').trim()
    if (lt) return lt
  }
  return '♪'
})

const nowPlayTime = computed(() => Number(playProgress.nowPlayTime) || 0)
const fmt = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
const currentLabel = computed(() => fmt(nowPlayTime.value))

const songFontSize = ref(150)
const metaFontSize = ref(38)
const timeFontSize = ref(70)
const lyricFontSize = ref(44)

let rafId = 0
const closeTimers: Array<ReturnType<typeof setTimeout>> = []
let resizeObs: ResizeObserver | null = null

const setAnimRate = (r: number) => { animRate.value = r }

const ENV_W0 = { song: 660, meta: 900, time: 160, lyric: 520 }
const measureDims = async(W: number): Promise<KineticDims> => {
  const k = W / 1434
  songFontSize.value = +(W * 0.1118).toFixed(2)
  metaFontSize.value = +(W * 0.0278).toFixed(2)
  timeFontSize.value = +(W * 0.0539).toFixed(2)
  lyricFontSize.value = +(W * 0.032).toFixed(2)
  await nextTick()
  const capOne = async(el: HTMLElement | null, capW: number, setF: (v: number) => void, getF: () => number) => {
    if (!el) return
    for (let i = 0; i < 4 && el.offsetWidth > capW; i++) {
      setF(+(getF() * (capW / Math.max(1, el.offsetWidth)) * 0.985).toFixed(2))
      await nextTick()
    }
  }
  await capOne(firstEl('song'), ENV_W0.song * k, v => { songFontSize.value = v }, () => songFontSize.value)
  await capOne(firstEl('meta'), ENV_W0.meta * k, v => { metaFontSize.value = v }, () => metaFontSize.value)
  await capOne(firstEl('time'), ENV_W0.time * k, v => { timeFontSize.value = v }, () => timeFontSize.value)
  await capOne(firstEl('lyric'), ENV_W0.lyric * k, v => { lyricFontSize.value = v }, () => lyricFontSize.value)
  const sEl = firstEl('song')
  const mEl = firstEl('meta')
  const tEl = firstEl('time')
  const lEl = firstEl('lyric')
  return {
    coverSide: W * 0.26,
    song: { w: sEl ? sEl.offsetWidth : 300, h: sEl ? sEl.offsetHeight : 150 },
    meta: { w: mEl ? mEl.offsetWidth : 700, h: mEl ? mEl.offsetHeight : 38 },
    time: { w: tEl ? tEl.offsetWidth : 140, h: tEl ? tEl.offsetHeight : 70 },
    lyric: { w: lEl ? lEl.offsetWidth : 400, h: lEl ? lEl.offsetHeight : 44 },
  }
}

const applyPose = (pose: ReturnType<typeof computeWavePose>) => {
  for (let s = 0; s < 2; s++) {
    const sp = pose.slots[s]
    const els = slotEls[s]
    const put = (el: HTMLElement | null, box: { cx: number, cy: number, w: number, h: number, angle: number, opacity: number }) => {
      if (!el) return
      el.style.transform = `translate3d(${box.cx.toFixed(2)}px, ${box.cy.toFixed(2)}px, 0) rotate(${box.angle}deg) translate(${(-box.w / 2).toFixed(2)}px, ${(-box.h / 2).toFixed(2)}px)`
      el.style.opacity = box.opacity.toFixed(3)
    }
    put(els.cover, sp.boxes.cover)
    put(els.song, sp.boxes.song)
    if (els.meta) {
      const b = sp.boxes.meta
      els.meta.style.transform = `translate3d(${b.cx.toFixed(2)}px, ${b.cy.toFixed(2)}px, 0) rotate(${b.angle}deg) translate(${(-b.w / 2).toFixed(2)}px, ${(-b.h / 2).toFixed(2)}px)`
      els.meta.style.opacity = b.opacity > 0 ? '1' : '0'
    }
    if (els.artist) els.artist.style.opacity = sp.artistOpacity.toFixed(3)
    if (els.album) els.album.style.opacity = sp.albumOpacity.toFixed(3)
    put(els.time, sp.boxes.time)
    put(els.lyric, sp.boxes.lyric)
  }
}

let curDims: KineticDims = { coverSide: 370, song: { w: 500, h: 150 }, meta: { w: 800, h: 40 }, time: { w: 145, h: 77 }, lyric: { w: 480, h: 46 } }
let lastDimSig = ''
const refreshDims = async() => {
  const root = rootRef.value
  if (!root) return
  const W = root.clientWidth || window.innerWidth
  const sig = `${Math.round(W)}|${songTitle.value}|${artistName.value}|${albumName.value}|${currentLyricText.value}`
  if (sig === lastDimSig) return
  lastDimSig = sig
  curDims = await measureDims(W)
}

const stopLoop = () => {
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
}

const startLoop = async() => {
  stopLoop()
  lastDimSig = ''
  await nextTick()
  const root = rootRef.value
  if (!root || !kineticPlayerOpen.value) return
  await refreshDims()
  const W = root.clientWidth || window.innerWidth
  const H = root.clientHeight || window.innerHeight
  applyPose(computeWavePose(0, W, H, curDims))

  let elapsed = 0
  let lastNow = performance.now()
  const tick = (now: number) => {
    if (!kineticPlayerOpen.value || exitPhase.value !== 0 || !rootRef.value) return
    const dt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000))
    lastNow = now
    // animRate 仅缩放本页面的动画时间流速（不动音乐播放速度）
    elapsed += dt * animRate.value
    applyPose(computeWavePose(elapsed, rootRef.value.clientWidth || W, rootRef.value.clientHeight || H, curDims))
    rootRef.value.setAttribute('data-elapsed', elapsed.toFixed(3))
    rootRef.value.setAttribute('data-anim-rate', String(animRate.value))
    rafId = requestAnimationFrame(tick)
  }
  rafId = requestAnimationFrame(tick)
}

// 对称黑场返回过场：阶段1 黑幕盖入全黑（0.3s）→ 阶段2 从黑场淡出露出播放详情页（0.36s）→ 关闭并复位
const requestClose = () => {
  if (exitPhase.value !== 0) return
  exitPhase.value = 1
  closeTimers.push(setTimeout(() => {
    stopLoop()
    exitPhase.value = 2
  }, 310))
  closeTimers.push(setTimeout(() => {
    closeKineticPlayer()
    exitPhase.value = 0
  }, 670))
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && kineticPlayerOpen.value) {
    e.preventDefault()
    e.stopImmediatePropagation()
    requestClose()
  }
}

watch(kineticPlayerOpen, (open) => {
  if (open) {
    exitPhase.value = 0
    animRate.value = 1
    void syncWindowMaximized()
    window.addEventListener('keydown', onKeydown, true)
    void startLoop()
  } else {
    stopLoop()
    window.removeEventListener('keydown', onKeydown, true)
  }
}, { immediate: true })

watch([songTitle, artistName, albumName, currentLyricText], () => {
  if (!kineticPlayerOpen.value) return
  void refreshDims()
})

watch(isShowPlayerDetail, (show) => { if (!show && kineticPlayerOpen.value) closeKineticPlayer() })

if (typeof window !== 'undefined' && typeof ResizeObserver !== 'undefined') {
  resizeObs = new ResizeObserver(() => {
    if (!kineticPlayerOpen.value) return
    lastDimSig = ''
    void refreshDims()
  })
}
watch(rootRef, (el, old) => {
  if (old && resizeObs) resizeObs.unobserve(old)
  if (el && resizeObs) resizeObs.observe(el)
}, { immediate: true })

onBeforeUnmount(() => {
  stopLoop()
  endStripDrag()
  while (closeTimers.length) clearTimeout(closeTimers.pop())
  window.removeEventListener('keydown', onKeydown, true)
  resizeObs && resizeObs.disconnect()
})
</script>

<style lang="less" module>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: #000;
  overflow: hidden;
  container-type: size;
  -webkit-app-region: no-drag;
  user-select: none;
  animation: rootBlackIn 0.55s ease-out both;

  &.exitFade {
    animation: none;
    opacity: 0;
    transition: opacity 0.36s ease-out;
  }
}

@keyframes rootBlackIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.exitCurtain {
  position: absolute;
  inset: 0;
  z-index: 60;
  background: #000;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease-in;
}

.exitCurtainOn {
  opacity: 1;
}

.itemBox {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  will-change: transform, opacity;
  pointer-events: none;
  transition: opacity 0.28s linear;
}

.diamond {
  width: 26cqw;
  height: 26cqw;
  overflow: hidden;
  background: #0b0b0b;
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.textItem,
.metaRow,
.timeText,
.lyricText {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  white-space: nowrap;
  color: #fff;
  line-height: 1;
  pointer-events: none;
  will-change: transform, opacity;
  transition: opacity 0.28s linear;
}

.songText {
  font-weight: 500;
  letter-spacing: 0.02em;
}

.metaRow {
  display: flex;
  align-items: baseline;
  flex-flow: row nowrap;
  gap: 0.42em;
  font-weight: 400;
}

.artistText {
  display: inline-block;
  font-size: inherit;
  font-weight: 400;
  letter-spacing: 0.02em;
  transition: opacity 0.25s ease;
}

.albumText {
  display: inline-block;
  font-size: inherit;
  font-weight: 700;
  letter-spacing: 0.02em;
  transition: opacity 0.25s ease;
}

.timeText {
  font-weight: 300;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}

.lyricText {
  font-weight: 400;
  letter-spacing: 0.03em;
}

.tlHot {
  position: absolute;
  z-index: 40;
  left: 0;
  top: 0;
  width: clamp(170px, 15vw, 260px);
  height: clamp(120px, 14vh, 170px);
  pointer-events: auto;
}

.backOrb {
  position: absolute;
  left: clamp(32px, 3.2vw, 72px);
  top: clamp(19px, 1.54vw, 37px);
  width: clamp(38px, 2.86vw, 69px);
  height: clamp(38px, 2.86vw, 69px);
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: clamp(1.5px, 0.11vw, 2.6px) solid rgba(244, 246, 247, 0.91);
  background: rgba(8, 15, 20, 0.27);
  color: #f8fafb;
  cursor: pointer;
  box-shadow: 0 3px 14px rgba(0, 0, 0, 0.24), inset 0 0 0 1px rgba(0, 0, 0, 0.14);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-6px);
  transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s, color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;

  &:hover {
    color: #fff;
    border-color: #fff;
    background: rgba(229, 0, 125, 0.42);
    transform: scale(1.05);
  }
}

.tlHot:hover .backOrb,
.backOrb:focus-visible {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

@media (max-width: 1100px) {
  .backOrb { left: 28px; }
}
@media (max-width: 760px) {
  .backOrb { left: 20px; top: 16px; }
}

.trHot {
  position: absolute;
  z-index: 40;
  right: 0;
  top: 0;
  width: clamp(170px, 15vw, 260px);
  height: clamp(90px, 11vh, 140px);
  pointer-events: auto;
}

/* 与 ZuneHeader .windowControls 中「最小化 / 最大化 / 关闭」三枚按钮完全一致的全局坐标 */
.windowButtons {
  position: absolute;
  top: clamp(7px, .85vw, 16px);
  right: clamp(7px, .6vw, 12px);
  display: flex;
  align-items: center;
  gap: clamp(1px, .08vw, 2px);
  color: rgba(235, 238, 241, .78);
  -webkit-app-region: no-drag;
  opacity: 0;
  visibility: hidden;
  transform: translateY(-4px);
  transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s;

  button {
    -webkit-app-region: no-drag;
    pointer-events: auto;
    width: clamp(24px, 1.35vw, 28px);
    height: clamp(20px, 1.25vw, 26px);
    display: flex;
    align-items: center;
    justify-content: center;
    border: 0;
    padding: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;
    transition: color 0.16s ease, background-color 0.16s ease;

    &:hover {
      color: #fff;
      background: rgba(255, 255, 255, 0.14);
    }
  }

  .windowClose:hover {
    color: #fff;
    background: var(--color-primary, #e5007d);
  }
}

.trHot:hover .windowButtons,
.windowButtons:focus-within {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

.brHot {
  position: absolute;
  z-index: 40;
  right: 0;
  bottom: 0;
  width: clamp(340px, 30vw, 520px);
  height: clamp(120px, 16vh, 200px);
  pointer-events: auto;
}

.rateBar {
  position: absolute;
  right: clamp(22px, 2.1vw, 50px);
  bottom: clamp(22px, 2.1vw, 50px);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 999px;
  background: rgba(18, 18, 18, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  opacity: 0;
  visibility: hidden;
  transform: translateY(8px);
  transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s;
}

.brHot:hover .rateBar,
.rateBar:focus-within {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

.rateLabel {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.58);
  padding: 0 8px 0 6px;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.rateBtn {
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.8);
  font-family: inherit;
  font-size: 13px;
  line-height: 1;
  padding: 8px 11px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease;

  &:hover {
    color: #fff;
    background: rgba(255, 255, 255, 0.14);
  }
}

.rateActive,
.rateBtn.rateActive {
  background: #e5007d;
  color: #fff;
  font-weight: 700;

  &:hover {
    background: #e5007d;
    color: #fff;
  }
}
</style>
