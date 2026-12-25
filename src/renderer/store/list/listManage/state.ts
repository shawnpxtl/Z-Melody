import { LIST_IDS } from '@common/constants'
import { markRaw, reactive } from '@common/utils/vueTools'

export const allMusicList: Map<string, LX.Music.MusicInfo[]> = markRaw(new Map())

// 列表内容（增删歌曲等）变更计数：allMusicList 为 markRaw，原地 splice 不触发视图更新，需靠此计数驱动刷新
export const listChangeVersions: Record<string, number> = reactive({})
export const bumpListChangeVersion = (ids: string[]) => {
  for (const id of ids || []) {
    if (!id) continue
    listChangeVersions[id] = (listChangeVersions[id] || 0) + 1
  }
}

export const defaultList = markRaw<LX.List.MyDefaultListInfo>({
  id: LIST_IDS.DEFAULT,
  name: 'list__name_default',
  // name: '试听列表',
})

export const loveList = markRaw<LX.List.MyLoveListInfo>({
  id: LIST_IDS.LOVE,
  name: 'list__name_love',
  // name: '我的收藏',
})
export const tempList = markRaw<LX.List.MyTempListInfo>({
  id: LIST_IDS.TEMP,
  name: '临时列表',
  meta: {},
})

export const bliveList = markRaw<LX.List.MyBliveListInfo>({
  id: LIST_IDS.BLIVE,
  name: 'list__name_blive',
  // name: '点歌歌单',
})

export const userLists: LX.List.UserListInfo[] = reactive([])
