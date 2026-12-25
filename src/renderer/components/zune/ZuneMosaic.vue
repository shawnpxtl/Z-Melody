<!-- eslint-disable -->
<template>
  <div :class="$style.mosaic" aria-hidden="true">
    <div :class="$style.wall">
      <div
        v-for="tile in tiles"
        :key="tile.id"
        :class="[$style.tile, tile.hasImage ? $style.photo : $style.generated]"
        :style="tile.style"
      >
        <div
          v-if="tile.imageUrl"
          :key="`${tile.cycle}-${tile.imageUrl}`"
          :class="$style.tileFace"
          :style="{ backgroundImage: 'url(' + JSON.stringify(tile.imageUrl) + ')' }"
        />
      </div>
    </div>
    <div :class="$style.wash" />
    <div :class="$style.aura" />
    <div :class="$style.vignette" />
  </div>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, onBeforeUnmount, onMounted, ref, watch } from '@common/utils/vueTools'

/**
 * Dense, irregular record-sleeve wall behind Zune's now-playing view.
 * Every ~10 seconds a random subset of sleeves is replaced with different
 * artwork from the pool, each swap playing a smooth scale-down zoom settle.
 */
const props = withDefaults(defineProps<{ covers?: string[] }>(), { covers: () => [] })

interface TileState { img: string, cycle: number }
interface Tile { id: number, hasImage: boolean, imageUrl: string, cycle: number, style: Record<string, string> }

const TILE_COUNT = 118
const SWAP_INTERVAL_MS = 10000

const colSpans = [2, 1, 2, 3, 1, 2, 3, 1, 2, 2, 3, 1, 2, 1, 3, 2, 1, 2]
const rowSpans = [2, 1, 2, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2]
const gradients = [
  'linear-gradient(135deg,#231b43,#6e3b8f 48%,#e66888)',
  'linear-gradient(135deg,#102f3d,#246b7a 52%,#edb365)',
  'linear-gradient(135deg,#321630,#8e225b 50%,#ff8a54)',
  'linear-gradient(135deg,#1b2032,#354384 50%,#8d9ae0)',
  'linear-gradient(140deg,#3c1520,#b43542 52%,#ffb16e)',
  'linear-gradient(135deg,#112d32,#1b6771 52%,#82d2ba)',
  'linear-gradient(135deg,#261a36,#65368c 48%,#d57eae)',
  'linear-gradient(135deg,#3c2e1f,#a17435 55%,#ffe1a6)',
]

const buildInitialStates = (): TileState[] => {
  const pics = (props.covers || []).filter(Boolean)
  return Array.from({ length: TILE_COUNT }, (_, i) => ({
    img: pics.length ? pics[(i * 7 + Math.floor(i / 4) + (i % 3)) % pics.length] : '',
    cycle: 0,
  }))
}

const states = ref<TileState[]>(buildInitialStates())

// 封面池内容（含同长度不同歌单、异步补齐）变化时，整面墙同步替换为该歌单的封面，
// 避免切换歌单后仍残留上一个歌单的专辑封面。
watch(() => (props.covers || []).join('|'), (key, prev) => {
  if (key === prev) return
  const pics = (props.covers || []).filter(Boolean)
  states.value = Array.from({ length: TILE_COUNT }, (_, i) => ({
    img: pics.length ? pics[(i * 7 + Math.floor(i / 4) + (i % 3)) % pics.length] : '',
    cycle: (states.value[i]?.cycle || 0) + 1,
  }))
})

const randomPicFor = (current: string): string => {
  const pics = (props.covers || []).filter(Boolean)
  if (!pics.length) return current
  if (pics.length === 1) return pics[0]
  let pick = current
  let guard = 0
  while (pick === current && guard++ < 12) pick = pics[Math.floor(Math.random() * pics.length)]
  return pick
}

const swapRandomTiles = () => {
  const pics = (props.covers || []).filter(Boolean)
  if (!pics.length) return
  const ratio = pics.length >= 12 ? 0.38 : 0.6
  states.value = states.value.map((s) => {
    if (Math.random() > ratio) return s
    return { img: randomPicFor(s.img), cycle: s.cycle + 1 }
  })
}

let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  // 首次进入时也做一次轻微交错启动，避免所有 tile 动画完全同帧
  timer = setInterval(swapRandomTiles, SWAP_INTERVAL_MS)
})
onBeforeUnmount(() => { if (timer) clearInterval(timer); timer = null })

const tiles = computed<Tile[]>(() => {
  const result: Tile[] = []
  for (let i = 0; i < TILE_COUNT; i++) {
    const col = colSpans[(i * 5 + Math.floor(i / 7)) % colSpans.length]
    const row = rowSpans[(i * 3 + Math.floor(i / 5)) % rowSpans.length]
    const st = states.value[i] || { img: '', cycle: 0 }
    const gradient = gradients[(i * 5 + 3) % gradients.length]
    // Deterministic pseudo-random stagger between 0.55s and 1.85s (GIF: tiles cascade in after dark backdrop)
    const pseudo = ((i * 73 + 29) % 101) / 100
    const style: Record<string, string> = {
      gridColumn: `span ${col}`,
      gridRow: `span ${row}`,
      backgroundImage: gradient,
      '--enter-delay': `${(0.55 + pseudo * 1.3).toFixed(3)}s`,
    }
    result.push({ id: i, hasImage: !!st.img, imageUrl: st.img, cycle: st.cycle, style })
  }
  return result
})
</script>

<style module lang="less">
.mosaic { position: absolute; inset: 0; overflow: hidden; background: #0b1115; pointer-events: none; }
.wall {
  position: absolute; inset: -4%;
  display: grid;
  grid-template-columns: repeat(18, minmax(0, 1fr));
  grid-auto-rows: clamp(52px, 5.68vw, 136px);
  grid-auto-flow: row dense;
  gap: clamp(2px, .25vw, 6px);
  filter: saturate(.72) contrast(1.04) brightness(.74);
  opacity: .86;
  animation: zuneWallBreathe 24s ease-in-out infinite alternate;
  will-change: transform;
}
@keyframes zuneWallBreathe {
  0% { transform: scale(1.03) translate3d(0, 0, 0); }
  100% { transform: scale(1.09) translate3d(-.6%, -.5%, 0); }
}
.tile {
  position: relative;
  min-width: 0;
  min-height: 0;
  animation: zuneTileReveal 1.05s cubic-bezier(.2, .7, .2, 1) var(--enter-delay, 0s) both;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  border-radius: 1px;
  overflow: hidden;
}
.tileFace {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  animation: zuneSleeveZoom 3.4s cubic-bezier(.18, .72, .24, 1) both;
  will-change: transform, opacity;
}
@keyframes zuneTileReveal {
  0% { opacity: 0; transform: scale(1.16); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes zuneSleeveZoom {
  0% { transform: scale(1.34); opacity: .12; filter: brightness(1.22); }
  100% { transform: scale(1); opacity: 1; filter: brightness(1); }
}
.photo { background-color: #1c1a22; }
.generated { position: relative; overflow: hidden; filter: saturate(.8) brightness(.88); }
.generated::before {
  content: ''; position: absolute; width: 58%; aspect-ratio: 1; border-radius: 50%; left: 21%; top: 15%; z-index: 0;
  border: 1px solid rgba(255, 255, 255, .26); box-shadow: 0 0 0 9px rgba(255,255,255,.055), 0 0 0 21px rgba(255,255,255,.05), inset 0 0 34px rgba(0,0,0,.22);
}
.generated::after {
  content: ''; position: absolute; inset: 0; z-index: 0;
  background: repeating-linear-gradient(118deg, transparent 0 12%, rgba(255,255,255,.075) 12.4%, transparent 13% 24%), linear-gradient(180deg, transparent 52%, rgba(6,8,18,.42) 100%);
}
.tile:nth-child(3n)::before { left: 48%; top: 44%; width: 66%; }
.tile:nth-child(4n+1)::before { width: 42%; left: 34%; top: 28%; }
.wash {
  position: absolute; inset: 0;
  animation: zuneWashLift 1.9s ease both;
  background:
    linear-gradient(180deg, rgba(7, 15, 19, .68) 0%, rgba(8, 19, 24, .46) 20%, rgba(8, 20, 27, .32) 54%, rgba(9, 17, 23, .46) 100%),
    linear-gradient(110deg, rgba(7, 20, 37, .8) 0%, rgba(12, 42, 48, .61) 36%, rgba(17, 37, 39, .52) 58%, rgba(24, 19, 28, .68) 100%);
}
.aura {
  position: absolute; inset: -12%;
  background:
    radial-gradient(ellipse 46% 62% at 12% 22%, rgba(38, 83, 103, .38) 0%, transparent 70%),
    radial-gradient(ellipse 46% 54% at 80% 28%, rgba(66, 47, 66, .31) 0%, transparent 72%),
    radial-gradient(ellipse 64% 48% at 46% 78%, rgba(13, 24, 36, .62) 0%, transparent 74%);
  mix-blend-mode: screen;
  animation: zuneAura 22s ease-in-out infinite alternate;
  will-change: transform, opacity;
}
.vignette { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 46%, transparent 20%, rgba(4, 8, 12, .22) 62%, rgba(2, 5, 8, .64) 100%); }
@keyframes zuneWashLift {
  0% { box-shadow: inset 0 0 0 9999px rgba(36, 48, 48, .94); }
  100% { box-shadow: inset 0 0 0 9999px rgba(36, 48, 48, 0); }
}
@keyframes zuneAura { 0% { transform: translate3d(-1.2%, .3%, 0) scale(1); opacity: .75; } 55% { opacity: .92; } 100% { transform: translate3d(1.5%, -.8%, 0) scale(1.05); opacity: .81; } }
@media (prefers-reduced-motion: reduce) { .aura, .wall, .tile, .tileFace, .wash { animation: none; } }
</style>
