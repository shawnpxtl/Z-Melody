import { ref } from '@common/utils/vueTools'
import { LIST_IDS } from '@common/constants'
import { getListMusics, getListMusicsFromCache, setTempList } from '@renderer/store/list/action'
import { playList } from '@renderer/core/player/action'
import { setPlayContext, type PlayContextKind } from './playContext'
import { playSongListDetail } from '@renderer/views/songList/Detail/action'
import { getPicPath } from '@renderer/core/music'
import { DEFAULT_LIST_COVER, customListCovers, sourceListCovers } from './collectionTabs'

export type QuickPlayPinKind = 'track' | 'album' | 'playlist'

export interface QuickPlayPin {
  key: string
  kind: QuickPlayPinKind
  title: string
  subtitle: string
  pic: string
  source?: string
  id?: string
  listId?: string
  track?: LX.Music.MusicInfo
  tracks?: LX.Music.MusicInfo[]
  albumItem?: Record<string, unknown>
  createdAt: number
}

const STORAGE_KEY = 'lx-zune-quickplay-pins'
import { showZuneToast } from '@renderer/utils/zuneToast'

export const PIN_MENU_LABEL = '锁定到Quickplay'

const notify = (text: string) => { showZuneToast(text) }



const plain = <T>(value: T): T => {
  try { return JSON.parse(JSON.stringify(value)) } catch (_) { return value }
}

const loadPins = (): QuickPlayPin[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const arr = raw ? JSON.parse(raw) : []
    if (!Array.isArray(arr)) return []
    return arr.filter(item => item && typeof item.key === 'string' && item.title)
  } catch (_) {
    return []
  }
}

export const quickPlayPins = ref<QuickPlayPin[]>(loadPins())

const savePins = () => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(plain(quickPlayPins.value))) } catch (_) {}
}

export const isPinnedKey = (key: string): boolean => quickPlayPins.value.some(p => p.key === key)

const addPin = (pin: QuickPlayPin): boolean => {
  const existingIdx = quickPlayPins.value.findIndex(p => p.key === pin.key)
  if (existingIdx >= 0) {
    // 已存在则移到最前并刷新信息（如封面）
    const next = quickPlayPins.value.slice()
    const [old] = next.splice(existingIdx, 1)
    next.unshift({ ...old, ...pin, createdAt: old.createdAt })
    quickPlayPins.value = next
    savePins()
    notify(`已在「已锁定内容」中：${pin.title}`)
    return false
  }
  quickPlayPins.value = [pin, ...quickPlayPins.value].slice(0, 60)
  savePins()
  notify(`已锁定到 QuickPlay：${pin.title}`)
  return true
}

export const unpinFromQuickPlay = (key: string) => {
  const target = quickPlayPins.value.find(p => p.key === key)
  quickPlayPins.value = quickPlayPins.value.filter(p => p.key !== key)
  savePins()
  notify(target ? `已从 QuickPlay 取消锁定：${target.title}` : '已取消锁定')
}

const updatePinPic = (key: string, pic: string) => {
  if (!pic) return
  const idx = quickPlayPins.value.findIndex(p => p.key === key)
  if (idx < 0 || quickPlayPins.value[idx].pic === pic) return
  const next = quickPlayPins.value.slice()
  next[idx] = { ...next[idx], pic }
  quickPlayPins.value = next
  savePins()
}

const fetchPicSafe = async(song: LX.Music.MusicInfo, listId?: string): Promise<string> => {
  try { return (await getPicPath({ musicInfo: song, listId: listId || undefined })) || '' } catch (_) { return '' }
}

export const pinTrackToQuickPlay = (music: LX.Music.MusicInfo | null | undefined): boolean => {
  if (!music?.id) return false
  const song = plain(music)
  const key = `track:${song.source || ''}:${song.id}`
  const pic = song.meta?.picUrl || (song as unknown as { pic?: string }).pic || ''
  const added = addPin({
    key,
    kind: 'track',
    title: song.name || '未命名歌曲',
    subtitle: song.singer || '歌曲',
    pic,
    source: song.source,
    id: String(song.id),
    track: song,
    createdAt: Date.now(),
  })
  if (!pic) void fetchPicSafe(song).then(url => updatePinPic(key, url))
  return added
}

// 批量锁定多首歌曲到 Quickplay：合并去重一次写入，只弹一次提示框
export const pinTracksToQuickPlay = (songs: Array<LX.Music.MusicInfo | null | undefined>): void => {
  const seen = new Set<string>()
  const items: QuickPlayPin[] = []
  for (const m of songs) {
    if (!m?.id) continue
    const song = plain(m)
    const key = `track:${song.source || ''}:${song.id}`
    if (seen.has(key)) continue
    seen.add(key)
    items.push({
      key,
      kind: 'track',
      title: song.name || '未命名歌曲',
      subtitle: song.singer || '歌曲',
      pic: song.meta?.picUrl || (song as unknown as { pic?: string }).pic || '',
      source: song.source,
      id: String(song.id),
      track: song,
      createdAt: Date.now(),
    })
  }
  if (!items.length) return
  if (items.length === 1) {
    pinTrackToQuickPlay(items[0].track)
    return
  }
  const itemKeys = new Set(items.map(i => i.key))
  const rest = quickPlayPins.value.filter(p => !itemKeys.has(p.key))
  quickPlayPins.value = [...items.reverse(), ...rest].slice(0, 60)
  savePins()
  for (const p of items) {
    if (!p.pic && p.track) void fetchPicSafe(p.track).then(url => updatePinPic(p.key, url))
  }
  notify(`已锁定 ${items.length} 首歌曲到Quickplay`)
}

const listDisplayName = (raw?: string) => {
  if (!raw) return '歌单'
  return raw.startsWith('list__') ? String((window.i18n as unknown as { t: (k: string) => string }).t(raw)) : raw
}

export const pinLocalListToQuickPlay = (listInfo: { id?: string, name?: string, source?: string, sourceListId?: string | number, sourcePic?: string } | null | undefined): boolean => {
  if (!listInfo?.id) return false
  const id = listInfo.id
  const cached = (getListMusicsFromCache(id) || []) as LX.Music.MusicInfo[]
  const songPic = cached.find(s => s?.meta?.picUrl)?.meta?.picUrl || ''
  const pic = listInfo.sourcePic || customListCovers.value[id] || sourceListCovers.value[id] || songPic || DEFAULT_LIST_COVER
  return addPin({
    key: `playlist:local:${id}`,
    kind: 'playlist',
    title: listDisplayName(listInfo.name),
    subtitle: '歌单',
    pic,
    listId: id,
    id: listInfo.sourceListId != null ? String(listInfo.sourceListId) : undefined,
    source: listInfo.source,
    createdAt: Date.now(),
  })
}

export const pinOnlineListToQuickPlay = (item: { id?: string | number, source?: string, name?: string, img?: string, author?: string } | null | undefined): boolean => {
  if (!item?.id) return false
  const id = String(item.id)
  const source = item.source || 'kw'
  return addPin({
    key: `playlist:online:${source}:${id}`,
    kind: 'playlist',
    title: item.name || '歌单',
    subtitle: item.author || '歌单',
    pic: item.img || '',
    id,
    source,
    createdAt: Date.now(),
  })
}

export const groupAlbumPinKey = (group: { title?: string, artist?: string }) => `album:group:${encodeURIComponent(`${group.title || ''}::${group.artist || ''}`)}`

export const pinGroupAlbumToQuickPlay = (group: { title?: string, artist?: string, pic?: string | null, tracks?: LX.Music.MusicInfo[] } | null | undefined): boolean => {
  if (!group?.tracks?.length) return false
  const tracks = plain(group.tracks.slice(0, 200))
  const pic = group.pic || tracks.find(s => s?.meta?.picUrl)?.meta?.picUrl || ''
  const pinKey = groupAlbumPinKey(group)
  const added = addPin({
    key: pinKey,
    kind: 'album',
    title: group.title || '专辑',
    subtitle: group.artist || '专辑',
    pic,
    tracks,
    createdAt: Date.now(),
  })
  if (!pic && tracks[0]) void fetchPicSafe(tracks[0]).then(url => updatePinPic(pinKey, url))
  return added
}

export const pinCatalogAlbumToQuickPlay = (item: Record<string, unknown> | null | undefined): boolean => {
  if (!item) return false
  const rawId = (item.rawId ?? item.id) as string | number | undefined
  if (!rawId) return false
  const source = String(item.source || 'kw')
  const pic = String(item.img || item.picUrl || '')
  const pinKey = `album:online:${source}:${String(rawId)}`
  const added = addPin({
    key: pinKey,
    kind: 'album',
    title: String(item.name || '专辑'),
    subtitle: String(item.author || item.artist || '专辑'),
    pic,
    id: String(rawId),
    source,
    albumItem: plain(item),
    createdAt: Date.now(),
  })
  return added
}

const playTracksViaTemp = async(tracks: LX.Music.MusicInfo[], label: string, kind: PlayContextKind = 'other'): Promise<boolean> => {
  if (!tracks.length) {
    notify(`${label}暂无歌曲`)
    return false
  }
  setPlayContext(kind, label)
  await setTempList(`pin_${Date.now()}`, tracks as unknown as LX.Music.MusicInfoOnline[])
  playList(LIST_IDS.TEMP, 0)
  return true
}

const playOnlineAlbum = async(pin: QuickPlayPin) => {
  const item = pin.albumItem || { rawId: pin.id, id: pin.id, source: pin.source, name: pin.title }
  // 动态引入避免初始化环依赖
  const { entityPage } = await import('@renderer/views/Search/catalogDetail')
  const first = await entityPage(item, 'album', 1)
  const list = [...((first?.list || []) as LX.Music.MusicInfo[])]
  const total = Number(first?.total) || list.length
  let page = 2
  while (first?.more && list.length < total && page <= 6) {
    const nextPage = await entityPage(item, 'album', page)
    const rows = (nextPage?.list || []) as LX.Music.MusicInfo[]
    if (!rows.length) break
    list.push(...rows)
    if (!nextPage?.more) break
    page++
  }
  await playTracksViaTemp(list.slice(0, 300), pin.title, 'album')
}

export const openQuickPlayPin = async(pin: QuickPlayPin): Promise<boolean> => {
  try {
    if (pin.kind === 'track' && pin.track) {
      return await playTracksViaTemp([pin.track], pin.title, 'other')
    }
    if (pin.kind === 'album') {
      if (pin.tracks?.length) return await playTracksViaTemp(pin.tracks, pin.title, 'album')
      if (pin.albumItem || pin.id) {
        await playOnlineAlbum(pin)
        return true
      }
    }
    if (pin.kind === 'playlist') {
      if (pin.listId) {
        let songs = (getListMusicsFromCache(pin.listId) || []) as LX.Music.MusicInfo[]
        if (!songs.length) songs = (await getListMusics(pin.listId).catch(() => [])) || []
        return await playTracksViaTemp(songs, pin.title, 'songlist')
      }
      if (pin.id && pin.source) {
        await playSongListDetail(pin.id, pin.source as LX.OnlineSource)
        return true
      }
    }
    notify('该内容暂时无法打开')
  } catch (err) {
    console.warn('[zune-pins] open pin failed', err)
    notify('打开失败，请稍后重试')
  }
  return false
}
