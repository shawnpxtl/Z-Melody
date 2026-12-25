/* eslint-disable */
import { reactive, ref } from '@common/utils/vueTools'
import { LIST_IDS } from '@common/constants'
import { playInfo, playMusicInfo } from '@renderer/store/player/state'
import { getListMusics, getListMusicsFromCache } from '@renderer/store/list/action'

export type PlayContextKind = 'songlist' | 'chart' | 'album' | 'search' | 'other'

const STORAGE_KEY = 'lx-zune-play-context'

const readSaved = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') } catch (_) { return null }
}
const saved = readSaved()

// 记录当前播放队列的来源场景：
// songlist = 歌单（自建/内置歌单、在线歌单详情）
// chart    = 排行榜榜单
// album    = 专辑/歌手目录或收藏页专辑分组
// search   = 搜索单曲（加入试听列表播放）
// other    = 其他临时播放（QuickPlay 单首等）
export const playContext = reactive<{ kind: PlayContextKind, name: string, updatedAt: number }>({
  kind: (saved?.kind as PlayContextKind) || 'other',
  name: String(saved?.name || ''),
  updatedAt: Date.now(),
})

export const setPlayContext = (kind: PlayContextKind, name = '') => {
  playContext.kind = kind
  playContext.name = name || ''
  playContext.updatedAt = Date.now()
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ kind, name: playContext.name })) } catch (_) {}
}

export const unwrapPlaySong = (item: any): any => item?.metadata?.musicInfo || item?.musicInfo || item

export const currentQueueListId = () => playInfo.playerListId || playMusicInfo.listId || LIST_IDS.DEFAULT

// 拉取当前播放队列（指定列表）的全部歌曲，保持队列原始顺序，并返回原索引便于直接 playList
export const loadQueueEntries = async(listId?: string | null): Promise<Array<{ song: any, queueIndex: number }>> => {
  const qid = listId || currentQueueListId()
  let raw: any[] = []
  try {
    const fresh = await getListMusics(qid)
    if (Array.isArray(fresh) && fresh.length) raw = fresh
  } catch (_) {}
  if (!raw.length) {
    const cached = getListMusicsFromCache(qid)
    if (Array.isArray(cached)) raw = cached
  }
  return raw.map((item, queueIndex) => ({ song: unwrapPlaySong(item), queueIndex })).filter(e => e.song && e.song.id)
}

// Smart DJ 弹窗开关
export const smartDjOpen = ref(false)
export const openSmartDj = () => { smartDjOpen.value = true }
export const closeSmartDj = () => { smartDjOpen.value = false }
