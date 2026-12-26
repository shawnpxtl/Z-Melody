<!-- eslint-disable -->
<template>
  <div :class="[$style.collection, $style.playlistMode, { [$style.songMode]: collectionTab === 'song' }]">
    <!-- 播放列表（歌单页）：左侧我的列表歌单（含封面/缺省图），右侧对应歌曲表格 -->
    <template v-if="collectionTab === 'songlist'">
      <!-- 左侧布局与收藏「专辑」页完全一致：方形封面网格 + 下方歌单名与副标题 -->
      <section :class="$style.albumPane" aria-label="我的列表歌单" ignore-tip>
        <div :class="$style.albumHead">
          <span :class="$style.countStrong">{{ playlists.length }} 个歌单</span>
          <span :class="$style.countSoft">我的列表</span>
        </div>
        <div :class="[$style.albumScroll, 'zune-scroll']">
          <div :class="$style.albumGrid">
            <article
              v-for="(pl, index) in playlists"
              :key="pl.id"
              :class="[$style.album, { [$style.albumPlaying]: pl.id === selectedPlaylistId }]"
              :style="{ '--stagger': index }"
              @contextmenu="openPlaylistMenu($event, pl.id)"
            >
              <button
                type="button"
                ignore-tip
                :class="$style.coverBtn"
                :aria-label="pl.name"
                :title="pl.name"
                @click="selectPlaylist(pl.id)"
                @dblclick="playPlaylistAll(pl.id)"
              >
                <img :src="pl.pic" :alt="pl.name" loading="lazy" decoding="async" draggable="false">
                <span :class="$style.coverShade" />
                <span :class="$style.coverPlay"><zune-icon :name="isPlaylistPlaying(pl.id) ? 'pause' : 'play'" :size="24" /></span>
              </button>
              <div :class="$style.albumTitle" :title="pl.name" @click="selectPlaylist(pl.id)">{{ pl.name }}</div>
              <div :class="$style.albumBy">{{ pl.count }} 首歌曲</div>
            </article>
          </div>
        </div>
      </section>

      <aside :class="$style.plRightPane" aria-label="歌单歌曲" ignore-tip>
        <div :class="$style.songHead">
          <div :class="$style.songCount">
            <strong>{{ currentPlSongs.length }}</strong>
            <span>首歌曲</span>
            <small :title="currentPlaylistName">{{ currentPlaylistName }}</small>
          </div>
          <button
            v-if="currentPlSongs.length"
            type="button"
            ignore-tip
            :class="$style.playAllBtn"
            @click="playPlaylistAll(selectedPlaylistId)"
          >播放全部</button>
        </div>
        <div :class="$style.plTableHead" aria-hidden="true">
          <span>#</span>
          <span>歌曲名</span>
          <span>艺术家</span>
          <span>专辑名</span>
          <span>时长</span>
        </div>
        <div ref="tableScrollRef" :class="[$style.plTableScroll, 'zune-scroll']">
          <button
            v-for="(song, index) in currentPlSongs"
            :key="(song.id || '') + '_' + index"
            type="button"
            :data-row-idx="index"
            :class="[$style.plRow, { [$style.plRowActive]: playingId && song.id === playingId, [$style.plRowChecked]: checkedIndices.has(index) }]"
            :title="`${song.name} — ${song.singer || '未知艺术家'}`"
            @click="onTableRowClick($event, index)"
            @dblclick="onTableRowDblClick($event, index)"
            @mousedown="onTableRowMouseDown($event, index)"
            @contextmenu="openPlSongMenu($event, index)"
          >
            <span :class="$style.colIndex">{{ playingId && song.id === playingId ? '▶' : index + 1 }}</span>
            <span :class="$style.colName">
              <span :class="$style.plSongTitle">{{ song.name }}</span>
              <small v-if="song.source" :class="$style.plSongSrc">{{ song.source }}</small>
            </span>
            <span :class="$style.colArtist" :title="song.singer">{{ song.singer || '未知艺术家' }}</span>
            <span :class="$style.colAlbum" :title="song.meta?.albumName || ''">{{ song.meta?.albumName || '—' }}</span>
            <span :class="$style.colTime">{{ song.interval || '--:--' }}</span>
          </button>
          <div v-if="!currentPlSongs.length" :class="$style.plEmpty">{{ collectionPlaylistFilter.trim() ? '没有匹配「' + collectionPlaylistFilter.trim() + '」的歌曲' : '这个歌单还没有歌曲' }}</div>
        </div>
      </aside>
    </template>

    <template v-else>
    <!-- Left: 艺术家/专辑封面墙（歌曲页不显示左侧封面图） -->
    <section :class="$style.albumPane" aria-label="当前播放列表分类" ignore-tip>
      <div :class="$style.albumHead">
        <span :class="$style.countStrong">{{ albumCountLabel }}</span>
        <span :class="$style.countSoft">当前播放列表</span>
      </div>
      <div :class="[$style.albumScroll, 'zune-scroll']">
        <template v-if="collectionTab !== 'song'">
        <div v-if="groups.length" :class="[$style.albumGrid, $style[`layout_${collectionTab}`]]">
          <article v-for="(group, index) in groups" :key="group.key" :class="[$style.album, { [$style.albumPlaying]: isGroupPlaying(group) }]" :style="{ '--stagger': index }" @contextmenu="openGroupMenu($event, group)">
            <button type="button" :class="$style.coverBtn" :aria-label="`查看 ${group.title}`" :title="`查看 ${group.title} 的歌曲`" @click="onGroupClick(group)">
              <img v-if="cardGroupPic(group) && !brokenPics.has(cardGroupPic(group) ?? '')"  :src="cardGroupPic(group) ?? ''" :alt="group.title" loading="lazy" decoding="async" draggable="false" @error="handleImageError(cardGroupPic(group) ?? '')">
              <span v-else :class="$style.fallbackCover" :style="fallbackStyle(group.title + group.artist)">
                <span :class="$style.fallbackRing" />
                <span :class="$style.fallbackMonogram">{{ monogram(group.title) }}</span>
                <span :class="$style.fallbackArtist">{{ group.artist }}</span>
              </span>
              <span :class="$style.coverShade" />
              <span :class="$style.coverPlay"><zune-icon :name="isGroupPlaying(group) ? 'pause' : 'play'" :size="24" /></span>
            </button>
            <div :class="$style.albumTitle" :title="group.title">{{ group.title }}</div>
            <div :class="$style.albumBy" :title="group.artist">{{ group.artist }}</div>
          </article>
        </div>
        <div v-else :class="$style.emptyState">
          <span :class="$style.emptyOrb"><zune-icon name="disc" :size="36" :stroke-width="1.25" /></span>
          <h2>当前播放列表是空的</h2>
          <p>去卖场、排行榜或歌单播放歌曲后，这里会按当前播放列表整理艺术家、专辑和歌曲。</p>
          <button type="button" :class="$style.emptyBtn" @click="goExplore">去卖场逛逛 <zune-icon name="arrow-right" :size="16" /></button>
        </div>
        </template>
      </div>
    </section>

    <!-- Right: 与「播放列表」一致的歌曲表格（艺术家/专辑/歌曲共用，无右上三个管理按钮） -->
    <aside :class="$style.plRightPane" aria-label="当前播放列表歌曲" ignore-tip>
      <div :class="$style.songHead">
        <div v-if="collectionTab !== 'song'" :class="$style.songCount">
          <strong>{{ rightTableSongs.length }}</strong>
          <span>首歌曲</span>
          <small :title="rightTableSubtitle">{{ rightTableSubtitle }}</small>
        </div>
        <div :class="$style.railActions">
          <button v-if="selectedGroup" type="button" ignore-tip :class="$style.playAllBtn" title="返回当前播放列表全部歌曲" @click="selectedGroupKey = null">返回</button>
          <button v-if="rightTableSongs.length" type="button" ignore-tip :class="$style.playAllBtn" @click="playTracks(rightTableSongs, 0)">播放全部</button>
        </div>
      </div>
      <div :class="$style.plTableHead" aria-hidden="true">
        <span>#</span>
        <span>歌曲名</span>
        <span>艺术家</span>
        <span>专辑名</span>
        <span>时长</span>
      </div>
      <div ref="tableScrollRef" :class="[$style.plTableScroll, 'zune-scroll']">
        <button
          v-for="(song, index) in rightTableSongs"
          :key="(song.id || '') + '_' + index"
          type="button"
          :data-row-idx="index"
          :class="[$style.plRow, { [$style.plRowActive]: playingId && song.id === playingId, [$style.plRowChecked]: checkedIndices.has(index) }]"
          :title="`${song.name} — ${song.singer || '未知艺术家'}`"
          @click="onTableRowClick($event, index)"
          @dblclick="onTableRowDblClick($event, index)"
          @mousedown="onTableRowMouseDown($event, index)"
          @contextmenu="openRailSongMenu($event, index)"
        >
          <span :class="$style.colIndex">{{ playingId && song.id === playingId ? '▶' : index + 1 }}</span>
          <span :class="$style.colName">
            <span :class="$style.plSongTitle">{{ song.name }}</span>
            <small v-if="song.source" :class="$style.plSongSrc">{{ song.source }}</small>
          </span>
          <span :class="$style.colArtist" :title="song.singer">{{ song.singer || '未知艺术家' }}</span>
          <span :class="$style.colAlbum" :title="song.meta?.albumName || ''">{{ song.meta?.albumName || '—' }}</span>
          <span :class="$style.colTime">{{ song.interval || '--:--' }}</span>
        </button>
        <div v-if="!rightTableSongs.length" :class="$style.plEmpty">当前播放列表为空</div>
      </div>
      <transition name="zune-fade">
        <div v-if="notice" :class="$style.notice" role="status">{{ notice }}</div>
      </transition>
    </aside>
    </template>

    <!-- 原版 LX 右键菜单：歌曲行与左侧歌单封面卡 -->
    <zune-music-menu
      ref="plSongMenuRef"
      :list="currentPlSongs"
      :list-id="selectedPlaylistId"
      :removable="true"
      :selected-items="plSelectedSongs"
      :whitelist-batch-menu="true"
      :batch-play-handler="onPlBatchPlay"
      :play-handler="plMenuPlayHandler"
    />
    <zune-music-menu
      ref="railMenuRef"
      :list="rightTableSongs"
      :list-id="queueListId"
      :removable="false"
      :selected-items="railSelectedSongs"
      :remove-handler="removeRailSongs"
      :whitelist-batch-menu="true"
      :batch-play-handler="onRailBatchPlay"
      :play-handler="railPlayHandler"
    />
    <zune-playlist-menu ref="plCardMenuRef" />
    <base-menu v-model="groupMenuShow" :menus="groupMenus" :xy="groupMenuLoc" item-name="name" @menu-click="onGroupMenuClick" />
  </div>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from '@common/utils/vueTools'
import { useRouter } from '@common/utils/vueRouter'
import ZuneIcon from '@renderer/components/zune/ZuneIcon.vue'
import ZuneMusicMenu from '@renderer/components/zune/ZuneMusicMenu.vue'
import ZunePlaylistMenu from '@renderer/components/zune/ZunePlaylistMenu.vue'
import {
  collectionTab,
  selectedPlaylistId,
  collectionPlaylistFilter,
  customListCovers,
  sourceListCovers,
  setSourceListCover,
  DEFAULT_LIST_COVER,
  isValidCollectionPivot,
} from '@renderer/components/zune/collectionTabs'
import { getListDetail } from '@renderer/store/songList/action'
import { downloadList } from '@renderer/store/download/state'
import { getDownloadList } from '@renderer/store/download/action'
import { getListMusics, getListMusicsFromCache, setTempList, removeListMusics } from '@renderer/store/list/action'
import { dialog } from '@renderer/plugins/Dialog'
import { listUpdateTimes, listChangeVersions, defaultList, loveList, bliveList, userLists } from '@renderer/store/list/state'
import { pinGroupAlbumToQuickPlay, groupAlbumPinKey, quickPlayPins, unpinFromQuickPlay, PIN_MENU_LABEL } from '@renderer/components/zune/quickPlayPins'
import { setPlayContext, loadQueueEntries } from '@renderer/components/zune/playContext'
import { playList, playListById, playTempMusic } from '@renderer/core/player'
import { stop } from '@renderer/core/player/action'
import { setPlayMusicInfo, clearTempPlayeList } from '@renderer/store/player/action'
import { openSongCatalog, songHint } from '@renderer/views/Search/catalogIdentity'
import { getSingerPicture } from '@renderer/views/Search/singerPictures'
import { isPlay, musicInfo, playInfo, playMusicInfo } from '@renderer/store/player/state'
import { LIST_IDS } from '@common/constants'
import { assertApiSupport } from '@renderer/store/utils'
import { useRowDragSelect } from '@renderer/utils/rowDragSelect'
import { excludeQueueSongs, applyQueueOverlay, addSongsToQueueView } from '@renderer/components/zune/queueExclusions'

interface AlbumGroup {
  key: string
  title: string
  artist: string
  pic: string | null
  tracks: LX.Music.MusicInfo[]
}

const router = useRouter()
const notice = ref('')
const brokenPics = reactive(new Set<string>())

// 艺术家/专辑/歌曲标签跟随当前播放列表（与底栏「当前播放列表」弹窗同源同顺序），队列变化时实时刷新。
const lastQueueListId = ref<string>(playInfo.playerListId || playMusicInfo.listId || LIST_IDS.DEFAULT)
const queueListId = computed<string>(() => playInfo.playerListId || playMusicInfo.listId || lastQueueListId.value || LIST_IDS.DEFAULT)
const rawQueueSongs = ref<LX.Music.MusicInfo[]>([])
// 艺术家/专辑/歌曲及右侧表格统一基于剔除后的当前播放队列（保存的歌单本身不被修改）
const queueSongs = computed<LX.Music.MusicInfo[]>(() => applyQueueOverlay(queueListId.value, rawQueueSongs.value))
let queueSeq = 0
const refreshQueueSongs = async() => {
  const seq = ++queueSeq
  const entries = await loadQueueEntries(queueListId.value)
  if (seq !== queueSeq) return
  rawQueueSongs.value = entries.map(e => e.song as LX.Music.MusicInfo)
}
watch(queueListId, id => { lastQueueListId.value = id; void refreshQueueSongs() }, { immediate: true })
watch(() => listChangeVersions[queueListId.value] || 0, () => { void refreshQueueSongs() })
watch(() => listUpdateTimes[queueListId.value] || 0, () => { void refreshQueueSongs() })
// 兼容旧本地缓存里可能残留的 genre（流派）分类，自动回落到专辑视图
watch(() => collectionTab.value, tab => {
  if (!isValidCollectionPivot(tab)) collectionTab.value = 'album'
}, { immediate: true })
const playingId = computed(() => musicInfo.id || '')

const normalisePic = (song: LX.Music.MusicInfo) => song?.meta?.picUrl || null
const monogram = (text: string) => Array.from((text || 'Z').trim()).filter(ch => /[\p{L}\p{N}]/u.test(ch)).slice(0, 2).join('').toUpperCase() || 'Z'
const makeGroup = (key: string, title: string, artist: string, pic: string | null, tracks: LX.Music.MusicInfo[]): AlbumGroup => ({ key, title: title || '未命名专辑', artist: artist || '未知艺术家', pic, tracks })

const groups = computed<AlbumGroup[]>(() => {
  const songs = queueSongs.value
  const tab = collectionTab.value
  if (tab === 'song') {
    return songs.map((song, index) => makeGroup(`song:${song.id || index}`, song.name || '未命名歌曲', song.singer || '未知艺术家', normalisePic(song), [song]))
  }
  if (tab === 'artist') {
    const map = new Map<string, AlbumGroup>()
    for (const song of songs) {
      const artist = (song.singer || '未知艺术家').trim()
      let group = map.get(artist)
      if (!group) {
        group = makeGroup(`artist:${artist}`, artist, `${new Set(songs.filter(s => (s.singer || '未知艺术家').trim() === artist).map(s => s.meta?.albumName || s.name)).size} 张专辑`, normalisePic(song), [])
        map.set(artist, group)
      }
      if (!group.pic && normalisePic(song)) group.pic = normalisePic(song)
      group.tracks.push(song)
    }
    return [...map.values()]
  }
  // Album view is the default, matching Zune's collection view.
  const map = new Map<string, AlbumGroup>()
  for (const song of songs) {
    const album = (song.meta?.albumName || '').trim()
    const artist = (song.singer || '未知艺术家').trim()
    if (!album) {
      map.set(`single:${song.id}`, makeGroup(`single:${song.id}`, song.name || '未知专辑', artist, normalisePic(song), [song]))
      continue
    }
    const key = `album:${album}::${artist}`
    let group = map.get(key)
    if (!group) {
      group = makeGroup(key, album, artist, normalisePic(song), [])
      map.set(key, group)
    }
    if (!group.pic && normalisePic(song)) group.pic = normalisePic(song)
    group.tracks.push(song)
  }
  return [...map.values()]
})

const albumCountLabel = computed(() => {
  if (collectionTab.value === 'artist') return `${groups.value.length} 位艺术家`
  if (collectionTab.value === 'song') return `${groups.value.length} 首歌曲`
  return `${groups.value.length} 张专辑`
})

const songsForRail = computed<LX.Music.MusicInfo[]>(() => {
  return queueSongs.value.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-Hans-CN', { numeric: true, sensitivity: 'base' }))
})

// 艺术家卡片头像缓存：key -> 第一位歌手头像 URL
const artistAvatars = reactive<Record<string, string>>({})
const requestedAvatarKeys = new Set<string>()
const splitSingers = (text: string) => (text || '').split(/\s*(?:、|，|,|；|;|\/)\s*/).filter(Boolean)
const firstSingerOf = (group: AlbumGroup) => splitSingers(group.title)[0] || group.title
// 艺术家页左侧只显示艺术家本人配图（多歌手取第一位），不再拿专辑封面代替；未加载到时用占位图
const cardGroupPic = (group: AlbumGroup): string | null => {
  if (collectionTab.value !== 'artist') return group.pic
  return artistAvatars[group.key] || null
}
const ensureArtistAvatars = () => {
  if (collectionTab.value !== 'artist') return
  for (const group of groups.value) {
    if (artistAvatars[group.key] || requestedAvatarKeys.has(group.key)) continue
    requestedAvatarKeys.add(group.key)
    const first = firstSingerOf(group)
    const repTrack = group.tracks.find(s => splitSingers(s.singer || '').includes(first)) || group.tracks[0]
    const hint = repTrack ? songHint(repTrack as LX.Music.MusicInfo) : null
    const credit = hint?.artists?.find(a => a.name === first) || hint?.artists?.[0]
    const src = (repTrack?.source && repTrack.source !== 'local' ? repTrack.source : (hint?.source && hint.source !== 'all' ? hint.source : 'kw')) as string
    void getSingerPicture(src, first, credit?.id).then((url: string) => {
      if (url) artistAvatars[group.key] = url
    }).catch(() => {})
  }
}
watch([() => collectionTab.value, queueSongs], () => { ensureArtistAvatars() }, { immediate: true })

const isGroupPlaying = (group: AlbumGroup) => isPlay.value && !!playingId.value && group.tracks.some(song => song.id === playingId.value)
const handleImageError = (pic: string | null) => { if (pic) brokenPics.add(pic) }

const palettes = [
  ['#472351', '#b62b76', '#ff9a5a'],
  ['#251d45', '#4548a0', '#ef7d95'],
  ['#b13a52', '#ff7957', '#ffc36e'],
  ['#1e3e52', '#267b86', '#a8e0b6'],
  ['#3b2544', '#823177', '#f663b1'],
  ['#463040', '#c45c48', '#ffc576'],
  ['#2d294e', '#715cc6', '#72d5dd'],
  ['#902c5e', '#e7427c', '#ffab6c'],
]
const hashText = (text: string) => {
  let hash = 0
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0
  return Math.abs(hash)
}
const fallbackStyle = (seed: string) => {
  const palette = palettes[hashText(seed) % palettes.length]
  return { background: `radial-gradient(circle at 73% 22%, ${palette[2]}99 0%, transparent 28%), linear-gradient(138deg, ${palette[0]} 4%, ${palette[1]} 58%, ${palette[2]} 118%)` }
}

let noticeTimer: ReturnType<typeof setTimeout> | null = null
const flashNotice = (message: string) => {
  notice.value = message
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { notice.value = '' }, 3600)
}

const playTracks = async(tracks: LX.Music.MusicInfo[], startIndex = 0, kind: 'songlist' | 'album' = 'album') => {
  const target = tracks[startIndex]
  if (!target) return
  if (!assertApiSupport(target.source)) {
    flashNotice('当前音源暂不可播放，请切换音源或选择已下载歌曲')
    return
  }
  try {
    setPlayContext(kind, kind === 'album' ? (selectedGroup.value?.title || target.meta?.albumName || '') : '收藏歌曲')
    // 不覆盖当前播放列表（不写 temp 列表、不改 playerListId），也不往稍后播放队列插入歌曲导致重复。
    // 歌曲页里歌曲本身属于当前播放列表，直接在原队列中按 ID 定位播放；艺术家/专辑页用临时插播播放该曲目，播完自动回到原队列。
    if (collectionTab.value === 'song' && queueSongs.value.some(s => s.id === target.id)) {
      playListById(queueListId.value, target.id)
    } else {
      playTempMusic(queueListId.value, target)
    }
  } catch (err) {
    console.warn('[zune-collection] play failed', err)
    flashNotice('暂时无法播放这首歌，请稍后重试')
  }
}
const playGroup = (group: AlbumGroup) => { void playTracks(group.tracks, 0) }

const groupMenuShow = ref(false)
const groupMenuLoc = reactive({ x: 0, y: 0 })
const groupMenuTarget = ref<AlbumGroup | null>(null)
const groupMenus = computed(() => {
  void quickPlayPins.value
  const target = groupMenuTarget.value
  const pinned = target ? quickPlayPins.value.some(p => p.key === groupAlbumPinKey(target)) : false
  const tail = pinned
    ? { name: '从 Quickplay 取消锁定', action: 'unpinQuickPlay' }
    : { name: PIN_MENU_LABEL, action: 'pinQuickPlay' }
  if (collectionTab.value === 'artist') {
    return [{ name: '播放全部', action: 'play' }, { name: '查看歌手', action: 'viewArtist' }, tail]
  }
  if (collectionTab.value === 'album' && target && target.key.startsWith('album:')) {
    return [{ name: '播放全部', action: 'play' }, { name: '查看专辑全部歌曲', action: 'viewAlbumSongs' }, tail]
  }
  return [{ name: '播放全部', action: 'play' }, tail]
})
const openGroupMenu = (event: MouseEvent, group: AlbumGroup) => {
  event.preventDefault()
  event.stopPropagation()
  groupMenuTarget.value = group
  groupMenuLoc.x = event.pageX
  groupMenuLoc.y = event.pageY
  groupMenuShow.value = true
}
const onGroupMenuClick = (menu: { action?: string }) => {
  groupMenuShow.value = false
  const target = groupMenuTarget.value
  if (!target || !menu) return
  if (menu.action === 'play') playGroup(target)
  else if (menu.action === 'pinQuickPlay') pinGroupAlbumToQuickPlay(target)
  else if (menu.action === 'unpinQuickPlay') unpinFromQuickPlay(groupAlbumPinKey(target))
  else if (menu.action === 'viewArtist') viewGroupArtist(target)
  else if (menu.action === 'viewAlbumSongs') viewGroupAlbumSongs(target)
}
// 跳转到原版 LX 专辑歌曲详情页（标题 + 查看歌手/播放/收藏 + 专辑全部曲目表格）
const viewGroupAlbumSongs = (group: AlbumGroup) => {
  const matchTitle = group.tracks.filter(s => (s.meta?.albumName || '').trim() === group.title)
  const track = matchTitle.find(s => (s.meta as any)?.albumId || (s.meta as any)?.albumMid) || matchTitle[0] || group.tracks[0]
  if (!track) return
  void openSongCatalog(router, track, 'album')
}
// 原版 LX「查看歌手」逻辑：单歌手直接进入该歌手页面；多歌手进入「选择歌手」卡片列表供选择
const viewGroupArtist = (group: AlbumGroup) => {
  if (!group.tracks.length) return
  const singers = splitSingers(group.title)
  const rep = group.tracks.find(t => splitSingers(t.singer || '').join('、') === singers.join('、')) || group.tracks[0]
  void openSongCatalog(router, rep, 'artist', null)
}

// 右侧表格数据：直接引用对应分类/歌单选中的曲目列表；未选中具体项时为全部收藏歌曲
const selectedGroupKey = ref<string | null>(null)
const selectedGroup = computed<AlbumGroup | null>(() => groups.value.find(g => g.key === selectedGroupKey.value) || null)
const rightTableSongs = computed<LX.Music.MusicInfo[]>(() => selectedGroup.value ? selectedGroup.value.tracks : queueSongs.value)
const rightTableSubtitle = computed(() => selectedGroup.value ? selectedGroup.value.title : '当前播放列表')
watch(() => collectionTab.value, () => { selectedGroupKey.value = null })
const onGroupClick = (group: AlbumGroup) => {
  // 艺术家/专辑左侧卡片点击仅筛选右侧歌曲列表，不触发播放；右侧「返回」可回到全部歌曲
  selectedGroupKey.value = group.key
}
const goExplore = () => { void router.push('/songList/square') }

// ── 歌单页（播放列表）数据与交互 ──────────────────────────────
interface PlaylistEntry {
  id: string
  name: string
  pic: string
  count: number
  builtin: boolean
}

const cachedSongsOf = (id: string): LX.Music.MusicInfo[] => {
  try { return [...((getListMusicsFromCache(id) || []) as LX.Music.MusicInfo[])] } catch (_) { return [] }
}

// 响应式记录每个列表的歌曲数量，保证首次异步加载后左侧卡片计数立即刷新
const playlistCounts = ref<Record<string, number>>({})
const refreshPlaylistCounts = async() => {
  const ids = [defaultList.id, loveList.id, bliveList.id, ...userLists.map(l => l.id)]
  await Promise.all(ids.map(async id => {
    try {
      const list = await getListMusics(id)
      playlistCounts.value = { ...playlistCounts.value, [id]: (list || []).length }
    } catch (_) {}
  }))
}

const playlists = computed<PlaylistEntry[]>(() => {
  void customListCovers.value
  void sourceListCovers.value
  void playlistCounts.value
  const baseIds = [defaultList.id, loveList.id, bliveList.id, ...userLists.map(l => l.id)]
  baseIds.forEach(id => { void listUpdateTimes[id]; void listChangeVersions[id] })

  const countOf = (id: string) => {
    const cached = getListMusicsFromCache(id)
    return cached ? cached.length : (playlistCounts.value[id] ?? 0)
  }
  const builtins: PlaylistEntry[] = [
    { id: defaultList.id, name: window.i18n.t(defaultList.name), pic: DEFAULT_LIST_COVER, count: countOf(defaultList.id), builtin: true },
    { id: loveList.id, name: window.i18n.t(loveList.name), pic: DEFAULT_LIST_COVER, count: countOf(loveList.id), builtin: true },
    { id: bliveList.id, name: window.i18n.t(bliveList.name), pic: DEFAULT_LIST_COVER, count: countOf(bliveList.id), builtin: true },
  ]
  const customs: PlaylistEntry[] = userLists.map(item => {
    const songs = cachedSongsOf(item.id)
    const songPic = songs.find(s => s?.meta?.picUrl)?.meta?.picUrl || ''
    // 优先级：自定义上传封面 > 收藏歌单自身封面(info.img) > 首歌曲封面 > 缺省图
    const pic = customListCovers.value[item.id] || sourceListCovers.value[item.id] || songPic || DEFAULT_LIST_COVER
    return {
      id: item.id,
      name: item.name,
      pic,
      count: countOf(item.id) || songs.length,
      builtin: false,
    }
  })
  return [...builtins, ...customs]
})

// 为从卖场/账号收藏的歌单拉取并缓存歌单自身的封面 URL
const fetchingCovers = new Set<string>()
const resolveSonglistCovers = () => {
  for (const item of userLists) {
    if (!item.source || !item.sourceListId) continue
    if (sourceListCovers.value[item.id] || fetchingCovers.has(item.id)) continue
    const rawId = String(item.sourceListId)
    const realId = rawId.startsWith(`${item.source}__`) ? rawId.slice(`${item.source}__`.length) : rawId
    fetchingCovers.add(item.id)
    getListDetail(realId, item.source, 1).then(res => {
      const img = (res?.info as any)?.img
      if (img) setSourceListCover(item.id, img)
    }).catch(() => {}).finally(() => { fetchingCovers.delete(item.id) })
  }
}
watch(() => userLists.map(u => `${u.id}:${u.source}:${u.sourceListId}`).join('|'), resolveSonglistCovers, { immediate: true })
watch(() => userLists.map(u => u.id).join(','), () => { void refreshPlaylistCounts() })

const currentPlaylistName = computed(() => playlists.value.find(p => p.id === selectedPlaylistId.value)?.name || '歌单')
const rawPlSongs = ref<LX.Music.MusicInfo[]>([])
// 顶栏「搜索歌单内歌曲...」实时过滤当前打开歌单的歌曲；点击播放/右键菜单均按过滤后索引取歌曲（playListById 按 id 定位原歌单歌曲）
const currentPlSongs = computed<LX.Music.MusicInfo[]>(() => {
  const q = collectionPlaylistFilter.value.trim().toLowerCase()
  if (!q) return rawPlSongs.value
  return rawPlSongs.value.filter(s => (s.name || '').toLowerCase().includes(q) || (s.singer || '').toLowerCase().includes(q))
})

const refreshPlaylistSongs = async(id: string) => {
  if (selectedPlaylistId.value !== id) return
  rawPlSongs.value = cachedSongsOf(id)
  try {
    const fresh = await getListMusics(id)
    playlistCounts.value = { ...playlistCounts.value, [id]: (fresh || []).length }
    if (selectedPlaylistId.value === id) rawPlSongs.value = [...(fresh || [])] as LX.Music.MusicInfo[]
  } catch (err) {
    console.warn('[zune] load playlist songs failed', id, err)
  }
}

const selectPlaylist = (id: string) => {
  if (selectedPlaylistId.value === id) return
  selectedPlaylistId.value = id
}
const isPlaylistPlaying = (id: string) => isPlay.value && selectedPlaylistId.value === id

watch(selectedPlaylistId, () => { collectionPlaylistFilter.value = '' })
watch([selectedPlaylistId, () => listUpdateTimes[selectedPlaylistId.value], () => listChangeVersions[selectedPlaylistId.value], () => playlists.value.map(p => p.id).join(',')], () => {
  if (!playlists.value.some(p => p.id === selectedPlaylistId.value)) selectedPlaylistId.value = LIST_IDS.DEFAULT
  void refreshPlaylistSongs(selectedPlaylistId.value)
}, { immediate: true })

const ensurePlaylistListsLoaded = () => {
  void getListMusics(LIST_IDS.DEFAULT).catch(() => {})
  void getListMusics(LIST_IDS.LOVE).catch(() => {})
  void getListMusics(bliveList.id).catch(() => {})
  for (const item of userLists) void getListMusics(item.id).catch(() => {})
}

watch(() => collectionTab.value, tab => {
  if (tab === 'songlist') { ensurePlaylistListsLoaded(); resolveSonglistCovers(); void refreshPlaylistCounts() }
})

const playPlaylistSong = async(listId: string, index: number) => {
  const target = currentPlSongs.value[index]
  if (!target || listId !== selectedPlaylistId.value) return
  if (!assertApiSupport(target.source)) {
    flashNotice('当前音源暂不可播放，请切换音源或选择已下载歌曲')
    return
  }
  try {
    await getListMusics(listId)
    setPlayContext('songlist', playlists.value.find(p => p.id === listId)?.name || '')
    playListById(listId, target.id)
  } catch (err) {
    console.warn('[zune] play playlist song failed', err)
    flashNotice('暂时无法播放这首歌，请稍后重试')
  }
}

const playPlaylistAll = (listId: string) => {
  setPlayContext('songlist', playlists.value.find(p => p.id === listId)?.name || '')
  if (listId !== selectedPlaylistId.value) {
    selectedPlaylistId.value = listId
    void refreshPlaylistSongs(listId).then(async() => {
      if (!currentPlSongs.value.length) return
      try { await getListMusics(listId); playList(listId, 0) } catch (_) {}
    })
    return
  }
  if (!currentPlSongs.value.length) return
  void getListMusics(listId).then(() => { playList(listId, 0) }).catch(() => {})
}

onMounted(() => {
  void getListMusics(LIST_IDS.DEFAULT).catch(() => {})
  void getListMusics(LIST_IDS.LOVE).catch(() => {})
  void getListMusics(bliveList.id).catch(() => {})
  void getDownloadList().catch(() => {})
  resolveSonglistCovers()
  void refreshPlaylistCounts()
  if (collectionTab.value === 'songlist') ensurePlaylistListsLoaded()
})
onBeforeUnmount(() => { if (noticeTimer) clearTimeout(noticeTimer); collectionPlaylistFilter.value = '' })

// ── 原版 LX 右键菜单接入 ─────────────────────────────────────
const plSongMenuRef = ref<{ openMenu: (e: MouseEvent, index: number) => void } | null>(null)
const railMenuRef = ref<{ openMenu: (e: MouseEvent, index: number) => void } | null>(null)
const plCardMenuRef = ref<{ openMenu: (e: MouseEvent, listId: string) => void } | null>(null)

const openPlSongMenu = (event: MouseEvent, index: number) => plSongMenuRef.value?.openMenu(event, index)
const openRailSongMenu = (event: MouseEvent, index: number) => railMenuRef.value?.openMenu(event, index)
const openPlaylistMenu = (event: MouseEvent, listId: string) => plCardMenuRef.value?.openMenu(event, listId)
const plMenuPlayHandler = (index: number) => { void playPlaylistSong(selectedPlaylistId.value, index) }
const railPlayHandler = (index: number) => { void playTracks(rightTableSongs.value, index, selectedGroup.value ? 'album' : 'songlist') }
const onPlBatchPlay = (songs: LX.Music.MusicInfo[]) => { void onBatchPlaySongs(songs, selectedPlaylistId.value) }
const onRailBatchPlay = (songs: LX.Music.MusicInfo[]) => { void onBatchPlaySongs(songs, queueListId.value) }
const uniqueSongList = (songs: LX.Music.MusicInfo[]) => {
  const seen = new Set<string>()
  return (songs || []).filter(s => {
    if (!s?.id) return false
    const k = String(s.id)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
// 批量「播放」（马上播放）：所选歌曲加入当前播放列表，并立即在当前播放列表中从第一首开始播放
const onBatchPlaySongs = (songs: LX.Music.MusicInfo[], targetListId?: string) => {
  const unique = uniqueSongList(songs)
  const listId = targetListId || queueListId.value
  if (!unique.length || !listId) return
  addSongsToQueueView(listId, unique)
  const effList = applyQueueOverlay(listId, getListMusicsFromCache(listId) || [])
  const startIndex = Math.max(0, effList.findIndex(s => String(s.id) === String(unique[0].id)))
  setPlayContext('songlist', '当前播放列表')
  // 立即播放刚加入队列的选中歌曲；resetOverlay=false 保留刚调整的队列状态
  playList(listId, startIndex, false)
}

// ── 右侧歌曲表格多选（Ctrl+A 全选、Ctrl 单击多选、拖动多选）与双击播放 ──
// 仅应用于本页（图3布局的歌曲表格），不作用于底栏「当前播放列表」弹窗或其它页面。
const tableScrollRef = ref<HTMLElement | null>(null)
const checkedIndices = ref<Set<number>>(new Set())
let dragBaseIndices = new Set<number>()
let lastAnchorIndex = 0
const tableSongs = computed<LX.Music.MusicInfo[]>(() => collectionTab.value === 'songlist' ? currentPlSongs.value : rightTableSongs.value)
const selectedSongsOf = (list: LX.Music.MusicInfo[]) => [...checkedIndices.value].sort((a, b) => a - b).map(i => list[i]).filter(Boolean) as LX.Music.MusicInfo[]
const railSelectedSongs = computed<LX.Music.MusicInfo[]>(() => selectedSongsOf(rightTableSongs.value))
const plSelectedSongs = computed<LX.Music.MusicInfo[]>(() => selectedSongsOf(currentPlSongs.value))
const removeSongsFromCurrentQueue = async(songs: LX.Music.MusicInfo[]) => {
  const clean = songs.filter(Boolean)
  if (!clean.length) return
  const listId = queueListId.value
  if (!listId) return
  const canSyncListDelete = listId === LIST_IDS.DEFAULT || listId === LIST_IDS.TEMP
  if (clean.length > 1 || !canSyncListDelete) {
    const message = canSyncListDelete
      ? `确定从当前播放列表中移除选中的 ${clean.length} 首歌曲吗？`
      : `确定从当前播放列表中移除这 ${clean.length} 首歌曲吗？（仅移出播放队列，不会删除歌单里的歌曲）`
    const ok = await dialog.confirm({ message, confirmButtonText: '移除', cancelButtonText: '取消' })
    if (!ok) return
  }
  if (canSyncListDelete) {
    // 试听列表（及临时队列）：允许直接同步删除列表本身
    await removeListMusics({ listId, ids: clean.map(s => s.id) })
  } else {
    // 已保存歌单：只剔除出当前播放队列（底栏弹窗、本页三标签及连播同步跳过），保存的歌单不受影响
    excludeQueueSongs(listId, clean.map(s => s.id))
  }
  checkedIndices.value = new Set()
  // 同步处理正在播放的歌曲：队列被移除空时停止播放并清空底栏歌曲；若移除的包含当前曲但队列仍有剩余，则切到剩余第一首
  const remaining = applyQueueOverlay(listId, getListMusicsFromCache(listId) || [])
  const removedIds = new Set(clean.map(s => String(s.id)))
  const currentSongId = musicInfo.id || playMusicInfo.musicInfo?.id
  const removedCurrent = !!currentSongId && removedIds.has(String(currentSongId))
  if (!remaining.length) {
    clearTempPlayeList()
    if ((window as any).lx) (window as any).lx.isPlayedStop = true
    stop()
    setTimeout(() => { setPlayMusicInfo(null, null) }, 0)
    setPlayContext('other')
  } else if (removedCurrent) {
    setPlayContext('songlist', '当前播放列表')
    playList(listId, 0, false)
  }
}
const removeRailSongs = (index: number, items: LX.Music.MusicInfo[]) => {
  const target = (items && items.length ? items : [rightTableSongs.value[index]]).filter(Boolean) as LX.Music.MusicInfo[]
  void removeSongsFromCurrentQueue(target)
}
const removeSelectedTableSongs = async() => {
  if (collectionTab.value === 'songlist') {
    const songs = selectedSongsOf(currentPlSongs.value)
    if (songs.length) await removeListMusics({ listId: selectedPlaylistId.value, ids: songs.map(s => s.id) })
    checkedIndices.value = new Set()
    return
  }
  await removeSongsFromCurrentQueue(selectedSongsOf(rightTableSongs.value))
}

watch(() => [collectionTab.value, selectedGroupKey.value, selectedPlaylistId.value], () => {
  checkedIndices.value = new Set()
})

const rowDrag = useRowDragSelect({
  getScrollContainer: () => tableScrollRef.value,
  onRangeSelect: (anchor, hover, additive) => {
    const next = additive ? new Set<number>(dragBaseIndices) : new Set<number>()
    const start = Math.max(0, Math.min(anchor, hover))
    const end = Math.min(tableSongs.value.length - 1, Math.max(anchor, hover))
    for (let i = start; i <= end; i++) next.add(i)
    checkedIndices.value = next
  },
})

const onTableRowMouseDown = (event: MouseEvent, index: number) => {
  if (event.button !== 0) return
  dragBaseIndices = new Set(checkedIndices.value)
  rowDrag.startDrag(event, index, event.ctrlKey || event.metaKey)
}
const onTableRowClick = (event: MouseEvent, index: number) => {
  if (rowDrag.consumeDragClick()) return
  const next = new Set<number>()
  if (event.ctrlKey || event.metaKey) {
    for (const i of checkedIndices.value) next.add(i)
    if (next.has(index)) next.delete(index)
    else next.add(index)
    lastAnchorIndex = index
  } else if (event.shiftKey) {
    const start = Math.max(0, Math.min(lastAnchorIndex, index))
    const end = Math.min(tableSongs.value.length - 1, Math.max(lastAnchorIndex, index))
    for (let i = start; i <= end; i++) next.add(i)
  } else {
    next.add(index)
    lastAnchorIndex = index
  }
  checkedIndices.value = next
}
const onTableRowDblClick = (event: MouseEvent, index: number) => {
  if (!tableSongs.value[index]) return
  if (collectionTab.value === 'songlist') {
    void playPlaylistSong(selectedPlaylistId.value, index)
    return
  }
  void playTracks(rightTableSongs.value, index, selectedGroup.value ? 'album' : 'songlist')
}
const onCollectionTableKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Delete') {
    const target = event.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
    const box = tableScrollRef.value
    if (!box || (!box.matches(':hover') && !box.parentElement?.matches(':hover') && !box.contains(target))) return
    if (!checkedIndices.value.size) return
    event.preventDefault()
    event.stopPropagation()
    void removeSelectedTableSongs()
    return
  }
  if (!(event.ctrlKey || event.metaKey) || String(event.key).toLowerCase() !== 'a') return
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
  const box = tableScrollRef.value
  if (!box) return
  const hovered = box.matches(':hover') || !!box.parentElement?.matches(':hover')
  const focused = !!target && box.contains(target)
  if (!hovered && !focused) return
  event.preventDefault()
  event.stopPropagation()
  const next = new Set<number>()
  for (let i = 0; i < tableSongs.value.length; i++) next.add(i)
  checkedIndices.value = next
}
onMounted(() => window.addEventListener('keydown', onCollectionTableKeydown, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onCollectionTableKeydown, true))
</script>

<style module lang="less">
.collection {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(318px, 25.55vw, 612px);
  grid-template-rows: minmax(0, 1fr);
  column-gap: clamp(26px, 3.64vw, 87px);
  padding: var(--zune-header-height) var(--zune-page-right) var(--zune-player-height) var(--zune-page-left);
  box-sizing: border-box;
  color: var(--color-font);
  background: var(--color-main-background);
  overflow: hidden;
  font-family: var(--app-font-family);
  -webkit-font-smoothing: antialiased;
  &, * { box-sizing: border-box; }
  button { font: inherit; }
}

.albumPane {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: clamp(8px, .6vw, 14px);
}
.albumHead {
  flex: none;
  display: flex;
  align-items: baseline;
  gap: clamp(6px, .5vw, 12px);
  padding-left: 0;
  line-height: 1.25;
  margin-bottom: clamp(20px, 1.7vw, 41px);
  white-space: nowrap;
}
.countStrong { color: var(--color-font); font-size: clamp(13px, .88vw, 21px); font-weight: 700; letter-spacing: .005em; }
.countSoft { color: #777377; font-size: clamp(13px, .84vw, 20px); font-weight: 300; letter-spacing: .01em; }
.albumScroll {
  flex: auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: clamp(14px, 1.2vw, 29px);
  scrollbar-gutter: stable;
  &::-webkit-scrollbar { width: 8px; background: transparent; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: #a9a7a9; border: 1px solid #a9a7a9; border-radius: 2px; }
}
.albumGrid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: clamp(14px, 1.43vw, 34px);
  row-gap: clamp(18px, 1.47vw, 35px);
  padding-right: 0;
  padding-bottom: clamp(76px, 7vw, 168px);
  align-items: start;
}
.layout_song { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.layout_artist { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.album { min-width: 0; animation: albumEnter .52s cubic-bezier(.2,.7,.2,1) both; animation-delay: min(calc(var(--stagger, 0) * 24ms), 360ms); }
@keyframes albumEnter { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: translateY(0); } }
.album:nth-child(n+17) { animation: none; }
.coverBtn {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
  padding: 0;
  border: 0;
  background: #f0eef0;
  overflow: hidden;
  cursor: pointer;
  isolation: isolate;
  outline-offset: 3px;
  img { width: 100%; height: 100%; display: block; object-fit: cover; transition: transform .55s cubic-bezier(.2,.7,.2,1), filter .4s ease; -webkit-user-drag: none; }
  &:hover img, &:focus-visible img { transform: scale(1.035); filter: brightness(.84); }
  &:hover .coverShade, &:focus-visible .coverShade { opacity: 1; }
  &:hover .coverPlay, &:focus-visible .coverPlay { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  &:active .coverPlay { transform: translate(-50%, -50%) scale(.92); }
}
.coverShade { position: absolute; inset: 0; opacity: 0; background: radial-gradient(circle at 50% 50%, rgba(12,6,12,.06), rgba(12,6,12,.3)); transition: opacity .25s ease; pointer-events: none; }
.coverPlay {
  position: absolute; left: 50%; top: 50%; width: clamp(38px, 3vw, 58px); height: clamp(38px, 3vw, 58px); transform: translate(-50%, -50%) scale(.72); opacity: 0;
  border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; background: var(--color-primary); box-shadow: 0 0 0 1px rgba(255,255,255,.38) inset, 0 6px 22px rgba(0,0,0,.26);
  transition: opacity .22s ease, transform .26s cubic-bezier(.2,.8,.2,1); pointer-events: none;
}
.fallbackCover { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; color: #fff; text-align: center; }
.fallbackRing { position: absolute; width: 68%; aspect-ratio: 1; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); box-shadow: 0 0 0 16px rgba(255,255,255,.045), 0 0 0 34px rgba(255,255,255,.04), inset 0 0 45px rgba(0,0,0,.2); }
.fallbackRing::before, .fallbackRing::after { content: ''; position: absolute; background: rgba(255,255,255,.24); }
.fallbackRing::before { left: 50%; top: -10%; bottom: -10%; width: 1px; }
.fallbackRing::after { top: 50%; left: -10%; right: -10%; height: 1px; }
.fallbackMonogram { position: relative; font-size: clamp(30px, 3.25vw, 76px); line-height: 1; font-weight: 200; letter-spacing: .08em; text-shadow: 0 2px 16px rgba(0,0,0,.24); padding-left: .08em; }
.fallbackArtist { position: relative; max-width: 78%; margin-top: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(255,255,255,.82); font-size: clamp(10px, .67vw, 16px); font-weight: 300; letter-spacing: .08em; text-transform: uppercase; }
.albumTitle { margin-top: clamp(8px, .64vw, 15px); color: var(--color-font); font-size: clamp(13px, .865vw, 21px); font-weight: 400; line-height: 1.28; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: .005em; }
.albumBy { margin-top: clamp(2px, .15vw, 4px); color: #827d82; font-size: clamp(12px, .82vw, 20px); font-weight: 300; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.albumPlaying .albumTitle { color: var(--color-primary); }
.albumPlaying .albumBy { color: var(--color-primary-dark-100); }

.emptyState {
  min-height: clamp(280px, 36vh, 480px);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; padding: 24px 8vw 0;
  color: #777177;
  h2 { margin: 22px 0 8px; color: #343034; font-size: clamp(18px, 1.3vw, 30px); font-weight: 300; letter-spacing: .035em; }
  p { margin: 0; max-width: 420px; font-size: clamp(12px, .8vw, 18px); font-weight: 300; line-height: 1.85; color: #9a9499; }
}
.emptyOrb { width: 86px; height: 86px; display: flex; align-items: center; justify-content: center; border-radius: 50%; color: #d8cfd8; border: 1px solid #ebe4ea; background: radial-gradient(circle at 36% 28%, #ffe5f2, #f9f1f7); box-shadow: 0 10px 32px rgba(170, 80, 140, .09); }
.emptyBtn { margin-top: 22px; display: inline-flex; align-items: center; gap: 7px; padding: 9px 19px; border: 1px solid #d8d1d7; background: #fff; color: #49414a; font-size: 13px; cursor: pointer; transition: all .2s ease; &:hover { border-color: var(--color-primary); color: var(--color-primary); } }

.songPane {
  position: relative;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: clamp(8px, .6vw, 14px);
}
.songHead {
  flex: none;
  display: flex; align-items: center; justify-content: space-between;
  margin-top: 0;
  height: clamp(25px, 1.8vw, 43px);
  padding: 0 clamp(16px, 1.7vw, 41px) 0 clamp(0px, .05vw, 1px);
  color: #1e1a1e;
}
.songCount {
  display: flex; align-items: baseline; gap: clamp(3px, .2vw, 5px); line-height: 1;
  strong { font-size: clamp(13px, .875vw, 21px); font-weight: 700; letter-spacing: .015em; }
  span { font-size: clamp(13px, .86vw, 20px); font-weight: 500; margin-left: 1px; }
  small { margin-left: clamp(2px, .3vw, 7px); color: #969196; font-size: clamp(11px, .74vw, 17.5px); font-weight: 300; letter-spacing: .015em; }
}
.railIcons { display: flex; align-items: center; gap: clamp(10px, .95vw, 23px); padding-right: clamp(8px, .72vw, 17px); color: #181418; }
.songScroll {
  flex: auto; min-height: 0; overflow-y: scroll; overflow-x: hidden;
  margin-top: clamp(11px, .74vw, 18px);
  padding: 0 clamp(12px, 1.05vw, 25px) 0 clamp(0px, .04vw, 1px);
  scrollbar-width: auto; scrollbar-color: #a9a7aa #fff;
  &::-webkit-scrollbar { width: clamp(10px, .77vw, 18px); background: #fff; }
  &::-webkit-scrollbar-track { background: #fff; }
  &::-webkit-scrollbar-thumb { background: #a4a3a5; border: 1px solid #fff; border-radius: 3px; min-height: 40px; }
  &::-webkit-scrollbar-thumb:hover { background: #868487; }
}
.songList { list-style: none; margin: 0; padding: 0 0 clamp(72px, 6vw, 150px) 0; }
.songRow {
  position: relative;
  width: 100%;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: clamp(5px, .48vw, 11.5px) 0;
  border: 0; background: transparent; text-align: left; cursor: pointer; color: #201c20;
  font-size: clamp(14px, .98vw, 23.5px); font-weight: 400; line-height: 1.25; letter-spacing: .013em;
  overflow: hidden;
  transition: color .18s ease;
  &::before { content: ''; position: absolute; left: clamp(-12px, -.85vw, -20px); top: 50%; width: clamp(3px, .2vw, 5px); height: 0; background: var(--color-primary); transform: translateY(-50%); transition: height .2s ease; }
  &:hover { color: var(--color-primary); }
  &:hover::before { height: 58%; }
}
.songName { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.songActive { color: var(--color-primary); font-weight: 500; &::before { height: 58%; } }
.rowWave { flex: none; display: none; align-items: flex-end; gap: 2px; width: 16px; height: 15px; margin-right: 4px; color: var(--color-primary); i { width: 2px; background: currentColor; height: 35%; } i:nth-child(2) { height: 90%; } i:nth-child(3) { height: 60%; } }
.songActive .rowWave { display: inline-flex; }
.railEmpty { color: #9e989e; font-size: clamp(13px, .9vw, 21px); font-weight: 300; padding: 26px 0; }
.notice {
  position: absolute; left: 50%; bottom: calc(var(--zune-player-height) + clamp(10px, 1vw, 20px)); transform: translateX(-50%);
  max-width: 92%; padding: 10px 18px; background: rgba(31, 19, 30, .93); color: #f7eaf2; font-size: 13px; line-height: 1.4; box-shadow: 0 8px 28px rgba(65, 20, 50, .24); border-left: 3px solid var(--color-primary); white-space: nowrap; z-index: 4;
}
.zune-fade-enter-active, .zune-fade-leave-active { transition: opacity .2s ease; }
.zune-fade-enter-from, .zune-fade-leave-to { opacity: 0; }


.railActions { display: inline-flex; align-items: center; gap: 10px; margin-right: 0; }
.clearFilterBtn {
  height: clamp(20px, 1.35vw, 26px);
  padding: 0 10px;
  border: 1px solid #d8d1d7;
  background: transparent;
  color: var(--color-font);
  font-size: clamp(11px, .72vw, 13px);
  cursor: pointer;
  &:hover { border-color: var(--color-primary); color: var(--color-primary); }
}

/* 歌单页布局：左侧沿用专辑页封面网格比例，右侧歌曲表加宽并缩小字号避免截断 */
.collection.playlistMode {
  grid-template-columns: minmax(0, 1fr) clamp(500px, 42vw, 900px);
}
.plRightPane {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: clamp(8px, .6vw, 14px);
}

.playAllBtn {
  flex: none;
  margin-right: 0;
  height: clamp(20px, 1.35vw, 26px);
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  border: 1px solid var(--color-primary-alpha-600);
  background: transparent;
  color: var(--color-primary);
  font-size: clamp(11px, .72vw, 13px);
  line-height: 1;
  cursor: pointer;
  transition: background-color .18s ease, color .18s ease;
  &:hover { background: var(--color-primary); color: #fff; }
}
.plTableHead, .plRow {
  display: grid;
  grid-template-columns: clamp(20px, 1.4vw, 28px) minmax(0, 2.5fr) minmax(0, 1.8fr) minmax(0, 1.8fr) clamp(38px, 2.8vw, 52px);
  column-gap: clamp(8px, .6vw, 13px);
  align-items: center;
}
.plTableHead {
  flex: none;
  margin: clamp(8px, .55vw, 12px) clamp(14px, 1.2vw, 24px) 0 0;
  padding: 0 4px clamp(6px, .45vw, 9px);
  border-bottom: 1px solid #ebe7eb;
  color: #969196;
  font-size: clamp(11px, .74vw, 14px);
  font-weight: 400;
}
.plTableScroll {
  flex: auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: clamp(14px, 1.2vw, 24px);
  &::-webkit-scrollbar { width: 8px; background: transparent; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: #c7c4c7; border-radius: 4px; }
  &::-webkit-scrollbar-thumb:hover { background: #a9a7a9; }
}
.plRow {
  width: 100%;
  user-select: none;
  padding: clamp(6px, .45vw, 10px) 4px;
  border: 0;
  border-bottom: 1px solid #f5f2f5;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: var(--color-font);
  font-size: clamp(12px, .85vw, 14px);
  line-height: 1.35;
  transition: background-color .15s ease, color .15s ease;
  &:hover { background: var(--color-primary-alpha-900); color: var(--color-primary); }
}
.plRowActive { color: var(--color-primary); background: var(--color-primary-alpha-900); }
.colIndex { color: #b2aeb3; font-size: .9em; font-variant-numeric: tabular-nums; }
.plRowActive .colIndex { color: var(--color-primary); }
.plRightPane .plRow { font-size: clamp(12px, .85vw, 14px); }
.plRightPane .playAllBtn { font-size: clamp(11px, .72vw, 13px); }
.colName, .colArtist, .colAlbum { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.colName { display: flex; align-items: baseline; gap: 6px; }
.plSongTitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.plSongSrc { flex: none; color: var(--color-primary-light-100); font-size: .78em; font-weight: 400; }
.colArtist, .colAlbum { color: #6f6970; }
.plRow:hover .colArtist, .plRow:hover .colAlbum, .plRowActive .colArtist, .plRowActive .colAlbum { color: var(--color-primary); }
.colTime { color: #8d878d; font-variant-numeric: tabular-nums; font-size: .92em; }
.plEmpty { padding: 48px 0; text-align: center; color: #a39da3; font-size: 14px; }

@media (max-width: 1180px) {
  .collection { grid-template-columns: minmax(0, 1fr) clamp(270px, 27vw, 360px); column-gap: 26px; padding-left: var(--zune-page-left); padding-right: var(--zune-page-right); }
  .collection.playlistMode { grid-template-columns: minmax(0, 1fr) clamp(430px, 46vw, 560px); column-gap: 20px; }
  .albumGrid { padding-right: 6px; column-gap: 15px; }
  .albumScroll { padding-right: 6px; }
}
@media (prefers-reduced-motion: reduce) {
  .album, .album img, .coverPlay, .coverShade, .zune-fade-enter-active, .zune-fade-leave-active { animation: none !important; transition: none !important; }
}
/* 「歌曲」标签铺满整页：左侧 .albumHead 与右侧 .songHead 叠放在同一通栏行，文字样式/位置与专辑页完全同源 */
.collection.playlistMode.songMode { grid-template-columns: minmax(0, 1fr); }
.songMode .albumPane { grid-column: 1; grid-row: 1; pointer-events: none; background: transparent; }
.songMode .albumScroll { display: none; }
.songMode .plRightPane { grid-column: 1; grid-row: 1; }
.songMode .songHead { justify-content: flex-end; }

.plRow.plRowChecked, .plRow.plRowChecked:hover { background: #f3dbe8; }
.plRow.plRowActive.plRowChecked { background: #efc7dc; }
</style>
