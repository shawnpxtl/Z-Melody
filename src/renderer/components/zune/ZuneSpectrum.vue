<!-- eslint-disable -->
<template>
  <canvas ref="canvasRef" :class="$style.spectrum" aria-hidden="true" />
</template>

<script setup lang="ts">
/* eslint-disable */
import { onBeforeUnmount, onMounted, ref } from '@common/utils/vueTools'
import { getAnalyser } from '@renderer/plugins/player'
import { isPlay } from '@renderer/store/player/state'

/**
 * Zune's footer light is an ambient, audio-reactive ribbon rather than a row of
 * hard equalizer columns. A smoothed frequency silhouette is painted twice:
 * a wide soft bloom and a tighter warm core. Its colour travels from rose at
 * the edges through Zune's coral to amber at the opposite edge.
 */
const canvasRef = ref<HTMLCanvasElement | null>(null)
const BANDS = 36
const smoothed = new Float32Array(BANDS)
let frame = 0
let resizeObserver: ResizeObserver | null = null
let analyser: AnalyserNode | null = null
let frequencyData: Uint8Array | null = null
let rafId = 0
let disposed = false
let width = 0
let height = 0
let dpr = 1
let startedAt = 0
const demo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('zune-demo')

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const resize = () => {
  const canvas = canvasRef.value
  if (!canvas) return
  width = canvas.clientWidth || window.innerWidth
  height = canvas.clientHeight
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.max(1, Math.round(width * dpr))
  canvas.height = Math.max(1, Math.round(height * dpr))
}

const readAnalyser = () => {
  if (demo) {
    // Explicit visual preview only: ?zune-demo. Never used for normal playback.
    const t = performance.now() / 1000
    let sum = 0
    for (let i = 0; i < BANDS; i++) {
      const x = i / (BANDS - 1)
      const beat = 0.52 + 0.3 * Math.sin(t * 2.2 + x * 4.1) + 0.17 * Math.sin(t * 5.1 - x * 8.3) + 0.08 * Math.sin(t * 9.3 + i)
      const envelope = (1 - x * 0.46) * (0.68 + 0.32 * Math.sin(t * 0.7 + x * 2))
      const target = clamp(beat * envelope, 0, 1)
      sum += target
      const prev = smoothed[i]
      smoothed[i] = target > prev ? lerp(prev, target, 0.48) : lerp(prev, target, 0.13)
    }
    return sum / BANDS
  }

  if (!analyser) {
    try {
      analyser = getAnalyser()
      if (analyser) frequencyData = new Uint8Array(analyser.frequencyBinCount)
    } catch (_) {
      analyser = null
    }
  }
  if (!analyser || !frequencyData) {
    for (let i = 0; i < BANDS; i++) smoothed[i] *= 0.93
    return 0
  }

  if (isPlay.value) analyser.getByteFrequencyData(frequencyData as any)
  let total = 0
  for (let i = 0; i < BANDS; i++) {
    // Log-spaced bands from sub-bass to ~12 kHz. The analyser is already FFT
    // smoothed; the second follower gives the ribbon its slow Zune-like rise
    // and a faster natural fall instead of jittery bars.
    const normalized = i / (BANDS - 1)
    const bin = Math.min(frequencyData.length - 1, Math.round(1 + Math.pow(normalized, 1.7) * 86))
    const raw = isPlay.value ? (frequencyData[bin] ?? 0) / 255 : 0
    const weighted = Math.pow(raw, 1.12) * (1 - normalized * 0.28)
    const prev = smoothed[i]
    smoothed[i] = weighted > prev ? lerp(prev, weighted, 0.38) : lerp(prev, weighted, 0.105)
    total += smoothed[i]
  }
  return total / BANDS
}

// 频谱光带主色跟随全局主题色 --color-primary（缓存解析结果，主题切换后自动更新）
let cachedPrimaryCss = ''
let cachedPrimaryRgb: [number, number, number] = [229, 0, 125]
let paletteTick = 0
const parseCssColor = (str: string): [number, number, number] | null => {
  const m = str.match(/rgba?\(([^)]+)\)/)
  if (m) {
    const parts = m[1].split(/[,\s]+/).filter(Boolean).map(Number)
    if (parts.length >= 3 && parts.slice(0, 3).every(n => !Number.isNaN(n))) return [parts[0], parts[1], parts[2]]
  }
  const h = str.trim().replace('#', '')
  if (/^[0-9a-f]{6}$/i.test(h)) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  return null
}
const getThemePrimaryRgb = (): [number, number, number] => {
  if ((paletteTick++ % 20) === 0) {
    const css = getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim()
    if (css && css !== cachedPrimaryCss) {
      cachedPrimaryCss = css
      const parsed = parseCssColor(css)
      if (parsed) cachedPrimaryRgb = parsed
    }
  }
  return cachedPrimaryRgb
}

const paletteAt = (position: number) => {
  const [r, g, b] = getThemePrimaryRgb()
  const p = clamp(position, 0, 1)
  // Center is pure theme color, edges blend slightly toward white for a soft Zune glow
  const edge = Math.pow(Math.abs(p - 0.5) * 2, 1.6) * 0.35
  return [
    Math.round(lerp(r, 255, edge)),
    Math.round(lerp(g, 255, edge)),
    Math.round(lerp(b, 255, edge)),
  ] as const
}

const ribbonColour = (x: number, alpha: number) => {
  // Rose-magenta on the left, warm amber on the right, coral where most of
  // Zune's live auditorium-like glow lives.
  const p = x / Math.max(1, width)
  const [r, g, b] = paletteAt(p)
  return `rgba(${r},${g},${b},${alpha})`
}

const traceRibbon = (ctx: CanvasRenderingContext2D, time: number, energy: number, verticalScale: number, horizon: number) => {
  const activated = clamp(energy * 2.9, 0, 1)
  const playing = isPlay.value || demo
  const idle = 0.42 + 0.12 * Math.sin(time * 0.0011)
  const points = 128
  ctx.beginPath()
  ctx.moveTo(0, height)
  for (let i = 0; i <= points; i++) {
    const u = i / points
    const centered = (u - 0.5) * 2 // -1..1
    const ax = Math.pow(Math.abs(centered), 1.42) * (BANDS - 1)
    const lower = Math.floor(ax)
    const upper = Math.min(BANDS - 1, lower + 1)
    const frac = ax - lower
    const band = lerp(smoothed[lower], smoothed[upper], frac)
    // Gentle cross-channel motion so repeated bass notes breathe instead of
    // becoming a static mirrored shape.
    const phase = Math.sin(u * 11.3 + time * 0.00075) * 0.5 + 0.5
    const slow = 0.5 + 0.5 * Math.sin(u * 5.2 - time * 0.00048)
    const base = playing ? 3.2 + idle * 1.4 : 2.8 + idle * 1.2
    const spread = Math.max(0, 1 - Math.pow(Math.abs(centered) / 0.89, 2.3))
    const reach = (playing ? 32 : 12) * spread
    const ripple = playing ? band * reach * (0.74 + phase * 0.2 + slow * 0.2) + activated * 12 * spread * (0.38 + slow * 0.62) : 0
    // 波浪高度限位：自然峰值也限制在画布高度一半以内
    const h = Math.min(height * 0.5, Math.max(0, base * verticalScale + ripple * verticalScale))
    ctx.lineTo(u * width, height - h * horizon)
  }
  ctx.lineTo(width, height)
  ctx.closePath()
}

const render = (time: number) => {
  if (disposed) return
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx || !width || !height) {
    rafId = requestAnimationFrame(render)
    return
  }
  const energy = readAnalyser()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)

  const playing = isPlay.value || demo
  const translucent = window.getComputedStyle(canvas).getPropertyValue('--zune-spectrum-strength').trim()
  const strength = Number(translucent) || 1
  const glow = (playing ? 0.74 : 0.52) * strength

  // 限位线：波浪与光晕最高只能画到时间行下方（画布顶部往下 36% 处），绝不超过限位位置
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, height * 0.36, width, height * 0.64)
  ctx.clip()
  // 1. Broad diffuse bloom. This is the coloured light that spills upward over
  // the footer and softly stains white collection pages.
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.filter = `blur(${Math.max(6, height * 0.08)}px) saturate(1.12)`
  const bloom = ctx.createLinearGradient(0, 0, width, 0)
  bloom.addColorStop(0.0, ribbonColour(0, 0))
  bloom.addColorStop(0.1, ribbonColour(width * 0.1, 0))
  bloom.addColorStop(0.21, ribbonColour(width * 0.21, glow * 0.1))
  bloom.addColorStop(0.34, ribbonColour(width * 0.34, glow * 0.58))
  bloom.addColorStop(0.5, ribbonColour(width * 0.5, glow))
  bloom.addColorStop(0.66, ribbonColour(width * 0.66, glow * 0.62))
  bloom.addColorStop(0.8, ribbonColour(width * 0.8, glow * 0.11))
  bloom.addColorStop(0.9, ribbonColour(width * 0.9, 0))
  bloom.addColorStop(1.0, ribbonColour(width, 0))
  ctx.fillStyle = bloom
  traceRibbon(ctx, time, energy, 0.92, 1.0)
  ctx.fill()
  ctx.restore()

  // 2. Warm core with a narrower blur for a luminous, silky edge.
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.filter = `blur(${Math.max(4, height * 0.04)}px) saturate(1.18)`
  const core = ctx.createLinearGradient(0, 0, width, 0)
  core.addColorStop(0.0, ribbonColour(0, 0))
  core.addColorStop(0.13, ribbonColour(width * 0.13, 0))
  core.addColorStop(0.24, ribbonColour(width * 0.24, glow * 0.08))
  core.addColorStop(0.35, ribbonColour(width * 0.35, glow * 0.48))
  core.addColorStop(0.5, ribbonColour(width * 0.5, glow * 0.85))
  core.addColorStop(0.65, ribbonColour(width * 0.65, glow * 0.45))
  core.addColorStop(0.78, ribbonColour(width * 0.78, glow * 0.1))
  core.addColorStop(0.9, ribbonColour(width * 0.9, 0))
  core.addColorStop(1.0, ribbonColour(width, 0))
  ctx.fillStyle = core
  traceRibbon(ctx, time + 90, energy, 0.66, 0.93)
  ctx.fill()
  ctx.restore()

  ctx.restore()

  // 3. A thin hot foot along the very bottom keeps the ribbon attached to the
  // edge even during quiet passages; it fades at both ends.
  ctx.save()
  ctx.filter = `blur(${Math.max(1.2, height * 0.012)}px)`
  const foot = ctx.createLinearGradient(0, 0, width, 0)
  foot.addColorStop(0, ribbonColour(0, 0))
  foot.addColorStop(0.12, ribbonColour(width * 0.12, 0))
  foot.addColorStop(0.22, ribbonColour(width * 0.22, glow * 0.05))
  foot.addColorStop(0.35, ribbonColour(width * 0.35, glow * 0.34))
  foot.addColorStop(0.5, ribbonColour(width * 0.5, glow * 0.95))
  foot.addColorStop(0.65, ribbonColour(width * 0.65, glow * 0.36))
  foot.addColorStop(0.78, ribbonColour(width * 0.78, glow * 0.06))
  foot.addColorStop(0.88, ribbonColour(width * 0.88, 0))
  foot.addColorStop(1, ribbonColour(width, 0))
  const footHeight = Math.max(2, height * 0.03) * (playing ? 1 : 0.68)
  ctx.fillStyle = foot
  ctx.fillRect(0, height - footHeight, width, footHeight)
  ctx.restore()
}

const start = () => {
  startedAt = performance.now()
  void startedAt
  render(performance.now())
  const loop = (time: number) => {
    if (disposed) return
    render(time)
    rafId = requestAnimationFrame(loop)
  }
  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(loop)
}

onMounted(() => {
  resize()
  const canvas = canvasRef.value
  if (canvas) {
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
  }
  window.addEventListener('resize', resize)
  start()
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  window.removeEventListener('resize', resize)
})
</script>

<style module>
.spectrum {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: clamp(44px, 3.55vw, 86px);
  display: block;
  pointer-events: none;
  z-index: 0;
  --zune-spectrum-strength: 1;
  opacity: 1;
}
</style>
