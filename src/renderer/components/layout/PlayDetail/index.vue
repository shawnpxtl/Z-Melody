<!-- eslint-disable -->
<template>
  <transition name="zuneDetail" :duration="{ enter: 3300, leave: 360 }" @after-enter="handleAfterEnter" @after-leave="handleAfterLeave">
    <div v-if="isShowPlayerDetail" class="play-detail zune-detail" :class="$style.container" @contextmenu="handleContextMenu">
      <zune-mosaic :covers="mosaicCovers" />
      <div :class="$style.edgeGlow" aria-hidden="true" />
      <div :class="$style.dragStrip" aria-hidden="true" @pointerdown="onDragStripDown" @dblclick="onDragStripDblClick" />

      <button type="button" :class="$style.backOrb" aria-label="返回播放列表" title="返回" @click="hide">
        <zune-icon name="back" :size="backSize" :stroke-width="2.35" />
      </button>

      <div :class="$style.topMeta">
        <button type="button" @click="openSetting">设置</button>
        <span aria-hidden="true">|</span>
        <button type="button" @click="showShortcutHint = !showShortcutHint">帮助</button>
      </div>
      <div :class="$style.windowButtons">
        <button type="button" aria-label="最小化" title="最小化" @click="minWindow"><zune-icon name="minimize" :size="windowIcon" :stroke-width="1.7" /></button>
        <button type="button" :aria-label="isWindowMaximized ? '还原' : '最大化'" :title="isWindowMaximized ? '还原' : '最大化'" @click="maxWindow"><zune-icon :name="isWindowMaximized ? 'restore' : 'maximize'" :size="windowIcon" :stroke-width="1.65" /></button>
        <button type="button" aria-label="关闭" title="关闭" @click="closeWindow"><zune-icon name="close" :size="windowIcon" :stroke-width="1.65" /></button>
      </div>

      <main :class="$style.stage">
        <div :class="$style.lyricVeil" aria-hidden="true" />
        <!-- Real LX lyric engine (translation, romaji, seek, offset menu). -->
        <div :class="$style.lyricWrap">
          <lyric-player v-if="lyricMounted" />
        </div>

        <!-- Zune's album sleeve and three-tier typography sit low-left, over
             the moving wall, leaving the centre free for the lyrics. -->
        <section :class="$style.meta" aria-label="正在播放">
          <div :class="$style.sleeve">
            <img v-if="musicInfo.pic" :src="musicInfo.pic" :alt="musicInfo.album || musicInfo.name" draggable="false">
            <div v-else :class="$style.emptySleeve"><span>Z</span><i /></div>
          </div>
          <div :class="$style.info">
            <h1 :title="musicInfo.singer">{{ musicInfo.singer || '未知艺术家' }}</h1>
            <p v-if="musicInfo.album" :class="$style.album" :title="musicInfo.album">{{ musicInfo.album }}</p>
            <p v-if="musicInfo.name" :class="$style.song" :title="musicInfo.name">{{ musicInfo.name }}</p>
            <button type="button" :class="[$style.like, { [$style.liked]: liked }]" :aria-label="liked ? '已收藏到我的收藏' : '收藏到我的收藏'" :title="liked ? '已收藏' : '收藏到我的收藏'" @click="likeCurrent">
              <zune-icon name="heart" :size="likeIcon" :stroke-width="1.65" />
            </button>
          </div>
        </section>
      </main>

      <!-- Full-width translucent transport dock with the live Zune spectrum. -->
      <div :class="$style.dockWrap"><ZunePlayBar detail /></div>

      <transition name="zune-detail-hint">
        <div v-if="showShortcutHint" :class="$style.hint">
          <strong>快捷键</strong>
          <span><kbd>空格</kbd> 播放 / 暂停</span>
          <span><kbd>←</kbd><kbd>→</kbd> 跳转进度</span>
          <span><kbd>Esc</kbd> 或右键双击 返回</span>
        </div>
      </transition>
    </div>
  </transition>
</template>

<script setup>
/* eslint-disable */
import { computed, onBeforeUnmount, onMounted, ref, watch } from '@common/utils/vueTools'
import { useRouter } from '@common/utils/vueRouter'
import ZuneIcon from '@renderer/components/zune/ZuneIcon.vue'
import ZuneMosaic from '@renderer/components/zune/ZuneMosaic.vue'
import ZunePlayBar from '@renderer/components/zune/ZunePlayBar.vue'
import LyricPlayer from './LyricPlayer.vue'
import {
  isShowPlayerDetail,
  musicInfo,
  playedList,
  playInfo,
  playMusicInfo,
  tempPlayList,
} from '@renderer/store/player/state'
import { setShowPlayerDetail } from '@renderer/store/player/action'
import { addListMusics, getListMusics, getListMusicsFromCache } from '@renderer/store/list/action'
import { downloadList } from '@renderer/store/download/state'
import { listUpdateTimes, listChangeVersions } from '@renderer/store/list/state'
import { getPicPath } from '@renderer/core/music'
import { isWindowMaximized, syncWindowMaximized } from '@renderer/components/zune/windowState'
import { LIST_IDS } from '@common/constants'
import { playContext } from '@renderer/components/zune/playContext'
import { closeWindow, maxWindow, minWindow } from '@renderer/utils/ipc'
import { rendererSend } from '@common/rendererIpc'
import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'

const router = useRouter()
const visibled = ref(false)
const lyricMounted = ref(false)
const liked = ref(false)
const showShortcutHint = ref(false)
const backSize = 'clamp(19px, 1.35vw, 32px)'
const likeIcon = 'clamp(20px, 1.4vw, 32px)'
const windowIcon = 'clamp(12px, .78vw, 19px)'
let clickTime = 0

// 背景封面墙规则：
// 1) 从歌单播放（含榜单）：取对应歌单/播放队列歌曲封面随机呈现；
// 2) 从专辑、搜索等其他场景播放：取「试听列表」（default）里歌曲封面随机呈现；
// 3) 当歌曲池歌曲过多（>20 首）时，围绕当前播放曲向上下两边取歌：同名专辑（严格按「专辑名」列
//    meta.albumName 原文）的歌曲不计入名额，取满 20 首不同专辑名的歌曲封面作为背景墙封面池。
const listCovers = ref([])
let loadCoversSeq = 0
const shuffleArray = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const unwrapSong = item => item?.metadata?.musicInfo || item?.musicInfo || item
const picOfSong = song => song?.meta?.picUrl || song?.picUrl || song?.pic || ''
const picUrlCache = new Map()
const resolveSongPic = (song, listId) => {
  const direct = picOfSong(song)
  if (direct) return Promise.resolve(direct)
  const cacheKey = `${song.source || ''}:${song.id || ''}`
  if (picUrlCache.has(cacheKey)) return Promise.resolve(picUrlCache.get(cacheKey))
  return Promise.resolve(getPicPath({ musicInfo: song, listId: listId || undefined })).then(url => {
    const u = url || ''
    if (u) picUrlCache.set(cacheKey, u)
    return u
  }).catch(() => '')
}
const loadSongsOfList = async(listId) => {
  if (!listId) return []
  if (listId === LIST_IDS.DOWNLOAD) {
    const list = (downloadList || []).map(unwrapSong).filter(Boolean)
    if (list.length) return list
  }
  if (listId === LIST_IDS.TEMP) {
    // 临时队列可能被其他歌单播放覆盖，优先拉取最新列表，避免命中旧缓存导致封面墙只显示旧歌曲封面
    try {
      const freshTemp = await getListMusics(listId)
      if (Array.isArray(freshTemp) && freshTemp.length) return freshTemp
    } catch (_) {}
    const cachedTemp = getListMusicsFromCache(listId)
    return Array.isArray(cachedTemp) && cachedTemp.length ? cachedTemp : []
  }
  const cached = getListMusicsFromCache(listId)
  if (Array.isArray(cached) && cached.length) return cached
  try {
    const fresh = await getListMusics(listId)
    return Array.isArray(fresh) ? fresh : []
  } catch (_) {
    return getListMusicsFromCache(listId) || []
  }
}
const isSonglistScene = computed(() => playContext.kind === 'songlist' || playContext.kind === 'chart')
const activePoolListId = computed(() => isSonglistScene.value ? (playInfo.playerListId || playMusicInfo.listId || LIST_IDS.TEMP) : LIST_IDS.DEFAULT)
const collectPlaylistCovers = async() => {
  const seq = ++loadCoversSeq
  const sceneSonglist = isSonglistScene.value
  const listId = activePoolListId.value
  let songs = await loadSongsOfList(listId)
  songs = (songs || []).map(unwrapSong).filter(Boolean)
  if (!songs.length && !sceneSonglist) {
    // 试听列表暂无缓存时退回当前队列
    songs = (await loadSongsOfList(playInfo.playerListId || playMusicInfo.listId || LIST_IDS.TEMP)).map(unwrapSong).filter(Boolean)
  }
  if (!songs.length) {
    songs = (tempPlayList || []).map(item => item?.musicInfo).filter(Boolean)
  }
  if (!songs.length) {
    songs = (playedList || []).map(unwrapSong).filter(Boolean)
  }
  if (!songs.length && playMusicInfo.musicInfo) songs = [playMusicInfo.musicInfo]
  if (seq !== loadCoversSeq) return

  // 歌曲过多（>20 首）时，截取当前播放歌曲上下各 10 首、共 20 首的窗口（越界贴边补齐保持 20 首），
  // 歌曲过多（>20 首）时：以当前播放曲为中心向上下两边由近到远取歌，
  // 严格按「专辑名」列 meta.albumName 原文判重——同名专辑的歌曲不占名额（不能算），
  // 一直向外找直到凑满 20 首不同专辑名的歌曲（或扫到歌单首尾），避免同专辑连排时只凑出 1~2 张封面铺满整墙。
  if (songs.length > 20) {
    const curId = playMusicInfo.musicInfo?.id || musicInfo.id
    const curIdx = curId ? songs.findIndex(s => s.id === curId) : -1
    if (curIdx >= 0) {
      const albumSeen = new Set()
      const picked = []
      const tryPick = (idx) => {
        if (idx < 0 || idx >= songs.length || picked.length >= 20) return
        const song = songs[idx]
        const albumName = song?.meta?.albumName
        const key = albumName != null && String(albumName) !== '' ? `album:${String(albumName)}` : `song:${song?.id || idx}`
        if (albumSeen.has(key)) return
        albumSeen.add(key)
        picked.push(song)
      }
      tryPick(curIdx)
      for (let offset = 1; offset < songs.length && picked.length < 20; offset++) {
        tryPick(curIdx - offset)
        tryPick(curIdx + offset)
      }
      songs = picked
    }
  }

  // 先随机打乱歌曲顺序再去重，保证随机呈现
  songs = shuffleArray(songs)
  const seen = new Set()
  const applyPics = picArray => {
    const out = []
    for (const url of picArray) {
      if (!url || seen.has(url)) continue
      seen.add(url)
      out.push(url)
    }
    listCovers.value = shuffleArray(out)
  }
  const slotPics = new Array(songs.length).fill('')
  songs.forEach((song, i) => { slotPics[i] = picOfSong(song) || '' })
  applyPics(slotPics)
  if (!listCovers.value.length && musicInfo.pic) listCovers.value = [musicInfo.pic]

  // 并发补齐无封面歌曲（每次变化只刷新同一批次对应的列表）
  const pending = songs.map((song, i) => ({ song, i })).filter(entry => !slotPics[entry.i])
  let cursor = 0
  const worker = async() => {
    while (cursor < pending.length) {
      const item = pending[cursor++]
      const url = await resolveSongPic(item.song, listId)
      if (seq !== loadCoversSeq) return
      if (url) {
        slotPics[item.i] = url
        applyPics(slotPics)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, pending.length) }, worker))
}
const mosaicCovers = computed(() => listCovers.value)
const activeListId = activePoolListId
watch(() => [
  activeListId.value,
  isSonglistScene.value ? 'list' : 'default-pool',
  playContext.updatedAt,
  isShowPlayerDetail.value,
  listUpdateTimes[activeListId.value],
  listChangeVersions[activeListId.value],
  listChangeVersions[LIST_IDS.TEMP],
  listChangeVersions[LIST_IDS.DEFAULT],
  musicInfo.id,
], (vals, oldVals) => {
  if (!isShowPlayerDetail.value) return
  const trackChanged = !!oldVals && vals[8] !== oldVals[8]
  const poolSame = vals[0] === oldVals?.[0] && vals[1] === oldVals?.[1] && vals[2] === oldVals?.[2] && vals[6] === oldVals?.[6] && vals[7] === oldVals?.[7] && oldVals?.[3]
  if (poolSame && !trackChanged) {
    // 同一列表池内列表内容未变（仅面板重开等）时随机重排现有封面，不闪屏重新拉取
    listCovers.value = shuffleArray(listCovers.value)
    return
  }
  // 切歌时重新按当前歌曲位置截取 ±10 首窗口并按专辑去重（小列表也会保持轻量重算）
  void collectPlaylistCovers()
}, { immediate: true })
onMounted(() => { void syncWindowMaximized() })

watch(() => musicInfo.id, () => { liked.value = false })
const likeCurrent = async () => {
  if (!musicInfo.id || liked.value) return
  if (playMusicInfo.musicInfo) {
    try { await addListMusics(LIST_IDS.LOVE, [playMusicInfo.musicInfo]) } catch (err) { console.warn('[zune] like failed', err) }
  }
  liked.value = true
}

const hide = () => { setShowPlayerDetail(false) }
const handleContextMenu = () => {
  if (window.performance.now() - clickTime > 400) {
    clickTime = window.performance.now()
    return
  }
  clickTime = 0
  hide()
}
const handleAfterEnter = () => { visibled.value = true }
const handleAfterLeave = () => {
  visibled.value = false
  lyricMounted.value = false
  showShortcutHint.value = false
}
const openSetting = () => {
  hide()
  void router.push('/setting')
}
let lyricMountTimer = null
// PlayDetail 组件本身常驻在 App 中，切换的是内部 v-if；因此必须监听 isShowPlayerDetail，
// 否则第一次关闭后 lyricMounted 被置 false，再次打开歌词永远不会挂载。
watch(isShowPlayerDetail, visible => {
  if (lyricMountTimer) { clearTimeout(lyricMountTimer); lyricMountTimer = null }
  if (visible) {
    visibled.value = true
    lyricMountTimer = setTimeout(() => {
      lyricMounted.value = true
      lyricMountTimer = null
    }, 350)
  } else {
    lyricMounted.value = false
  }
}, { immediate: true })
// 顶部拖动窗口：与 ZuneHeader 同一套无边框拖拽实现，双击最大化/还原
let stripDrag = null
const stripMoveApply = () => {
  if (!stripDrag) return
  stripDrag.raf = false
  if (!stripDrag.ready || !stripDrag.moved) return
  const nx = Math.round(stripDrag.winX + (stripDrag.lastX - stripDrag.startX))
  const ny = Math.round(stripDrag.winY + (stripDrag.lastY - stripDrag.startY))
  rendererSend(WIN_MAIN_RENDERER_EVENT_NAME.set_window_size, { x: nx, y: ny })
}
const onStripMove = (e) => {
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
const onDragStripDown = (e) => {
  if (e.button !== 0) return
  if (e.target && e.target.closest('button, a, input')) return
  e.preventDefault()
  const el = e.currentTarget
  stripDrag = { id: e.pointerId, startX: e.screenX, startY: e.screenY, lastX: e.screenX, lastY: e.screenY, winX: window.screenX, winY: window.screenY, ready: !isWindowMaximized.value, raf: false, moved: false, el }
  try { el.setPointerCapture(e.pointerId) } catch (_) {}
  window.addEventListener('pointermove', onStripMove, true)
  window.addEventListener('pointerup', endStripDrag, true)
  window.addEventListener('pointercancel', endStripDrag, true)
  window.addEventListener('blur', endStripDrag)
}
const onDragStripDblClick = () => { maxWindow() }

onBeforeUnmount(() => {
  if (lyricMountTimer) clearTimeout(lyricMountTimer)
  endStripDrag()
})
</script>

<style module lang="less">
.container {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 70;
  overflow: hidden;
  background: #091115;
  color: #fff;
  font-family: var(--app-font-family);
  -webkit-font-smoothing: antialiased;
  contain: strict;
  &, * { box-sizing: border-box; }
  button { font: inherit; }
}
.edgeGlow {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  box-shadow: inset 0 0 clamp(80px, 8vw, 190px) rgba(2, 7, 11, .54);
  background: linear-gradient(180deg, rgba(3, 7, 12, .24) 0%, transparent 17%, transparent 72%, rgba(3, 7, 11, .25) 100%);
}
.dragStrip {
  position: absolute; top: 0; left: 0; right: 0; z-index: 7;
  height: clamp(56px, 3.8vw, 80px);
  pointer-events: auto;
  cursor: default;
  -webkit-app-region: no-drag;
}
.backOrb, .topMeta, .windowButtons { -webkit-app-region: no-drag; }
.backOrb {
  position: absolute; z-index: 8; left: clamp(32px, 3.2vw, 72px); top: clamp(19px, 1.54vw, 37px);
  width: clamp(38px, 2.86vw, 69px); height: clamp(38px, 2.86vw, 69px); padding: 0; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; border: clamp(1.5px, .11vw, 2.6px) solid rgba(244, 246, 247, .91); background: rgba(8, 15, 20, .27); color: #f8fafb; cursor: pointer;
  box-shadow: 0 3px 14px rgba(0, 0, 0, .24), inset 0 0 0 1px rgba(0, 0, 0, .14);
  transition: color .2s ease, border-color .2s ease, background-color .2s ease, transform .2s ease;
  &:hover { color: #fff; border-color: #fff; background: var(--color-primary-alpha-600); transform: scale(1.05); }
  &:active { transform: scale(.95); }
}
/* 与 ZuneHeader 的「设置 | 帮助」.utilities 排版参数完全一致（仅深色背景下文字色用浅色） */
.topMeta {
  position: absolute;
  z-index: 8;
  top: clamp(7px, .85vw, 16px);
  height: clamp(20px, 1.25vw, 26px);
  line-height: 1;
  right: clamp(110px, 26.9vw, 648px);
  display: flex;
  align-items: center;
  gap: clamp(5px, .42vw, 8px);
  color: rgba(232, 235, 239, .62);
  font-family: var(--app-font-family);
  font-size: clamp(11px, .8vw, 14px);
  font-weight: 400;
  letter-spacing: .03em;
  white-space: nowrap;
  button {
    pointer-events: auto; -webkit-app-region: no-drag; cursor: pointer; border: 0; padding: 0; background: transparent; color: inherit;
    font-size: inherit; font-weight: inherit;
    transition: color .18s ease;
    &:hover { color: var(--color-primary); }
  }
  span { opacity: .72; font-weight: 300; }
}
/* 与 ZuneHeader .windowControls 中「最小化 / 最大化 / 关闭」三枚按钮全局同一坐标 */
.windowButtons {
  position: absolute; z-index: 8; top: clamp(7px, .85vw, 16px); right: clamp(7px, .6vw, 12px); display: flex; align-items: center; gap: clamp(1px, .08vw, 2px); color: rgba(235, 238, 241, .58);
  button { width: clamp(24px, 1.35vw, 28px); height: clamp(20px, 1.25vw, 26px); display: flex; align-items: center; justify-content: center; border: 0; padding: 0; background: transparent; color: inherit; cursor: pointer; transition: color .16s ease, background-color .16s ease; &:hover { color: #fff; background: rgba(255,255,255,.1); } }
}
.stage { position: absolute; inset: 0; z-index: 2; }
.lyricVeil {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  animation: zdLyricAppear .85s ease 2.65s both;
  background:
    radial-gradient(ellipse 34% 43% at 64% 44%, rgba(3, 10, 16, .74) 0%, rgba(3, 10, 16, .52) 46%, rgba(3, 10, 16, .16) 76%, transparent 100%),
    linear-gradient(180deg, rgba(3, 9, 14, .22) 0%, transparent 28%, transparent 58%, rgba(3, 8, 13, .28) 100%);
}

.meta {
  position: absolute; z-index: 5; left: clamp(32px, 3.2vw, 72px); bottom: clamp(112px, 7.6vw, 180px);
  display: flex; align-items: flex-start; max-width: 40vw;
  pointer-events: none;
  & > * { pointer-events: auto; }
}
.sleeve {
  flex: none; width: clamp(150px, 17.5vw, 370px); height: clamp(150px, 17.5vw, 370px); padding: clamp(3px, .3vw, 6px); background: #fff; box-shadow: 0 4px 20px rgba(0, 0, 0, .44), 0 0 0 1px rgba(255,255,255,.15);
  img { width: 100%; height: 100%; display: block; object-fit: cover; -webkit-user-drag: none; }
}
.emptySleeve {
  position: relative; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden; background: linear-gradient(135deg, #2a2038, #842765 54%, #ff8e59); color: rgba(255,255,255,.92); font-size: clamp(28px, 2.6vw, 60px); font-weight: 200;
  i { position: absolute; width: 66%; aspect-ratio: 1; border: 1px solid rgba(255,255,255,.35); border-radius: 50%; box-shadow: 0 0 0 12px rgba(255,255,255,.06), 0 0 0 25px rgba(255,255,255,.045); }
}
.info {
  min-width: 0; max-width: clamp(175px, 15.8vw, 340px); margin-left: clamp(14px, 1.15vw, 26px); color: #f4f1f4; padding-top: clamp(1px, .2vw, 5px);
  text-shadow: 0 2px 12px rgba(0, 0, 0, .56), 0 1px 2px rgba(0, 0, 0, .5);
  h1 { margin: 0; color: #fcfafc; font-size: clamp(21px, 1.72vw, 40px); font-weight: 650; line-height: 1.24; letter-spacing: .005em; overflow-wrap: anywhere; }
  p { margin: 0; line-height: 1.28; overflow-wrap: anywhere; }
  .album { margin-top: clamp(6px, .4vw, 10px); color: #f8f4f7; font-size: clamp(17px, 1.32vw, 30px); font-weight: 300; letter-spacing: .02em; }
  .song { margin-top: clamp(6px, .4vw, 10px); color: #f3eef2; font-size: clamp(16px, 1.24vw, 28px); font-weight: 300; letter-spacing: .035em; }
}
.like {
  margin-top: clamp(10px, .8vw, 16px); width: clamp(34px, 2.25vw, 50px); height: clamp(34px, 2.25vw, 50px); border-radius: 50%; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  border: 1.3px solid rgba(244, 242, 245, .9); background: rgba(8, 12, 17, .13); color: #f7f3f7; cursor: pointer;
  transition: color .2s ease, border-color .2s ease, background-color .2s ease, transform .2s ease;
  &:hover { color: #fff; border-color: var(--color-primary); background: var(--color-primary-alpha-600); transform: scale(1.06); }
}
.liked { color: var(--color-primary); border-color: var(--color-primary); svg { fill: currentColor; fill-opacity: .28; } }

.hint {
  position: absolute; z-index: 12; top: clamp(42px, 3vw, 72px); right: clamp(30px, 4vw, 96px); display: flex; flex-direction: column; gap: 8px;
  padding: 14px 20px; background: rgba(5, 11, 16, .86); border: 1px solid rgba(255, 255, 255, .14); box-shadow: 0 14px 40px rgba(0,0,0,.36), inset 0 1px 0 rgba(255,255,255,.05);
  color: #d7d8df; font-size: 12px; font-weight: 300; letter-spacing: .03em; line-height: 1.5;
  strong { color: #fff; font-weight: 500; margin-bottom: 2px; }
  kbd { display: inline-block; margin: 0 3px 0 0; padding: 0 5px; border: 1px solid #4f5664; border-radius: 3px; color: #f4f0f3; background: rgba(255,255,255,.06); font: inherit; }
}
.zune-detail-hint-enter-active, .zune-detail-hint-leave-active { transition: opacity .2s ease, transform .2s ease; }
.zune-detail-hint-enter-from, .zune-detail-hint-leave-to { opacity: 0; transform: translateY(-5px); }


.lyricWrap {
  position: absolute; inset: 0; z-index: 3; pointer-events: none;
  animation: zdLyricAppear .85s ease 2.65s both;
}
.lyricWrap > * { pointer-events: auto; }
.dockWrap {
  position: absolute; inset: 0; z-index: 6; pointer-events: none;
  animation: zdChromeIn .6s ease .06s both;
}
.backOrb, .topMeta, .windowButtons { animation: zdChromeIn .55s ease .1s both; }
.meta { animation: zdMetaIn .72s cubic-bezier(.2, .7, .25, 1) 1.85s both; }
@keyframes zdChromeIn {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes zdMetaIn {
  0% { opacity: 0; transform: translateY(14px) scale(.97); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes zdLyricAppear {
  0% { opacity: 0; visibility: hidden; }
  1% { opacity: 0; visibility: visible; }
  100% { opacity: 1; visibility: visible; }
}

@media (max-width: 1100px) {
  .meta { bottom: 118px; left: 28px; max-width: 44vw; }
  .sleeve { width: 136px; height: 136px; }
  .info { max-width: 17vw; margin-left: 10px; }
  .backOrb { left: 28px; }
  .topMeta { right: clamp(110px, 26.9vw, 648px); }
}
@media (max-width: 760px) {
  .meta { left: 20px; bottom: 116px; max-width: 60vw; }
  .sleeve { width: 112px; height: 112px; }
  .info { max-width: 190px; margin-left: 10px; }
  .backOrb { left: 20px; top: 16px; }
  .topMeta { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .zune-detail-hint-enter-active, .zune-detail-hint-leave-active { transition: none; }
  .meta, .dockWrap, .backOrb, .topMeta, .windowButtons, .lyricWrap, .lyricVeil { animation: none !important; opacity: 1 !important; visibility: visible !important; }
}
</style>

<style lang="less">
.zuneDetail-enter-active { transition: opacity .62s ease .05s; }
.zuneDetail-leave-active { transition: opacity .34s ease; }
.zuneDetail-enter-from, .zuneDetail-leave-to { opacity: 0; }
</style>
