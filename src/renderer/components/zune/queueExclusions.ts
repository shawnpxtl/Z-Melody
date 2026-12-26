import { ref, toRaw } from '@common/utils/vueTools'

/**
 * 会话级「当前播放队列覆盖层」（与原歌单持久数据完全解耦）：
 * - queueExcludedMap[listId]：从当前播放队列中剔除（未从保存歌单中删除）的歌曲 ID 集合；
 * - queueAddedMap[listId]：通过批量「播放」显式追加到当前播放队列末尾的歌曲。
 * 有效队列 = 原队列去掉被剔除项 + 去重后的追加曲目。
 * 底栏弹窗、收藏页与播放器 getList 共同读取该有效队列，保证三方完全一致。
 */
export const queueExcludedMap = ref<Record<string, Set<string>>>({})
export const queueAddedMap = ref<Record<string, any[]>>({})

export const queueSyncTick = ref(0)
export const notifyQueueSync = () => {
  queueSyncTick.value++
}

const songIdOf = (item: any): string => {
  const raw = item?.metadata?.musicInfo ?? item
  return raw?.id != null ? String(raw.id) : ''
}

export const isQueueSongExcluded = (listId: string | null | undefined, songId: unknown): boolean => {
  if (!listId || songId == null) return false
  const set = queueExcludedMap.value[listId]
  return !!set && set.has(String(songId))
}

// 计算列表的有效播放队列（纯函数，不修改传入原数组）
export const applyQueueOverlay = (listId: string | null | undefined, songs: any[]): any[] => {
  const list = songs || []
  if (!listId) return list
  const excluded = queueExcludedMap.value[listId]
  const added = queueAddedMap.value[listId]
  if (!excluded?.size && !added?.length) return list
  const kept = excluded?.size ? list.filter(s => !excluded.has(songIdOf(s))) : list.slice()
  const existingIds = new Set(kept.map(s => songIdOf(s)).filter(Boolean))
  if (added?.length) {
    for (const item of added) {
      const id = songIdOf(item)
      if (id && !existingIds.has(id)) {
        existingIds.add(id)
        kept.push(item)
      }
    }
  }
  return kept
}

// 只把传入的歌曲加入当前播放队列：取消这些曲目自身的剔除，把队列里还没有的追加到末尾；其它歌曲的剔除状态不受影响
export const addSongsToQueueView = (listId: string, songs: any[]) => {
  if (!listId || !songs?.length) return
  const nextExcluded = new Set<string>(queueExcludedMap.value[listId] ? Array.from(queueExcludedMap.value[listId]) : [])
  const nextAdded = (queueAddedMap.value[listId] || []).slice()
  const addedIds = new Set(nextAdded.map(songIdOf))
  for (const rawSong of songs) {
    if (!rawSong) continue
    const plainSong = toRaw(rawSong)
    const id = songIdOf(plainSong)
    if (!id) continue
    nextExcluded.delete(id)
    if (!addedIds.has(id)) {
      nextAdded.push(plainSong)
      addedIds.add(id)
    }
  }
  queueExcludedMap.value = { ...queueExcludedMap.value, [listId]: nextExcluded }
  queueAddedMap.value = { ...queueAddedMap.value, [listId]: nextAdded }
  queueSyncTick.value++
}

export const excludeQueueSongs = (listId: string, ids: Array<string | number>) => {
  if (!listId || !ids.length) return
  const idSet = new Set(ids.map(id => String(id)))
  const nextSet = new Set<string>(queueExcludedMap.value[listId] ? Array.from(queueExcludedMap.value[listId]) : [])
  for (const id of idSet) nextSet.add(id)
  queueExcludedMap.value = { ...queueExcludedMap.value, [listId]: nextSet }
  // 若追加区里包含刚移除的曲目，也一并从追加区清掉
  const prevAdded = queueAddedMap.value[listId]
  if (prevAdded?.length) {
    const filtered = prevAdded.filter(item => !idSet.has(songIdOf(item)))
    queueAddedMap.value = { ...queueAddedMap.value, [listId]: filtered }
  }
  queueSyncTick.value++
}

export const clearQueueExclusions = (listId?: string) => {
  if (!listId) {
    const hadE = Object.keys(queueExcludedMap.value).length > 0
    const hadA = Object.keys(queueAddedMap.value).length > 0
    if (!hadE && !hadA) return
    queueExcludedMap.value = {}
    queueAddedMap.value = {}
    queueSyncTick.value++
    return
  }
  const hasE = listId in queueExcludedMap.value
  const hasA = listId in queueAddedMap.value
  if (!hasE && !hasA) return
  queueExcludedMap.value = Object.fromEntries(Object.entries(queueExcludedMap.value).filter(([key]) => key !== listId))
  queueAddedMap.value = Object.fromEntries(Object.entries(queueAddedMap.value).filter(([key]) => key !== listId))
  queueSyncTick.value++
}
