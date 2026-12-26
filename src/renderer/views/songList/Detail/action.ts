import { tempListMeta, userLists } from '@renderer/store/list/state'
import { dialog } from '@renderer/plugins/Dialog'
import syncSourceList from '@renderer/store/list/syncSourceList'
import { getListDetail, getListDetailAll } from '@renderer/store/songList/action'
import { createUserList, setTempList } from '@renderer/store/list/action'
import { playList } from '@renderer/core/player/action'
import { LIST_IDS } from '@common/constants'
import { toMD5 } from '@renderer/utils'
import { setPlayContext } from '@renderer/components/zune/playContext'
import { showZuneToast } from '@renderer/utils/zuneToast'

const getListId = (id: string, source: LX.OnlineSource) => `${source}__${id}`

export const addSongListDetail = async(id: string, source: LX.OnlineSource, name?: string): Promise<boolean> => {
  // console.log(this.listDetail.info)
  // if (!this.listDetail.info.name) return
  const listId = getListId(id, source)
  const newId = `${source}_${toMD5(listId)}`
  // sourceListId 实际存的是原始 id，同时兼容 `${source}__${id}` 旧格式；
  // 🌟 同时按生成的列表 id 匹配，防止重复收藏时插入重复 id 报 UNIQUE constraint 错误
  const targetList = userLists.find(l => l.id == newId || (l.source == source && (l.sourceListId == id || l.sourceListId == listId)))
  if (targetList) {
    const confirm = await dialog.confirm({
      message: window.i18n.t('duplicate_list_tip', { name: targetList.name }),
      cancelButtonText: window.i18n.t('lists__import_part_button_cancel'),
      confirmButtonText: window.i18n.t('confirm_button_text'),
    })
    if (confirm) {
      void syncSourceList(targetList).then(() => {
        showZuneToast(`已更新收藏歌单：${targetList.name}`)
      }).catch(() => {})
    }
    return false
  }

  const list = await getListDetailAll(id, source)
  await createUserList({
    name,
    id: newId,
    list,
    source,
    sourceListId: id,
  })
  let title = name ?? ''
  if (!title) {
    try {
      const detail = await getListDetail(id, source, 1)
      title = (detail?.info?.name as string | undefined) ?? ''
    } catch (_) {}
  }
  showZuneToast(`已收藏歌单到我的列表：${title || '收藏歌单'}`)
  return true
}

export const playSongListDetail = async(id: string, source: LX.OnlineSource, list?: LX.Music.MusicInfoOnline[], index: number = 0) => {
  let isPlayingList = false
  // console.log(list)
  const listId = getListId(id, source)
  if (!list?.length) list = (await getListDetail(id, source, 1)).list
  if (list?.length) {
    setPlayContext('songlist', listId)
    await setTempList(listId, [...list])
    playList(LIST_IDS.TEMP, index)
    isPlayingList = true
  }
  const fullList = await getListDetailAll(id, source)
  if (!fullList.length) return
  if (isPlayingList) {
    if (tempListMeta.id == listId) {
      await setTempList(listId, [...fullList])
    }
  } else {
    setPlayContext('songlist', listId)
    await setTempList(listId, [...fullList])
    playList(LIST_IDS.TEMP, index)
  }
}
