import { computed, ref, watch } from '@common/utils/vueTools'
import { LIST_IDS } from '@common/constants'
import {
  getListMusics,
  getListMusicsFromCache,
  addListMusics,
  removeListMusics,
} from '@renderer/store/list/action'
import { listChangeVersions, listUpdateTimes } from '@renderer/store/list/state'
import { musicInfo, playMusicInfo } from '@renderer/store/player/state'
import { showZuneToast } from '@renderer/utils/zuneToast'

// 底栏心形与播放详情页心形共享同一份「我的收藏」状态，确保两处的收藏/未收藏（灰色）显示实时一致
export const lovedIds = ref<Set<string>>(new Set())

const unwrapSong = (item: any): LX.Music.MusicInfo | null => {
  if (!item) return null
  const song = ('progress' in item && item.metadata?.musicInfo) ? item.metadata.musicInfo : (item.metadata?.musicInfo && !item.source ? item.metadata.musicInfo : item)
  return song?.id != null ? song : item?.id != null ? item : null
}

const syncLovedFromCache = () => {
  const list = getListMusicsFromCache(LIST_IDS.LOVE) || []
  const next = new Set<string>()
  for (const item of list) {
    const song = unwrapSong(item)
    if (song?.id != null) next.add(String(song.id))
  }
  lovedIds.value = next
}

let loadPromise: Promise<void> | null = null
export const ensureLoveLoaded = async(): Promise<void> => {
  if (!loadPromise) {
    loadPromise = getListMusics(LIST_IDS.LOVE)
      .then(() => { syncLovedFromCache() })
      .catch(() => { loadPromise = null })
  }
  return loadPromise ?? Promise.resolve()
}

watch(() => listChangeVersions[LIST_IDS.LOVE] || 0, () => { syncLovedFromCache() })
watch(() => listUpdateTimes[LIST_IDS.LOVE] ?? '', () => { syncLovedFromCache() })
void ensureLoveLoaded()

export const isCurrentLoved = computed(() => {
  const id = musicInfo.id ?? playMusicInfo.musicInfo?.id
  if (id == null || id === '') return false
  return lovedIds.value.has(String(id))
})

const busy = ref(false)
export const toggleCurrentLove = async() => {
  if (busy.value) return
  const raw = playMusicInfo.musicInfo
  const song = unwrapSong(raw)
  const id = song?.id ?? musicInfo.id
  if (id == null || id === '') return
  const key = String(id)
  await ensureLoveLoaded()
  busy.value = true
  try {
    if (lovedIds.value.has(key)) {
      const next = new Set(lovedIds.value)
      next.delete(key)
      lovedIds.value = next
      await removeListMusics({ listId: LIST_IDS.LOVE, ids: [song?.id ?? id] })
      syncLovedFromCache()
      showZuneToast(`已取消收藏：${song?.name ?? '歌曲'}`)
    } else {
      const next = new Set(lovedIds.value)
      next.add(key)
      lovedIds.value = next
      if (song) {
        await addListMusics(LIST_IDS.LOVE, [song])
      }
      syncLovedFromCache()
    }
  } catch (err) {
    console.warn('[zune-love] toggle love failed', err)
    syncLovedFromCache()
  } finally {
    busy.value = false
  }
}
