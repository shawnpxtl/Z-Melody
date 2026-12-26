import { ref } from '@common/utils/vueTools'

// 黑底斜排歌词播放界面开关：从播放详情页进入，返回键/Esc 回到播放详情页
export const kineticPlayerOpen = ref(false)
export const openKineticPlayer = () => { kineticPlayerOpen.value = true }
export const closeKineticPlayer = () => { kineticPlayerOpen.value = false }

export interface KineticBox {
  cx: number
  cy: number
  w: number
  h: number
  angle: number
  opacity: number
  onScreen: boolean
}

export interface KineticDims {
  coverSide: number
  song: { w: number, h: number }
  meta: { w: number, h: number }
  time: { w: number, h: number }
  lyric: { w: number, h: number }
}

interface TrackSpec {
  b: number
  centerX: number
  ux: number
  uy: number
  angle: number
  w0: number
  h0: number
  start: number
  leg: number
}

const SQ = Math.SQRT1_2
const W_REF = 1434

// 波次接力参数（已在 1347x873 / 1920x1080 / 1200x900 下对「同波+相邻重叠波」所有可见盒严格验证 OBB 零重叠）：
// 三条文字车道 b=60/149/319 平行并排（净间距约 20px，互不叠字）；
// 时间方向为 ↙（ux=-SQ, uy=SQ），晚封面约 1.5s 出现；
// 每 Tw=17s 发射一波，奇偶波交替 正向 / 镜像（镜像位置与方向镜像，字形与图片不翻转），
// 相邻波提前衔接：下一波镜像后的专辑与时间提前入场时，上一波最后的歌词尚未消失。
export const KINETIC_WAVE_INTERVAL = 17
export const KINETIC_WAVE_SPAN = 27.8 // 单波从发射到最后元素出屏消散的跨度（<30s）

const TRACK_SPECS: Record<'cover' | 'song' | 'meta' | 'time' | 'lyric', TrackSpec> = {
  cover: { b: 1774, centerX: 1133, ux: SQ, uy: -SQ, angle: 45, w0: 373, h0: 373, start: 0.4140099955584854, leg: 13.041339775492622 },
  song: { b: 319, centerX: 300, ux: SQ, uy: SQ, angle: 45, w0: 660, h0: 160.6, start: 2.3055158473720776, leg: 12 },
  meta: { b: 149, centerX: 430, ux: -SQ, uy: -SQ, angle: 45, w0: 900, h0: 40, start: 5.758845102329272, leg: 17.655735500330724 },
  time: { b: 564, centerX: 430, ux: -SQ, uy: SQ, angle: -45, w0: 160, h0: 77.4, start: 1.7323322062416933, leg: 14.346315047967062 },
  lyric: { b: 60, centerX: 307, ux: SQ, uy: SQ, angle: 45, w0: 520, h0: 46, start: 7.854477070605756, leg: 17.5 },
}

const AXES: Record<number, number[][]> = {}
const getAxes = (angle: number) => {
  if (!AXES[angle]) {
    const r = (angle * Math.PI) / 180
    AXES[angle] = [[Math.cos(r), Math.sin(r)], [-Math.sin(r), Math.cos(r)]]
  }
  return AXES[angle]
}

export const kineticObbOnScreen = (b: { cx: number, cy: number, w: number, h: number, angle: number }, W: number, H: number, pad = 0) => {
  const bax = getAxes(b.angle)
  const cdx = b.cx - W / 2; const cdy = b.cy - H / 2
  for (let i = 0; i < 4; i++) {
    const a = i < 2 ? bax[i] : (i === 2 ? [1, 0] : [0, 1])
    const dist = Math.abs(cdx * a[0] + cdy * a[1])
    const pB = (b.w / 2) * Math.abs(bax[0][0] * a[0] + bax[0][1] * a[1]) + (b.h / 2) * Math.abs(bax[1][0] * a[0] + bax[1][1] * a[1])
    const pS = (W / 2 + pad) * Math.abs(a[0]) + (H / 2 + pad) * Math.abs(a[1])
    if (dist >= pB + pS) return false
  }
  return true
}

const boundsCache = new Map<string, Record<string, [number, number]>>()
const getTrackBounds = (W: number, H: number, dims: KineticDims) => {
  // 使用真实测量宽高计算入屏/出屏行程端点：字号全局统一后长标题也能恰好从屏外进入、出尽再消失，不提前弹出
  // 歌名/艺术家/时间宽度在一首歌内恒定，按真实宽计算行程端点避免超长英文标题提前入屏；
  // 歌词行每几句就变一次宽度，必须沿用固定包络 w0，否则切句瞬间轨迹中心会跳动。
  const realW = { cover: dims.coverSide, song: dims.song.w, meta: dims.meta.w, time: dims.time.w }
  const key = `${Math.round(W)}x${Math.round(H)}|${Math.round(realW.cover)},${Math.round(realW.song)},${Math.round(realW.meta)},${Math.round(realW.time)}`
  const hit = boundsCache.get(key)
  if (hit) return hit
  const out: Record<string, [number, number]> = {}
  for (const k of Object.keys(TRACK_SPECS) as Array<keyof typeof TRACK_SPECS>) {
    const t = TRACK_SPECS[k]
    const kScale = W / W_REF
    const bPx = t.b * kScale
    const ax = t.centerX * kScale
    const ay = k === 'time' || k === 'cover' ? bPx - ax : ax + bPx
    const w = k === 'lyric' ? t.w0 * kScale : realW[k]
    const h = k === 'lyric' ? t.h0 * kScale : k === 'cover' ? dims.coverSide : dims[k].h
    const probe = (s: number) => kineticObbOnScreen({ cx: ax + t.ux * s, cy: ay + t.uy * s, w, h, angle: t.angle }, W, H, 25)
    let lo = 0
    let hi = Math.hypot(W, H) * 2
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (probe(m)) lo = m; else hi = m }
    const sMax = hi
    lo = 0
    hi = Math.hypot(W, H) * 2
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (probe(-m)) lo = m; else hi = m }
    out[k] = [-hi, sMax]
  }
  boundsCache.set(key, out)
  return out
}

const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
const smoothStep = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x) }

export interface WaveSlotPose {
  active: boolean
  waveIndex: number
  mirrored: boolean
  boxes: { cover: KineticBox, song: KineticBox, meta: KineticBox, time: KineticBox, lyric: KineticBox }
  artistOpacity: number
  albumOpacity: number
}

const makeSlot = (elapsed: number, parity: 0 | 1, W: number, H: number, dims: KineticDims, bnds: Record<string, [number, number]>, kScale: number): WaveSlotPose => {
  const Tw = KINETIC_WAVE_INTERVAL
  const kWave = Math.floor((elapsed / Tw - parity) / 2)
  const n = 2 * kWave + parity
  const tl = elapsed - n * Tw
  const mirrored = parity === 1
  if (n < 0 || tl < 0 || tl > KINETIC_WAVE_SPAN) {
    const zc = (w: number, h: number): KineticBox => ({ cx: -9999, cy: -9999, w, h, angle: 45, opacity: 0, onScreen: false })
    return {
      active: false,
      waveIndex: n,
      mirrored,
      boxes: { cover: zc(dims.coverSide, dims.coverSide), song: zc(dims.song.w, dims.song.h), meta: zc(dims.meta.w, dims.meta.h), time: zc(dims.time.w, dims.time.h), lyric: zc(dims.lyric.w, dims.lyric.h) },
      artistOpacity: 0,
      albumOpacity: 0,
    }
  }

  const one = (key: keyof typeof TRACK_SPECS, rw: number, rh: number): KineticBox => {
    const t = TRACK_SPECS[key]
    const u = clamp01((tl - t.start) / t.leg)
    const [sMin, sMax] = bnds[key]
    const isCover = key === 'cover'
    // 按真实宽度计算整段文字的完全出屏边界（入屏端多退、出屏端多走），长文本不会带着尾巴就消失
    const extraHalf = Math.max(0, (rw - t.w0 * kScale) / 2) + 10 * kScale
    const realEntryMin = isCover ? sMin : sMin - extraHalf
    const realExitMax = isCover ? sMax : sMax + extraHalf
    // 等待轮到它时退到更靠屏外并隐藏；start 一到立即从屏外起点沿原时间进度 u 进场，不推迟出现时刻；
    // 前后两半程分段线性插值，轨迹连续单调，出场结束点恰好完全出屏，出尽后再隐藏。
    const waiting = !isCover && tl < t.start
    const midS = (sMin + sMax) / 2
    let s = sMin + (sMax - sMin) * u
    if (!isCover) {
      if (waiting) s = realEntryMin - 240 * kScale
      else if (u <= 0.5) s = realEntryMin + (midS - realEntryMin) * (u / 0.5)
      else s = midS + (realExitMax - midS) * ((u - 0.5) / 0.5)
    }
    const bPx = t.b * kScale
    const ax = t.centerX * kScale
    const ay = key === 'time' || key === 'cover' ? bPx - ax : ax + bPx
    const cx = ax + t.ux * s
    const cy1 = ay + t.uy * s
    // 镜像波：位置取水平中线镜像 (cx, H - cy)，运动方向随之镜像；图形/文字本身不做 scaleX(-1) 翻转
    const cy = mirrored ? H - cy1 : cy1
    const angle = mirrored ? -t.angle : t.angle
    const on = !waiting && kineticObbOnScreen({ cx, cy, w: rw, h: rh, angle }, W, H, 0)
    return { cx, cy, w: rw, h: rh, angle, opacity: on ? 1 : 0, onScreen: on }
  }

  const cover = one('cover', dims.coverSide, dims.coverSide)
  const song = one('song', dims.song.w, dims.song.h)
  const meta = one('meta', dims.meta.w, dims.meta.h)
  const time = one('time', dims.time.w, dims.time.h)
  const lyric = one('lyric', dims.lyric.w, dims.lyric.h)

  return {
    active: true,
    waveIndex: n,
    mirrored,
    boxes: { cover, song, meta, time, lyric },
    artistOpacity: meta.onScreen ? smoothStep((tl - TRACK_SPECS.meta.start) / 0.95) : 0,
    albumOpacity: meta.onScreen ? smoothStep((tl - TRACK_SPECS.meta.start - 0.85) / 0.65) : 0,
  }
}

// 返回偶数波槽（slot 0，正向或正向镜像取决于 n 奇偶 -> 偶数 n 为正向）与奇数波槽（slot 1，镜像波）两组位置。
// 相邻奇偶波最多各有一个同时在屏，因此两组 DOM 即可精确承载所有可见波次。
export const computeWavePose = (elapsed: number, W: number, H: number, dims: KineticDims) => {
  const bnds = getTrackBounds(W, H, dims)
  const kScale = W / W_REF
  const slot0 = makeSlot(elapsed, 0, W, H, dims, bnds, kScale)
  const slot1 = makeSlot(elapsed, 1, W, H, dims, bnds, kScale)
  return { slots: [slot0, slot1], Tw: KINETIC_WAVE_INTERVAL, waveSpan: KINETIC_WAVE_SPAN }
}
