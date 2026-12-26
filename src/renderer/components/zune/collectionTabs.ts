/* eslint-disable @typescript-eslint/no-dynamic-delete */
import { ref } from '@common/utils/vueTools'

export type CollectionPivotId = 'artist' | 'album' | 'song' | 'songlist'

export interface CollectionPivotItem {
  id: CollectionPivotId
  label: string
}

// 收藏页的分类视图状态：标签渲染在顶栏副导航左侧（与「音乐」一行对齐），
// 视图内容由 ZuneCollection 读取同一份状态渲染。已移除「流派」。
export const collectionTab = ref<CollectionPivotId>('album')

export const collectionPivots: CollectionPivotItem[] = [
  { id: 'artist', label: '艺术家' },
  { id: 'album', label: '专辑' },
  { id: 'song', label: '歌曲' },
  { id: 'songlist', label: '播放列表' },
]

export const isValidCollectionPivot = (id: unknown): id is CollectionPivotId =>
  collectionPivots.some(p => p.id === id)

// 歌单页当前选中的列表 id（默认「试听列表」）
export const selectedPlaylistId = ref<string>('default')

// 收藏页顶栏「搜索歌单内歌曲...」本地过滤词（仅过滤当前打开歌单的歌曲，不影响在线搜索 searchText）
export const collectionPlaylistFilter = ref('')

// 歌单页右上角三个管理按钮对应的弹窗状态（rename 供歌单右键「重命名」使用）
export type PlaylistModalKind = 'sync' | 'new' | 'update' | 'rename'
export const playlistModal = ref<PlaylistModalKind | null>(null)
export const renameTargetList = ref<LX.List.UserListInfo | null>(null)

// 自定义歌单封面持久化（与列表数据分离存储，避免同步时被列表元数据字段过滤）
const COVER_STORAGE_KEY = 'lx-zune-custom-list-covers'

const loadCustomCovers = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(COVER_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (_) {
    return {}
  }
}

export const customListCovers = ref<Record<string, string>>(loadCustomCovers())

export const setCustomListCover = (listId: string, dataUrl: string) => {
  const next = { ...customListCovers.value }
  if (dataUrl) next[listId] = dataUrl
  else delete next[listId]
  customListCovers.value = next
  try { localStorage.setItem(COVER_STORAGE_KEY, JSON.stringify(next)) } catch (err) { console.warn('[zune] save custom cover failed', err) }
}

// 缺省歌单封面（试听列表 / 我的收藏 / 点歌歌单以及暂无封面的自建歌单使用）
const defaultCoverSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fdeef6"/>
      <stop offset="100%" stop-color="#f3d8ea"/>
    </linearGradient>
    <linearGradient id="disc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff2f92"/>
      <stop offset="55%" stop-color="#e5007d"/>
      <stop offset="100%" stop-color="#ff7a3d"/>
    </linearGradient>
  </defs>
  <rect width="240" height="240" rx="4" fill="url(#bg)"/>
  <circle cx="120" cy="120" r="82" fill="url(#disc)" opacity="0.94"/>
  <circle cx="120" cy="120" r="68" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
  <circle cx="120" cy="120" r="56" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.2"/>
  <circle cx="120" cy="120" r="27" fill="#fff5fb"/>
  <circle cx="120" cy="120" r="7" fill="#e5007d"/>
</svg>`

// 从卖场收藏的歌单自身的封面图缓存（原版 UserListInfo 只存 source/sourceListId，不存封面 URL）
const SOURCE_COVER_STORAGE_KEY = 'lx-zune-source-list-covers'

const loadSourceCovers = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(SOURCE_COVER_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (_) {
    return {}
  }
}

export const sourceListCovers = ref<Record<string, string>>(loadSourceCovers())

export const setSourceListCover = (listId: string, url: string) => {
  if (!url || sourceListCovers.value[listId] === url) return
  const next = { ...sourceListCovers.value, [listId]: url }
  sourceListCovers.value = next
  try { localStorage.setItem(SOURCE_COVER_STORAGE_KEY, JSON.stringify(next)) } catch (_) {}
}

export const DEFAULT_LIST_COVER = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(defaultCoverSvg)}`

export const removeListCoverCache = (listId: string) => {
  if (customListCovers.value[listId]) {
    const next = { ...customListCovers.value }
    delete next[listId]
    customListCovers.value = next
    try { localStorage.setItem(COVER_STORAGE_KEY, JSON.stringify(next)) } catch (_) {}
  }
  if (sourceListCovers.value[listId]) {
    const next = { ...sourceListCovers.value }
    delete next[listId]
    sourceListCovers.value = next
    try { localStorage.setItem(SOURCE_COVER_STORAGE_KEY, JSON.stringify(next)) } catch (_) {}
  }
}
