<!-- eslint-disable -->
<template>
  <teleport to="#root">
    <transition name="zune-dj-fade">
      <div v-if="smartDjOpen" :class="$style.backdrop" role="dialog" aria-label="Smart DJ 随机环绕" @click.self="closeSmartDj">
        <div :class="$style.topBar">
          <div :class="$style.heading">
            <span :class="$style.eyebrow">SMART DJ</span>
            <strong :class="$style.subtitle">{{ contextLabel }} · 共 {{ entries.length }} 首</strong>
          </div>
          <button type="button" ignore-tip :class="$style.closeBtn" aria-label="关闭 Smart DJ" title="关闭" @click="closeSmartDj"><zune-icon name="close" :size="17" :stroke-width="1.8" /></button>
        </div>

        <div :class="$style.stage" @click.self="closeSmartDj">
          <!-- 中心：当前播放的歌曲 -->
          <div v-if="centerSong" :class="$style.centerCard">
            <div :class="$style.centerArt">
              <img v-if="picFor(centerSong)" :src="picFor(centerSong)" alt="" draggable="false" />
              <span v-else :class="$style.noArt">♪</span>
            </div>
            <div :class="$style.centerCaption">
              <strong>{{ centerSong.name || '未知歌曲' }}</strong>
              <span>{{ centerSong.singer || '' }}</span>
            </div>
          </div>

          <!-- 周围正方形环绕的 8 首随机歌曲（填满 3×3 环绕外圈） -->
          <div
            v-for="tile in tiles"
            :key="tile.song.id + ':' + tile.slotIndex"
            :class="[$style.tile, { [$style.tileHovering]: hoverSongId === tile.song.id }]"
            :style="tileStyle(tile)"
            role="button"
            tabindex="0"
            :aria-label="`播放 ${tile.song.name}`"
            @mouseenter="onTileEnter(tile.song)"
            @mouseleave="onTileLeave"
            @click.stop="playSurround(tile)"
            @keydown.enter.prevent="playSurround(tile)"
          >
            <img v-if="picFor(tile.song)" :src="picFor(tile.song)" alt="" draggable="false" />
            <span v-else :class="$style.noArt">♪</span>
            <!-- 悬停约 2 秒后显示歌曲信息 -->
            <transition name="zune-dj-info">
              <div v-if="hoverSongId === tile.song.id" :class="$style.infoCard">
                <strong :class="$style.infoName">{{ tile.song.name }}</strong>
                <span :class="$style.infoSinger">{{ tile.song.singer || '未知歌手' }}</span>
                <span :class="$style.infoAlbum">{{ albumOf(tile.song) }}</span>
              </div>
            </transition>
          </div>
        </div>

        <div :class="$style.hint">悬停封面 2 秒查看歌名、歌手与专辑 · 点击周围封面立即播放并换到中间</div>
      </div>
    </transition>
  </teleport>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, onBeforeUnmount, reactive, ref, watch } from '@common/utils/vueTools'
import ZuneIcon from './ZuneIcon.vue'
import { getPicPath } from '@renderer/core/music'
import { playList } from '@renderer/core/player/action'
import { isPlay, musicInfo, playMusicInfo } from '@renderer/store/player/state'
import { listChangeVersions } from '@renderer/store/list/state'
import { LIST_IDS } from '@common/constants'
import {
  closeSmartDj,
  currentQueueListId,
  loadQueueEntries,
  playContext,
  setPlayContext,
  smartDjOpen,
  unwrapPlaySong,
} from './playContext'

interface DjEntry { song: any, queueIndex: number }
interface SlotDef { x: number, y: number }
interface TileItem { song: any, queueIndex: number, slot: SlotDef, slotIndex: number, size: number }

// 8 个正方形环槽位（3×3 外圈），大小与中心卡严格不重叠，每次随机选 7 个并随机大小微调
const RING_SLOTS: SlotDef[] = [
  { x: 16.5, y: 16.5 },
  { x: 50, y: 15.8 },
  { x: 83.5, y: 16.5 },
  { x: 15.8, y: 50 },
  { x: 84.2, y: 50 },
  { x: 16.5, y: 83.5 },
  { x: 50, y: 84.2 },
  { x: 83.5, y: 83.5 },
]

const entries = ref<DjEntry[]>([])
const centerSong = ref<any>(null)
const tiles = ref<TileItem[]>([])
const pics = reactive<Record<string, string>>({})
const hoverSongId = ref<string | null>(null)
const playingByUs = ref(false)

const contextLabel = computed(() => '当前歌单')
const albumOf = (song: any) => song?.meta?.albumName || song?.album || '未知专辑'
const directPic = (song: any) => song?.meta?.picUrl || song?.picUrl || song?.pic || ''
const picFor = (song: any) => (song ? (pics[song.id] || directPic(song)) : '')

const picCache = new Map<string, string>()
const ensurePic = async(song: any, listId: string) => {
  if (!song || !song.id) return
  const direct = directPic(song)
  if (direct) { pics[song.id] = direct; picCache.set(`${song.source}:${song.id}`, direct); return }
  const key = `${song.source}:${song.id}`
  if (picCache.has(key)) { pics[song.id] = picCache.get(key)!; return }
  try {
    const url = await getPicPath({ musicInfo: song, listId })
    if (url) { picCache.set(key, url); pics[song.id] = url }
  } catch (_) {}
}
const prefetchPics = () => {
  const listId = currentQueueListId()
  const list = entries.value.map(e => e.song).slice(0, 80)
  let cursor = 0
  const worker = async() => {
    while (cursor < list.length) await ensurePic(list[cursor++], listId)
  }
  void Promise.all(Array.from({ length: Math.min(6, list.length) }, worker))
}

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const generateSurroundings = () => {
  hoverSongId.value = null
  if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null }
  const centerId = centerSong.value?.id
  const uniqueMap = new Map<string, DjEntry>()
  for (const e of entries.value) if (e.song.id !== centerId && !uniqueMap.has(e.song.id)) uniqueMap.set(e.song.id, e)
  // 外圈 8 个槽位全部填满：优先不重复歌曲，重复较多时用队列条目兜底凑满 8 张
  const pool = [...uniqueMap.values()]
  if (pool.length < 8) {
    for (const e of entries.value) {
      if (pool.length >= 8) break
      if (!pool.some(p => p.queueIndex === e.queueIndex)) pool.push(e)
    }
  }
  const candidates = shuffle(pool).slice(0, 8)
  const slots = shuffle(RING_SLOTS.map((slot, slotIndex) => ({ slot, slotIndex }))).slice(0, candidates.length)
  tiles.value = candidates.map((e, i) => ({
    song: e.song,
    queueIndex: e.queueIndex,
    slot: slots[i].slot,
    slotIndex: slots[i].slotIndex,
    size: 26.6 + Math.random() * 0.9,
  }))
  void Promise.all(candidates.map(e => ensurePic(e.song, currentQueueListId())))
}

const tileStyle = (tile: TileItem) => ({
  left: tile.slot.x + '%',
  top: tile.slot.y + '%',
  width: tile.size + '%',
})

let hoverTimer: ReturnType<typeof setTimeout> | null = null
const onTileEnter = (song: any) => {
  if (hoverTimer) clearTimeout(hoverTimer)
  hoverSongId.value = null
  hoverTimer = setTimeout(() => {
    hoverTimer = null
    hoverSongId.value = song.id
  }, 2000)
}
const onTileLeave = () => {
  if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null }
  hoverSongId.value = null
}

const playSurround = async(tile: TileItem) => {
  onTileLeave()
  const target = tile.song
  const listId = currentQueueListId()
  setPlayContext('songlist', playContext.name)
  // 立即把点击的歌曲移到中间并重新生成周围 7 首
  centerSong.value = target
  playingByUs.value = true
  generateSurroundings()
  void ensurePic(target, listId)
  try {
    playList(listId, tile.queueIndex)
  } catch (err) {
    console.warn('[smart-dj] play failed', err)
  }
  setTimeout(() => { playingByUs.value = false }, 900)
}

const initDj = async() => {
  entries.value = await loadQueueEntries(currentQueueListId())
  if (entries.value.length <= 8) {
    smartDjOpen.value = false
    return
  }
  const cur = playMusicInfo.musicInfo ? unwrapPlaySong(playMusicInfo.musicInfo) : null
  centerSong.value = cur || entries.value[0].song
  void ensurePic(centerSong.value, currentQueueListId())
  prefetchPics()
  generateSurroundings()
}

// 外部切歌（如键盘切歌/自动切歌）时同步中心封面并环绕新中心
watch(() => playMusicInfo.musicInfo?.id, (id, oldId) => {
  if (!smartDjOpen.value || !id || id === oldId) return
  if (playingByUs.value) return
  const cur = playMusicInfo.musicInfo ? unwrapPlaySong(playMusicInfo.musicInfo) : null
  if (cur && cur.id !== centerSong.value?.id) {
    centerSong.value = cur
    void ensurePic(cur, currentQueueListId())
    generateSurroundings()
  }
})

// 歌单内容变化时刷新候选池
watch(() => listChangeVersions[currentQueueListId()] || 0, async() => {
  if (!smartDjOpen.value) return
  entries.value = await loadQueueEntries(currentQueueListId())
})

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && smartDjOpen.value) {
    e.stopPropagation()
    closeSmartDj()
  }
}
watch(smartDjOpen, (open) => {
  if (open) {
    void initDj()
    window.addEventListener('keydown', onKeydown, true)
  } else {
    onTileLeave()
    window.removeEventListener('keydown', onKeydown, true)
  }
})
onBeforeUnmount(() => {
  onTileLeave()
  window.removeEventListener('keydown', onKeydown, true)
})
</script>

<style module lang="less">
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 25000;
  background: radial-gradient(circle at 50% 48%, rgba(30, 24, 32, .9) 0%, rgba(10, 8, 11, .96) 75%);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #f4f1f4;
  font-family: var(--app-font-family);
  user-select: none;
}
.topBar {
  position: absolute;
  top: clamp(16px, 2vw, 34px);
  left: clamp(22px, 2.8vw, 56px);
  right: clamp(22px, 2.8vw, 56px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 4;
}
.heading { display: flex; flex-direction: column; gap: 4px; }
.eyebrow { font-size: clamp(18px, 1.5vw, 30px); font-weight: 300; letter-spacing: .14em; color: #fff; }
.subtitle { font-size: 13px; font-weight: 400; color: rgba(255, 255, 255, .55); letter-spacing: .04em; }
.closeBtn {
  width: 40px;
  height: 40px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, .26);
  border-radius: 50%;
  background: transparent;
  color: rgba(255, 255, 255, .8);
  cursor: pointer;
  transition: color .18s ease, border-color .18s ease, background-color .18s ease;
  &:hover { color: #fff; border-color: var(--color-primary); background: rgba(229, 0, 125, .28); }
  svg { display: block; }
}
.stage {
  position: relative;
  width: min(76vh, 76vw, 780px);
  height: min(76vh, 76vw, 780px);
}
.centerCard {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 38%;
  height: 38%;
  transform: translate(-50%, -50%);
  background: #fff;
  padding: 7px 7px 0;
  display: flex;
  flex-direction: column;
  box-shadow: 0 18px 50px rgba(0, 0, 0, .55), 0 0 0 1px rgba(255, 255, 255, .12);
  z-index: 2;
}
.centerArt {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  background: #221c24;
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
}
.noArt {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #3b2436, #19131c);
  color: rgba(255, 255, 255, .45);
  font-size: 32px;
}
.centerCaption {
  height: 34px;
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 0 6px;
  color: #262226;
  overflow: hidden;
  white-space: nowrap;
  strong { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
  span { font-size: 12px; color: #77727a; flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; }
}
.tile {
  position: absolute;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  padding: 3px;
  background: rgba(255, 255, 255, .08);
  box-shadow: 0 10px 28px rgba(0, 0, 0, .45);
  cursor: pointer;
  z-index: 1;
  transition: transform .24s ease, box-shadow .24s ease, background-color .2s ease, z-index 0s;
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  &:hover {
    transform: translate(-50%, -50%) scale(1.045);
    z-index: 5;
    background: #fff;
    box-shadow: 0 14px 36px rgba(0, 0, 0, .58), 0 0 0 2px rgba(255, 255, 255, .85);
  }
}
.tileHovering {
  transform: translate(-50%, -50%) scale(1.045);
  z-index: 6;
  background: #fff;
  box-shadow: 0 14px 36px rgba(0, 0, 0, .58), 0 0 0 2px rgba(255, 255, 255, .85);
}
.infoCard {
  position: absolute;
  left: 3px;
  right: 3px;
  bottom: 3px;
  padding: 8px 9px;
  background: rgba(255, 255, 255, .96);
  color: #1f1b20;
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: left;
  box-shadow: 0 -6px 20px rgba(0, 0, 0, .2);
}
.infoName {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
}
.infoSinger, .infoAlbum {
  font-size: 11.5px;
  color: #5f5960;
  line-height: 1.3;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.hint {
  position: absolute;
  bottom: clamp(14px, 2vw, 30px);
  left: 50%;
  transform: translateX(-50%);
  font-size: 12px;
  color: rgba(255, 255, 255, .46);
  letter-spacing: .05em;
  white-space: nowrap;
  pointer-events: none;
}
.zune-dj-fade-enter-active, .zune-dj-fade-leave-active { transition: opacity .26s ease; }
.zune-dj-fade-enter-from, .zune-dj-fade-leave-to { opacity: 0; }
.zune-dj-info-enter-active, .zune-dj-info-leave-active { transition: opacity .2s ease, transform .2s ease; }
.zune-dj-info-enter-from, .zune-dj-info-leave-to { opacity: 0; transform: translateY(6px); }
</style>
