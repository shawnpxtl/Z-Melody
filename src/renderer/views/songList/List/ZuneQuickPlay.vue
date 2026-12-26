<!-- eslint-disable -->
<template>
  <div ref="rootRef" :class="$style.quickplay" @pointermove="handleRootPointerMove" @wheel.prevent="handleRootWheel" @pointerdown="handleDragStart">
    <div :class="$style.ambient" aria-hidden="true" />
    <div :class="$style.horizon" aria-hidden="true" />

    <div ref="laneRef" :class="[$style.lane, $style.lanePannable]">
      <!-- Zune QuickPlay: pinned slots. Kept as the iconic empty pin-board; users
           can still pin their own taste through the library on the right. -->
      <section :class="[$style.shelf, $style.locked]" aria-labelledby="zune-locked-title">
        <h2 id="zune-locked-title" :class="$style.shelfTitle">已锁定内容</h2>
        <div :class="$style.lockedBoard">
          <template v-if="pinDisplayItems.length">
            <button
              v-for="(pin, index) in pinDisplayItems"
              :key="pin.key"
              type="button"
              ignore-tip
              :class="[$style.pinTile, index === 0 && pinDisplayItems.length >= 5 ? $style.pinTileHero : '']"
              :aria-label="`已锁定：${pin.title}`"
              @click="openPinItem(pin)"
              @contextmenu="handlePinContextMenu($event, pin)"
            >
              <img v-if="pin.pic && !brokenImages.has(pin.pic)" :src="pin.pic" :alt="pin.title" draggable="false" loading="eager" @error="markBroken(pin.pic)">
              <span v-else :class="$style.tileFallback" :style="fallbackStyle(pin.title || pin.key)">
                <span :class="$style.tileRings" />
                <span :class="$style.tileMonogram">{{ monogram(pin.title) }}</span>
              </span>
              <span :class="$style.pinKind">{{ pinKindLabel(pin.kind) }}</span>
              <span :class="$style.pinCaption">{{ pin.title }}</span>
            </button>
          </template>
          <template v-else>
            <div :class="$style.lockedGrid" aria-hidden="true">
              <span v-for="n in 4" :key="`a${n}`" />
            </div>
            <div :class="$style.lockedNote">
              <p>若要向 Quickplay 添加内容，请右键单击该内容并选择“锁定到 Quickplay”。</p>
            </div>
            <div :class="$style.lockedSolo" aria-hidden="true" />
          </template>
        </div>
      </section>

      <!-- Zune's welcoming quick-start cluster, linked to the real collection. -->
      <section :class="[$style.shelf, $style.welcome]" aria-labelledby="zune-welcome-title">
        <h2 id="zune-welcome-title" :class="$style.welcomeTitle">欢迎</h2>
        <p :class="$style.welcomeCopy">单击Quickplay中的任意内容立即开始体验，<br>或者在Z Melody的卖场中开始建立自己的收藏。</p>
        <div :class="$style.welcomeActions">
          <button type="button" :class="$style.welcomeGo" aria-label="转至您的收藏" @click="goCollection">
            <span :class="$style.welcomeGlyph" aria-hidden="true">
              <svg viewBox="0 0 100 100" focusable="false">
                <path d="M54 12 A39 39 0 1 1 18 31" fill="none" stroke="#d9d3d9" stroke-width="4.2" stroke-linecap="round" />
                <path d="M26 20v20M16 30h20" fill="none" stroke="#e3dfe3" stroke-width="4.2" stroke-linecap="round" />
                <rect x="34" y="45" width="33" height="5" rx=".8" fill="currentColor" style="color: var(--color-primary)" />
                <rect x="38" y="56" width="25" height="5" rx=".8" fill="currentColor" style="color: var(--color-primary)" />
                <rect x="42" y="67" width="17" height="5" rx=".8" fill="currentColor" style="color: var(--color-primary)" />
              </svg>
            </span>
            <span :class="$style.welcomeLink">转至您的收藏</span>
          </button>
          <button type="button" :class="$style.welcomeGo" aria-label="转至卖场" data-control="welcome-go-market" @click="goMarket">
            <span :class="$style.welcomeGlyph" aria-hidden="true">
              <svg viewBox="0 0 100 100" focusable="false">
                <path d="M54 12 A39 39 0 1 1 18 31" fill="none" stroke="#d9d3d9" stroke-width="4.2" stroke-linecap="round" />
                <path d="M26 20v20M16 30h20" fill="none" stroke="#e3dfe3" stroke-width="4.2" stroke-linecap="round" />
                <path d="M45.5 45v-5a6 6 0 0 1 12 0v5" fill="none" stroke="var(--color-primary)" stroke-width="4.5" stroke-linecap="round" />
                <rect x="33.5" y="45" width="36" height="31" rx="2.5" fill="var(--color-primary)" />
              </svg>
            </span>
            <span :class="$style.welcomeLink">转至卖场</span>
          </button>
          <button v-if="appSetting['blive.enable']" type="button" :class="$style.welcomeGo" aria-label="转至Live" data-control="welcome-go-live" @click="goLive">
            <span :class="$style.welcomeGlyph" aria-hidden="true">
              <svg viewBox="0 0 100 100" focusable="false">
                <path d="M54 12 A39 39 0 1 1 18 31" fill="none" stroke="#d9d3d9" stroke-width="4.2" stroke-linecap="round" />
                <path d="M26 20v20M16 30h20" fill="none" stroke="#e3dfe3" stroke-width="4.2" stroke-linecap="round" />
                <path d="M34.65 43.86a22 22 0 0 0 0 28.28M68.35 43.86a22 22 0 0 1 0 28.28" fill="none" stroke="var(--color-primary)" stroke-width="4.5" stroke-linecap="round" />
                <path d="M42.31 50.29a12 12 0 0 0 0 15.42M60.69 50.29a12 12 0 0 1 0 15.42" fill="none" stroke="var(--color-primary)" stroke-width="4.5" stroke-linecap="round" />
                <circle cx="51.5" cy="58" r="5.5" fill="var(--color-primary)" />
              </svg>
            </span>
            <span :class="$style.welcomeLink">转至Live</span>
          </button>
        </div>
      </section>

      <!-- Zune's "New" bento mosaic: current record + fresh playlists/library. -->
      <section :class="[$style.shelf, $style.recent]" aria-labelledby="zune-recent-title">
        <h2 id="zune-recent-title" :class="$style.recentTitle">收藏内容</h2>
        <div :class="$style.bento" :aria-busy="loading">
          <button
            v-for="(item, index) in recentItems"
            :key="item.key"
            type="button"
            :class="[$style.tile, index === 0 ? $style.tileHero : index === 1 ? $style.tileTall : $style.tileSmall, { [$style.tileSkeleton]: item.skeleton }]"
            :aria-label="item.title || '收藏内容'"
            :title="item.title || ''"
            @click="openItem(item)"
            @contextmenu="handleTileContextMenu($event, item)"
          >
            <img v-if="item.pic && !brokenImages.has(item.pic)" :src="item.pic" :alt="item.title" loading="eager" decoding="async" draggable="false" @error="markBroken(item.pic)">
            <span v-else :class="$style.tileFallback" :style="fallbackStyle(item.title || item.key)">
              <span :class="$style.tileRings" />
              <span :class="$style.tileMonogram">{{ monogram(item.title) }}</span>
            </span>
            <span :class="$style.tileSheen" />
            <span v-if="item.title" :class="$style.tileCaption"><span>{{ item.title }}</span><small>{{ item.subtitle }}</small></span>
          </button>
        </div>
      </section>

      <!-- Zune QuickPlay panoramic right wing: 历史记录 big sleeves -->
      <section :class="[$style.shelf, $style.history]" aria-labelledby="zune-history-title">
        <h2 id="zune-history-title" :class="$style.recentTitle">历史记录</h2>
        <div :class="$style.historyGrid">
          <button
            v-for="item in historyItems"
            :key="item.key"
            type="button"
            :class="[$style.historyTile, { [$style.tileSkeleton]: item.skeleton }]"
            :aria-label="item.title || '历史记录'"
            :title="item.title"
            @click="openItem(item)"
            @contextmenu="handleTileContextMenu($event, item)"
          >
            <img v-if="item.pic && !brokenImages.has(item.pic)" :src="item.pic" :alt="item.title" loading="lazy" decoding="async" draggable="false" @error="markBroken(item.pic)">
            <span v-else :class="$style.tileFallback" :style="fallbackStyle(item.title || item.key)">
              <span :class="$style.tileMonogram">{{ monogram(item.title) }}</span>
            </span>
            <span v-if="item.title" :class="$style.historyLabel">{{ item.title }}</span>
          </button>
        </div>
      </section>
    </div>

    <transition name="qp-note">
      <div v-if="notice" :class="$style.qpNotice" role="status">{{ notice }}</div>
    </transition>

    <!-- 原版 LX 右键菜单 -->
    <zune-music-menu
      ref="qpSongMenuRef"
      :list="qpTrackList"
      :list-id="LIST_IDS.DEFAULT"
      :removable="false"
      :play-handler="qpPlayAt"
    />
    <base-menu v-model="qpListMenuShow" :menus="qpListMenus" :xy="qpListMenuLoc" item-name="name" @menu-click="handleQpListMenu" />
    <base-menu v-model="pinMenuShow" :menus="pinMenuItems" :xy="pinMenuLoc" item-name="name" @menu-click="handlePinMenuClick" />
  </div>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from '@common/utils/vueTools'
import { useRouter } from '@common/utils/vueRouter'
import { downloadList } from '@renderer/store/download/state'
import { getDownloadList } from '@renderer/store/download/action'
import { getListMusics, getListMusicsFromCache, setTempList } from '@renderer/store/list/action'
import { userLists, loveList, listUpdateTimes, listChangeVersions } from '@renderer/store/list/state'
import { appSetting } from '@renderer/store/setting'
import { customListCovers, sourceListCovers, DEFAULT_LIST_COVER, collectionTab, selectedPlaylistId } from '@renderer/components/zune/collectionTabs'
import { isPlay, musicInfo, playMusicInfo, playedList } from '@renderer/store/player/state'
import { playList, togglePlay } from '@renderer/core/player'
import { setPlayContext } from '@renderer/components/zune/playContext'
import { LIST_IDS } from '@common/constants'
import { assertApiSupport } from '@renderer/store/utils'
import ZuneMusicMenu from '@renderer/components/zune/ZuneMusicMenu.vue'
import { addSongListDetail } from '@renderer/views/songList/Detail/action'
import { openQuickPlayPin, pinOnlineListToQuickPlay, quickPlayPins, unpinFromQuickPlay, isPinnedKey, type QuickPlayPin, type QuickPlayPinKind } from '@renderer/components/zune/quickPlayPins'

interface RecentItem {
  key: string
  title: string
  subtitle: string
  pic: string | null
  kind: 'online' | 'list' | 'album' | 'track' | 'placeholder'
  id?: string
  listId?: string
  source?: LX.OnlineSource
  track?: LX.Music.MusicInfo
  tracks?: LX.Music.MusicInfo[]
  skeleton?: boolean
}

const router = useRouter()
const loading = ref(false)
const notice = ref('')
const brokenImages = reactive(new Set<string>())
let noticeTimer: ReturnType<typeof setTimeout> | null = null
let requestSeq = 0
const flash = (text: string) => {
  notice.value = text
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { notice.value = '' }, 3200)
}

const localSongs = computed<LX.Music.MusicInfo[]>(() => {
  const cached = (getListMusicsFromCache(LIST_IDS.DEFAULT) || []) as LX.Music.MusicInfo[]
  const downloaded = downloadList
    .filter(item => item && item.isComplate !== false && item.metadata?.musicInfo)
    .map(item => item.metadata.musicInfo as LX.Music.MusicInfo)
  const seen = new Set<string>()
  return [...cached, ...downloaded].filter(song => {
    if (!song?.id || seen.has(song.id)) return false
    seen.add(song.id)
    return true
  })
})

// 「新增内容」只展示用户最近收藏的歌单、专辑和歌曲，不再拉取卖场推荐内容（除非已被用户收藏）。
// 最近收藏的歌单取 userLists 倒序（新建/收藏默认追加到末尾，倒序即最新优先）；
// 最近收藏的歌曲优先取「我的收藏」(love)（按 list.addMusicLocationType 决定头部/尾部为最新），
// 若「我的收藏」为空或不足，则按最近收藏的歌单顺序从其曲目中补充，保证以在线歌单收藏为主的账号也有真实数据。
const favListSongs = ref<Record<string, LX.Music.MusicInfo[]>>({})
let favLoadSeq = 0
const songsOfList = (id: string): LX.Music.MusicInfo[] => {
  void listChangeVersions[id]
  void listUpdateTimes[id]
  return favListSongs.value[id] || ((getListMusicsFromCache(id) || []) as LX.Music.MusicInfo[])
}
const loadFavSongs = async() => {
  const seq = ++favLoadSeq
  loading.value = true
  const ids = [loveList.id, ...userLists.map(u => u.id)]
  const next: Record<string, LX.Music.MusicInfo[]> = {}
  await Promise.all(ids.map(async(id) => {
    const cached = (getListMusicsFromCache(id) || []) as LX.Music.MusicInfo[]
    if (cached.length) next[id] = cached
    try {
      const fresh = await getListMusics(id)
      if (Array.isArray(fresh)) next[id] = fresh as LX.Music.MusicInfo[]
    } catch (_) {
      if (!next[id]) next[id] = cached
    }
  }))
  if (seq !== favLoadSeq) return
  favListSongs.value = next
  loading.value = false
}
watch(() => userLists.map(u => u.id).join(','), () => { void loadFavSongs() })
watch(() => [loveList.id, ...userLists.map(u => u.id)].map(id => (listChangeVersions[id] || 0) + ':' + (listUpdateTimes[id] || 0)).join('|'), () => { void loadFavSongs() })
void loadFavSongs()

const favPlaylistItems = computed<RecentItem[]>(() => {
  void customListCovers.value
  void sourceListCovers.value
  return userLists.slice().reverse().map(u => {
    const songs = songsOfList(u.id)
    const rawSourceId = u.sourceListId ? String(u.sourceListId) : ''
    const rawId = u.source && rawSourceId.startsWith(u.source + '__') ? rawSourceId.slice(u.source.length + 2) : rawSourceId
    const isOnline = !!(u.source && rawId)
    const pic = customListCovers.value[u.id] || sourceListCovers.value[u.id] || songs.find(s => s.meta?.picUrl)?.meta?.picUrl || DEFAULT_LIST_COVER
    return {
      key: 'playlist:' + u.id,
      title: u.name,
      subtitle: (songs.length ? songs.length + ' 首 · ' : '') + (isOnline ? '收藏歌单' : '我的歌单'),
      pic,
      kind: isOnline ? 'online' as const : 'list' as const,
      id: isOnline ? rawId : u.id,
      listId: u.id,
      source: u.source,
    }
  })
})

const favSongPool = computed<LX.Music.MusicInfo[]>(() => {
  const out: LX.Music.MusicInfo[] = []
  const seen = new Set<string>()
  const push = (s: LX.Music.MusicInfo) => {
    if (!s?.id) return
    const k = String(s.id)
    if (seen.has(k)) return
    seen.add(k)
    out.push(s)
  }
  const loveSongs = songsOfList(loveList.id)
  const orderedLove = appSetting['list.addMusicLocationType'] === 'bottom' ? loveSongs.slice().reverse() : loveSongs
  orderedLove.forEach(push)
  for (const u of userLists.slice().reverse()) songsOfList(u.id).forEach(push)
  return out
})

const favSongItems = computed<RecentItem[]>(() => favSongPool.value.map(song => ({
  key: 'track:' + song.id,
  title: song.name || '未命名歌曲',
  subtitle: song.singer || '最近收藏',
  pic: song.meta?.picUrl || null,
  kind: 'track' as const,
  track: song,
})))

const favAlbumItems = computed<RecentItem[]>(() => {
  const map = new Map<string, { title: string, artist: string, pic: string | null, tracks: LX.Music.MusicInfo[] }>()
  for (const song of favSongPool.value) {
    const album = (song.meta?.albumName || '').trim()
    if (!album) continue
    let g = map.get(album)
    if (!g) {
      g = { title: album, artist: song.singer || '未知艺术家', pic: song.meta?.picUrl || null, tracks: [] }
      map.set(album, g)
    }
    if (!g.pic && song.meta?.picUrl) g.pic = song.meta.picUrl
    g.tracks.push(song)
  }
  return [...map.entries()].map(([album, g]) => ({
    key: 'album:' + album,
    title: g.title,
    subtitle: g.artist + ' · 专辑',
    pic: g.pic,
    kind: 'album' as const,
    tracks: g.tracks,
  }))
})

const recentItems = computed<RecentItem[]>(() => {
  const selectWithSongs = (songItems: RecentItem[]) => {
    const pools = [favPlaylistItems.value, favAlbumItems.value, songItems]
    const out: RecentItem[] = []
    const seenKeys = new Set<string>()
    const seenPictures = new Set<string>()
    const idx = [0, 0, 0]
    let guard = 0
    // 歌单、专辑、歌曲三类轮流穿插排布；同类内部按最近收藏顺序（歌单内歌曲已后移）
    while (out.length < 6 && guard < 200) {
      let progressed = false
      for (let p = 0; p < pools.length && out.length < 6; p++) {
        const pool = pools[p]
        while (idx[p] < pool.length) {
          const cand = pool[idx[p]++]
          if (seenKeys.has(cand.key)) continue
          if (cand.pic && seenPictures.has(cand.pic)) continue
          seenKeys.add(cand.key)
          if (cand.pic) seenPictures.add(cand.pic)
          out.push(cand)
          progressed = true
          break
        }
      }
      guard++
      if (!progressed && idx.every((i, p) => i >= pools[p].length)) break
    }
    return out
  }

  // 第一遍先确定哪些歌单会出现在「收藏内容」里
  const firstPass = selectWithSongs(favSongItems.value)
  const featuredListIds = new Set(firstPass.filter(i => (i.kind === 'online' || i.kind === 'list') && i.listId).map(i => i.listId as string))

  // 已入镜歌单内包含的歌曲往后显示：不属于这些歌单的歌曲优先，歌单内歌曲作为后续补充
  let orderedSongItems = favSongItems.value
  if (featuredListIds.size) {
    const inPlaylistSongIds = new Set<string>()
    for (const listId of featuredListIds) {
      for (const s of songsOfList(listId)) if (s?.id) inPlaylistSongIds.add(String(s.id))
    }
    const outside = orderedSongItems.filter(i => !i.track?.id || !inPlaylistSongIds.has(String(i.track.id)))
    const inside = orderedSongItems.filter(i => i.track?.id && inPlaylistSongIds.has(String(i.track.id)))
    orderedSongItems = [...outside, ...inside]
  }

  const actual = selectWithSongs(orderedSongItems)
  while (actual.length < 6) {
    actual.push({ key: 'placeholder:' + actual.length, title: '', subtitle: '', pic: null, kind: 'placeholder', skeleton: loading.value })
  }
  return actual
})

const historyItems = computed<RecentItem[]>(() => {
  const out: RecentItem[] = []
  const seen = new Set<string>()
  const pushSong = (song: LX.Music.MusicInfo | null | undefined, prefix: string, idx: number) => {
    if (!song?.id || seen.has(String(song.id))) return
    seen.add(String(song.id))
    out.push({ key: `${prefix}:${song.id}:${idx}`, title: song.name || '未命名歌曲', subtitle: song.singer || '', pic: song.meta?.picUrl || null, kind: 'track', track: song })
  }
  ;(playedList || []).slice().reverse().forEach((entry, i) => {
    const song = (entry as any)?.musicInfo || entry
    pushSong(song as LX.Music.MusicInfo, 'played', i)
  })
  if (musicInfo.id) {
    const cur = (playMusicInfo.musicInfo as unknown as LX.Music.MusicInfo) || ({ id: musicInfo.id, name: musicInfo.name, singer: musicInfo.singer, meta: { picUrl: musicInfo.pic } } as any)
    pushSong(cur, 'cur', 0)
  }
  localSongs.value.forEach((song, i) => pushSong(song, 'local', i))
  return out.slice(0, 10)
})

// ── Zune 全景鼠标跟随 + 左右滑动（滚轮/拖拽） ──────────────────────
const rootRef = ref<HTMLElement | null>(null)
const laneRef = ref<HTMLElement | null>(null)
const LEFT_PEEK = 64
let maxPan = 480
let currentX = 0
let currentY = 0
let targetX = 0
let targetY = 0
let followX = 0
let manualX = 0
let rafId = 0
let disposed = false
let resizeObserver: ResizeObserver | null = null
let dragging = false
let dragMoved = false
let dragStartClientX = 0
let dragStartManualX = 0
let lastFrameTime = 0

const clampNum = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const measurePan = () => {
  const lane = laneRef.value
  if (!lane) return
  const w = lane.offsetWidth || lane.getBoundingClientRect().width
  maxPan = Math.max(0, w - window.innerWidth + 80)
  targetX = clampNum(targetX, -maxPan, LEFT_PEEK)
}
const handleRootPointerMove = (e: PointerEvent) => {
  if (dragging || e.pointerType === 'touch') return
  const root = rootRef.value
  if (!root) return
  const rect = root.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const nx = clampNum((e.clientX - rect.left) / rect.width, 0, 1)
  const ny = clampNum((e.clientY - rect.top) / rect.height, 0, 1)
  // Map pointer X across the viewport to the panoramic strip:
  // far-left cursor -> pull strip right (reveal 已锁定内容); far-right cursor -> pan left (reveal 历史记录).
  const t = clampNum((nx - 0.05) / 0.9, 0, 1)
  followX = LEFT_PEEK - t * (LEFT_PEEK + maxPan)
  manualX *= 0.86
  targetX = clampNum(followX + manualX, -maxPan, LEFT_PEEK)
  targetY = (0.5 - ny) * 10
}
const handleRootPointerLeave = () => { targetY = 0 }
const handleRootWheel = (e: Event) => {
  const we = e as WheelEvent
  const delta = Math.abs(we.deltaX) > Math.abs(we.deltaY) ? we.deltaX : we.deltaY
  manualX = clampNum(manualX - delta * 1.15, -maxPan, LEFT_PEEK)
  targetX = clampNum(followX + manualX, -maxPan, LEFT_PEEK)
}
const swallowNextClick = (e: MouseEvent) => {
  e.stopPropagation()
  e.preventDefault()
}
const handleDragMove = (e: PointerEvent) => {
  if (!dragging) return
  const dx = e.clientX - dragStartClientX
  if (Math.abs(dx) > 6) dragMoved = true
  manualX = clampNum(dragStartManualX + dx, -maxPan, LEFT_PEEK)
  targetX = clampNum(followX + manualX, -maxPan, LEFT_PEEK)
}
const handleDragEnd = () => {
  if (!dragging) return
  dragging = false
  if (rootRef.value) rootRef.value.style.cursor = ''
  window.removeEventListener('pointermove', handleDragMove)
  window.removeEventListener('pointerup', handleDragEnd)
  if (dragMoved) {
    window.addEventListener('click', swallowNextClick, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallowNextClick, { capture: true }), 80)
    setTimeout(() => { manualX *= 0.5 }, 260)
  }
}
const handleDragStart = (e: PointerEvent) => {
  if (e.button !== 0) return
  dragging = true
  dragMoved = false
  dragStartClientX = e.clientX
  dragStartManualX = manualX
  if (rootRef.value) rootRef.value.style.cursor = 'grabbing'
  window.addEventListener('pointermove', handleDragMove)
  window.addEventListener('pointerup', handleDragEnd)
}
const panLoop = (now: number) => {
  if (disposed) return
  const dt = Math.min(0.05, Math.max(0.001, (now - (lastFrameTime || now - 16)) / 1000))
  lastFrameTime = now
  const k = 1 - Math.exp(-dt * 5.5)
  currentX += (targetX - currentX) * k
  currentY += (targetY - currentY) * k
  if (laneRef.value) laneRef.value.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`
  rafId = requestAnimationFrame(panLoop)
}
onMounted(() => {
  measurePan()
  window.addEventListener('resize', measurePan)
  const root = rootRef.value
  if (root && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measurePan)
    resizeObserver.observe(root)
    if (laneRef.value) resizeObserver.observe(laneRef.value)
  }
  rootRef.value?.addEventListener('pointerleave', handleRootPointerLeave)
  rafId = requestAnimationFrame(panLoop)
})
onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  window.removeEventListener('resize', measurePan)
  window.removeEventListener('pointermove', handleDragMove)
  window.removeEventListener('pointerup', handleDragEnd)
  window.removeEventListener('click', swallowNextClick, { capture: true })
})

const goCollection = () => { void router.push('/collection') }
const goMarket = () => { void router.push('/songList/square') }
const goLive = () => { if (appSetting['blive.enable']) void router.push('/blive') }

const openItem = async(item: RecentItem) => {
  if (item.skeleton) return
  if (item.kind === 'online' && item.id) {
    const picUrl = item.pic && item.pic.startsWith('http') ? item.pic : ''
    void router.push({ path: '/songList/detail', query: { source: item.source, id: item.id, picUrl, fromName: 'SongList' } })
    return
  }
  if (item.kind === 'list' && item.listId) {
    selectedPlaylistId.value = item.listId
    collectionTab.value = 'songlist'
    void router.push('/collection')
    return
  }
  if (item.kind === 'album' && item.tracks?.length) {
    void playAlbumTracks(item.tracks, item.title)
    return
  }
  if (item.key === 'current' && musicInfo.id) {
    if (!isPlay.value) togglePlay()
    return
  }
  const track = item.track
  if (track) void playTrack(track)
}

const playTrack = async(track: LX.Music.MusicInfo) => {
  if (!assertApiSupport(track.source)) { flash('当前音源暂不可播放，请切换音源或选择已下载歌曲'); return }
  try {
    // 走临时播放列表，避免污染试听列表，并保证正在播放页封面与所播队列一致
    setPlayContext('other')
    await setTempList('quickplay_track_' + Date.now(), [track] as unknown as LX.Music.MusicInfoOnline[])
    playList(LIST_IDS.TEMP, 0)
  } catch (err) {
    console.warn('[zune-quickplay] play failed', err)
    flash('暂时无法播放这个条目，请稍后再试')
  }
}

const playAlbumTracks = async(tracks: LX.Music.MusicInfo[], title: string) => {
  if (!tracks.length) return
  if (!assertApiSupport(tracks[0].source)) { flash('当前音源暂不可播放，请切换音源或选择已下载歌曲'); return }
  try {
    setPlayContext('album', title || '专辑')
    await setTempList('qp_album_' + Date.now(), tracks as unknown as LX.Music.MusicInfoOnline[])
    playList(LIST_IDS.TEMP, 0)
  } catch (err) {
    console.warn('[zune-quickplay] album play failed', err)
    flash('暂时无法播放这张专辑，请稍后再试')
  }
}

const markBroken = (pic: string | null) => { if (pic) brokenImages.add(pic) }

// 右键菜单：歌曲磁贴走原版 MusicList 菜单，歌单磁贴提供打开/收藏
const qpSongMenuRef = ref<{ openMenu: (e: MouseEvent, i: number) => void } | null>(null)
const qpTrackList = computed(() => recentItems.value.filter(i => i.kind === 'track' && i.track).map(i => i.track as LX.Music.MusicInfo))
const qpPlayAt = (index: number) => { const t = qpTrackList.value[index]; if (t) void playTrack(t) }
const qpListMenuShow = ref(false)
const qpListMenuLoc = reactive({ x: 0, y: 0 })
const qpListMenus = computed(() => {
  void quickPlayPins.value
  const t = qpMenuTarget.value
  if (t && t.kind === 'album') return [{ name: '播放专辑', action: 'playAlbum' }]
  if (t && t.kind === 'list') return [{ name: '打开歌单', action: 'openLocalList' }]
  const key = t && t.id && t.source ? `playlist:online:${t.source}:${t.id}` : ''
  const pinned = key ? isPinnedKey(key) : false
  return [
    { name: '打开歌单详情', action: 'open' },
    pinned ? { name: '从 Quickplay 取消锁定', action: 'unpinPin' } : { name: '锁定到Quickplay', action: 'pin' },
    { name: '收藏到「我的列表」', action: 'collect' },
  ]
})
const pinDisplayItems = computed(() => quickPlayPins.value.slice(0, 13))
const pinKindLabel = (kind: QuickPlayPinKind) => kind === 'track' ? '歌曲' : kind === 'album' ? '专辑' : '歌单'
const pinMenuShow = ref(false)
const pinMenuLoc = reactive({ x: 0, y: 0 })
const pinMenuTarget = ref<QuickPlayPin | null>(null)
const pinMenuItems = [{ name: '立即播放', action: 'play' }, { name: '从 Quickplay 取消锁定', action: 'unpin' }]
const openPinItem = (pin: QuickPlayPin) => { void openQuickPlayPin(pin) }
const handlePinContextMenu = (event: MouseEvent, pin: QuickPlayPin) => {
  event.preventDefault()
  event.stopPropagation()
  pinMenuTarget.value = pin
  pinMenuLoc.x = event.pageX
  pinMenuLoc.y = event.pageY
  pinMenuShow.value = true
}
const handlePinMenuClick = (menu: { action?: string }) => {
  pinMenuShow.value = false
  const target = pinMenuTarget.value
  if (!target || !menu) return
  if (menu.action === 'play') void openQuickPlayPin(target)
  else if (menu.action === 'unpin') unpinFromQuickPlay(target.key)
}
const qpMenuTarget = ref<RecentItem | null>(null)
const handleTileContextMenu = (event: MouseEvent, item: RecentItem) => {
  if (item.skeleton) return
  event.preventDefault()
  event.stopPropagation()
  if (item.kind === 'track' && item.track) {
    const idx = qpTrackList.value.findIndex(s => s.id === item.track!.id)
    if (idx >= 0) qpSongMenuRef.value?.openMenu(event, idx)
    return
  }
  if (item.kind === 'online' || item.kind === 'list' || item.kind === 'album') {
    qpMenuTarget.value = item
    qpListMenuLoc.x = event.pageX
    qpListMenuLoc.y = event.pageY
    qpListMenuShow.value = true
  }
}
const handleQpListMenu = (action: { action?: string }) => {
  qpListMenuShow.value = false
  const target = qpMenuTarget.value
  if (!action || !target) return
  if (action.action === 'playAlbum') {
    if (target.tracks?.length) void playAlbumTracks(target.tracks, target.title)
    return
  }
  if (action.action === 'openLocalList') {
    selectedPlaylistId.value = target.listId || target.id || 'default'
    collectionTab.value = 'songlist'
    void router.push('/collection')
    return
  }
  if (!target.id || !target.source) return
  if (action.action === 'open') {
    void router.push({ path: '/songList/detail', query: { source: target.source, id: target.id, picUrl: target.pic || '', fromName: 'SongList' } })
  } else if (action.action === 'collect') {
    void addSongListDetail(target.id, target.source, target.title).catch(() => flash('收藏失败，请稍后再试'))
  } else if (action.action === 'pin') {
    pinOnlineListToQuickPlay({ id: target.id, source: target.source, name: target.title, img: target.pic || '' })
  } else if (action.action === 'unpinPin') {
    unpinFromQuickPlay(`playlist:online:${target.source}:${target.id}`)
  }
}
const monogram = (text?: string) => Array.from((text || 'Z').trim()).filter(ch => /[\p{L}\p{N}]/u.test(ch)).slice(0, 2).join('').toUpperCase() || 'Z'
const palettes = [
  ['#401b3e', '#b42b72', '#ff9955'], ['#241b3f', '#4145a0', '#e77794'], ['#8e2d50', '#f47359', '#ffc771'],
  ['#193747', '#287b86', '#a5deb0'], ['#30203e', '#7e2b78', '#ef5ca7'], ['#3d2938', '#ba5549', '#ffc172'],
]
const hashText = (text: string) => { let h = 0; for (let i = 0; i < text.length; i++) h = ((h << 5) - h + text.charCodeAt(i)) | 0; return Math.abs(h) }
const fallbackStyle = (seed: string) => {
  if (seed.startsWith('placeholder:')) {
    const tones = [['#1d141d', '#2e222e'], ['#201821', '#32252f'], ['#201721', '#35242f'], ['#1b141c', '#2d222c'], ['#221721', '#382530'], ['#19131b', '#2a202b']]
    const tone = tones[(Number(seed.split(':')[1]) || 0) % tones.length]
    return { background: `linear-gradient(135deg, ${tone[0]}, ${tone[1]})` }
  }
  const p = palettes[hashText(seed) % palettes.length]
  return { background: `radial-gradient(circle at 72% 22%, ${p[2]}88 0%, transparent 33%), linear-gradient(140deg, ${p[0]} 0%, ${p[1]} 56%, ${p[2]} 120%)` }
}

onMounted(() => {
  void loadFavSongs()
  void getDownloadList().catch(() => {})
})
onBeforeUnmount(() => { if (noticeTimer) clearTimeout(noticeTimer); requestSeq++ })
</script>

<style module lang="less">
.quickplay {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #11090f;
  color: #eae5e9;
  font-family: var(--app-font-family);
  -webkit-font-smoothing: antialiased;
  &, * { box-sizing: border-box; }
  button { font: inherit; }
}
.ambient {
  position: absolute; inset: -8%;
  pointer-events: none;
  background:
    radial-gradient(ellipse 36% 44% at 50% 46%, rgba(75, 65, 72, .68) 0%, rgba(60, 51, 58, .46) 31%, rgba(39, 29, 37, .23) 58%, rgba(17, 9, 15, 0) 82%),
    radial-gradient(ellipse 30% 38% at 77% 22%, rgba(58, 36, 48, .24) 0%, rgba(17, 9, 15, 0) 72%),
    radial-gradient(ellipse 28% 46% at 14% 80%, rgba(49, 29, 43, .26) 0%, rgba(17, 9, 15, 0) 76%);
  animation: quickAmbient 18s ease-in-out infinite alternate;
  will-change: transform, opacity;
}
@keyframes quickAmbient {
  0% { transform: translate3d(-.45%, .1%, 0) scale(1.005); opacity: .9; }
  50% { opacity: 1; }
  100% { transform: translate3d(.55%, -.35%, 0) scale(1.035); opacity: .94; }
}
.horizon {
  position: absolute; left: 0; right: 0; bottom: 0; height: 38%;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(17,9,15,0) 0%, rgba(21,9,16,.24) 58%, rgba(25,8,15,.5) 100%);
}

.lane {
  --box: clamp(82px, 6.32vw, 151px);
  --unit: clamp(80px, 6.31vw, 151px);
  position: absolute;
  z-index: 2;
  top: calc(var(--zune-header-height) + clamp(28px, 3.43vw, 82px));
  left: 0;
  display: flex;
  align-items: flex-start;
  width: max-content;
  pointer-events: none;
  & > * { pointer-events: auto; }
}
.shelf { flex: none; position: relative; }
.shelfTitle, .welcomeTitle, .recentTitle {
  margin: 0;
  font-weight: 300;
  line-height: 1.08;
  white-space: nowrap;
  letter-spacing: .008em;
  user-select: none;
}
.shelfTitle, .recentTitle { color: rgba(155, 146, 155, .62); }

/* Locked-content pin board */
.locked { width: calc(var(--box) * 5.5); }
.locked .shelfTitle { padding-left: calc(var(--box) * 1.3); font-size: calc(var(--box) * .55); }
.lockedBoard { position: relative; height: calc(var(--box) * 3.45); margin-top: calc(var(--box) * -.12); }
.pinTile {
  position: relative;
  display: block;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, .08);
  background: #221b24;
  overflow: hidden;
  cursor: pointer;
  aspect-ratio: 1 / 1;
  min-width: 0;
  img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .35s ease, opacity .2s ease; }
  &:hover img { transform: scale(1.06); }
  &:hover .pinCaption { transform: translateY(0); opacity: 1; }
}
.pinTileHero { grid-column: span 2; grid-row: span 2; }
.pinKind {
  position: absolute;
  top: 6px; left: 6px;
  padding: 2px 6px;
  font-size: clamp(9px, .68vw, 13px);
  color: #fff;
  background: rgba(0, 0, 0, .58);
  border-left: 2px solid var(--color-primary);
  pointer-events: none;
  z-index: 2;
}
.pinCaption {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  padding: 16px 7px 6px;
  font-size: clamp(10px, .74vw, 14px);
  color: #fff;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.82));
  opacity: 0;
  transform: translateY(6px);
  transition: opacity .22s ease, transform .22s ease;
  pointer-events: none;
  z-index: 2;
}
.pinTile .tileFallback, .pinTile .tileMonogram { position: absolute; inset: 0; width: 100%; height: 100%; }
/* 内部 bento 网格直接挂在 lockedBoard 上（template 不产生额外包裹节点） */
.lockedBoard {
  display: grid;
  grid-template-columns: repeat(5, var(--box));
  grid-auto-rows: var(--box);
  grid-auto-flow: dense;
  gap: clamp(4px, .28vw, 7px);
  align-content: start;
}
.lockedGrid {
  position: absolute; left: 0; top: calc(var(--box) * .28);
  display: grid; grid-template-columns: repeat(2, var(--box)); grid-auto-rows: var(--box);
  gap: clamp(3px, .23vw, 6px);
  span { display: block; border: 1px solid rgba(103, 93, 103, .58); background: rgba(255, 255, 255, .008); }
}
.lockedNote {
  position: absolute; left: calc(var(--box) * 2.18); top: calc(var(--box) * .42); width: calc(var(--box) * 3.12); height: calc(var(--box) * 1.42);
  display: flex; align-items: center; justify-content: center;
  border: 1px solid rgba(103, 93, 103, .58); background: rgba(255, 255, 255, .012);
  padding: 0 calc(var(--box) * .16); box-sizing: border-box;
  p { margin: 0; color: #9a939c; font-size: calc(var(--box) * .165); font-weight: 300; line-height: 1.5; letter-spacing: .02em; white-space: normal; }
}
.lockedSolo {
  position: absolute; left: calc(var(--box) * 4.05); top: calc(var(--box) * 1.98); width: calc(var(--box) * 1.12); height: calc(var(--box) * 1.12);
  border: 1px solid rgba(103, 93, 103, .58); background: rgba(255, 255, 255, .008);
}

/* Warm gradient welcome */
.welcome { width: calc(var(--unit) * 4.08); margin-left: calc(var(--box) * .65); }
.welcomeTitle {
  width: max-content;
  font-size: calc(var(--unit) * .55);
  background: linear-gradient(180deg, #ffac31 0%, #ff8150 22%, #ff417a 53%, #ff1b9f 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-fill-color: transparent;
  padding-right: .08em;
}
.welcomeCopy {
  margin: clamp(10px, .85vw, 20px) 0 0 -1px;
  color: #f3eff2;
  font-size: clamp(15px, 1.145vw, 27.4px);
  font-weight: 400;
  line-height: 1.46;
  letter-spacing: .055em;
  white-space: nowrap;
  text-shadow: 0 1px 1px rgba(0, 0, 0, .22);
}
.welcomeActions {
  display: flex; flex-direction: row; align-items: flex-start; flex-wrap: nowrap;
  gap: clamp(10px, 1vw, 22px); margin: clamp(15px, 1.15vw, 27px) 0 0 calc(var(--unit) * .2);
}
.welcomeGo {
  display: flex; flex-direction: column; align-items: center; flex: none; width: calc(var(--unit) * 1.01); margin: 0;
  border: 0; padding: 0; background: transparent; cursor: pointer; color: #f4eff3; -webkit-app-region: no-drag;
  .welcomeGlyph { display: block; width: calc(var(--unit) * .66); height: calc(var(--unit) * .66); transition: transform .45s cubic-bezier(.2,.8,.2,1), filter .3s ease; svg { display: block; width: 100%; height: 100%; overflow: visible; } }
  .welcomeLink { margin-top: clamp(5px, .36vw, 9px); font-size: clamp(14px, .99vw, 24px); font-weight: 400; letter-spacing: .025em; line-height: 1.2; white-space: nowrap; transition: color .2s ease; }
  &:hover .welcomeGlyph { transform: rotate(-7deg) scale(1.055); filter: drop-shadow(0 0 12px rgba(237, 38, 147, .42)); }
  &:hover .welcomeLink { color: var(--color-primary); }
  &:active .welcomeGlyph { transform: scale(.96); }
}

/* New content — a bento of one hero, one portrait and four square sleeves */
.recent { width: calc(var(--unit) * 5 + clamp(8px, .69vw, 16px)); margin-left: calc(var(--unit) * .13); }
.recentTitle { padding-left: calc(var(--unit) * .2); font-size: calc(var(--unit) * .55); }
.bento {
  position: relative;
  margin-top: calc(var(--unit) * -.08);
  display: grid;
  grid-template-columns: repeat(5, var(--unit));
  grid-template-rows: repeat(2, var(--unit));
  gap: clamp(2px, .17vw, 4px);
  width: max-content;
}
.tile {
  position: relative; display: block; padding: 0; border: 0; overflow: hidden; background: #241922; cursor: pointer; isolation: isolate; color: #fff; text-align: left;
  img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .55s cubic-bezier(.2,.7,.2,1), filter .38s ease, opacity .4s ease; -webkit-user-drag: none; }
  &:hover img, &:focus-visible img { transform: scale(1.055); filter: brightness(.82) saturate(1.06); }
  &:hover .tileSheen, &:focus-visible .tileSheen { opacity: 1; }
  &:hover .tileCaption, &:focus-visible .tileCaption { opacity: 1; transform: translateY(0); }
}
.tileHero { grid-column: span 2; grid-row: span 2; }
.tileTall { grid-column: span 1; grid-row: span 2; }
.tileSmall { grid-column: span 1; grid-row: span 1; }
.tileSkeleton { cursor: default; pointer-events: none; }
.tileFallback { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; color: #fff; }
.tileRings { position: absolute; width: 56%; aspect-ratio: 1; border-radius: 50%; border: 1px solid rgba(255,255,255,.18); box-shadow: 0 0 0 10px rgba(255,255,255,.035), 0 0 0 23px rgba(255,255,255,.035); }
.tileMonogram { position: relative; font-weight: 200; font-size: calc(var(--unit) * .25); letter-spacing: .04em; text-shadow: 0 2px 12px rgba(0,0,0,.25); }
.tileHero .tileMonogram { font-size: calc(var(--unit) * .48); }
.tileSheen { position: absolute; inset: 0; opacity: 0; pointer-events: none; background: linear-gradient(180deg, rgba(12,5,12,.02) 0%, rgba(12,5,12,.08) 46%, rgba(12,5,12,.82) 100%); transition: opacity .25s ease; }
.tileCaption { position: absolute; left: clamp(7px, .55vw, 13px); right: clamp(7px, .55vw, 13px); bottom: clamp(6px, .5vw, 12px); display: flex; flex-direction: column; gap: 2px; opacity: 0; transform: translateY(7px); transition: opacity .22s ease, transform .28s ease; pointer-events: none; text-shadow: 0 1px 8px rgba(0,0,0,.65);
  span { font-size: clamp(11px, .78vw, 18px); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  small { font-size: clamp(9px, .61vw, 14.5px); font-weight: 300; opacity: .82; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
}
.recentHint { position: absolute; left: calc(var(--unit) * .2); top: calc(100% + 10px); white-space: nowrap; color: #8d828d; font-size: 12px; font-weight: 300; letter-spacing: .04em; opacity: .74; }
.qpNotice {
  position: absolute; left: 50%; bottom: clamp(118px, 9.4vw, 224px); transform: translateX(-50%); z-index: 8;
  padding: 10px 20px; background: rgba(30, 13, 24, .93); border: 1px solid rgba(255, 91, 156, .22); box-shadow: 0 8px 30px rgba(0,0,0,.35); color: #f3e8ef; font-size: 13px; white-space: nowrap;
}
.qp-note-enter-active, .qp-note-leave-active { transition: opacity .22s ease, transform .22s ease; }
.qp-note-enter-from, .qp-note-leave-to { opacity: 0; transform: translate(-50%, 7px); }


.lanePannable { will-change: transform; cursor: grab; }
.history { width: calc(var(--unit) * 5.1); margin-left: calc(var(--unit) * .72); }
.historyGrid {
  margin-top: calc(var(--unit) * -.08);
  display: grid;
  grid-template-columns: repeat(5, var(--unit));
  grid-template-rows: repeat(2, var(--unit));
  gap: clamp(2px, .17vw, 4px);
  width: max-content;
}
.historyTile {
  position: relative; display: block; padding: 0; border: 0; overflow: hidden; background: #221822; cursor: pointer; color: #fff;
  img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .45s ease, filter .3s ease; -webkit-user-drag: none; }
  &:hover img { transform: scale(1.06); filter: brightness(.84); }
}
.historyLabel {
  position: absolute; left: 6px; right: 6px; bottom: 5px; font-size: calc(var(--unit) * .12); line-height: 1.2;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 6px rgba(0,0,0,.85); pointer-events: none; opacity: 0; transition: opacity .2s ease;
}
.historyTile:hover .historyLabel { opacity: 1; }

@media (max-width: 1000px) {
  .lockedNote p { letter-spacing: .015em; }
  .welcomeCopy { letter-spacing: .02em; }
}
@media (max-height: 680px) {
  .lane { top: calc(var(--zune-header-height) + 18px); }
}
@media (prefers-reduced-motion: reduce) {
  .ambient { animation: none; }
  .tile img, .tileSheen, .tileCaption, .welcomeGlyph, .welcomeLink, .qp-note-enter-active, .qp-note-leave-active { transition: none !important; }
}
</style>
