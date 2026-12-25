<!-- 复用原版 LX「我的列表」（MyList）的歌单右键菜单与配套弹窗 -->
<template>
  <base-menu
    v-model="isShowMenu"
    :menus="menus"
    :xy="menuLocation"
    item-name="name"
    @menu-click="handleMenuClick"
  />
  <duplicate-music-modal
    v-model:visible="isShowDuplicateMusicModal"
    :list-info="duplicateListInfo"
    teleport="#root"
  />
  <list-sort-modal
    v-model:visible="isShowListSortModal"
    :list-info="sortListInfo"
    teleport="#root"
  />
  <list-position-modal
    :list-id="moveListId"
    teleport="#root"
    @close="moveListId = ''"
  />
</template>

<script setup>
import { ref } from '@common/utils/vueTools'
import { openUrl } from '@common/utils/electron'
import { LIST_IDS } from '@common/constants'
import musicSdk from '@renderer/utils/musicSdk'
import { userLists, defaultList, loveList, bliveList } from '@renderer/store/list/state'
import { removeUserList } from '@renderer/store/list/action'
import { dialog } from '@renderer/plugins/Dialog'
import { useI18n } from '@renderer/plugins/i18n'
import DuplicateMusicModal from '@renderer/views/List/MyList/components/DuplicateMusicModal.vue'
import ListSortModal from '@renderer/views/List/MyList/components/ListSortModal.vue'
import ListPositionModal from '@renderer/views/List/MyList/components/ListPositionModal.vue'
import useShare from '@renderer/views/List/MyList/useShare'
import useMenu from '@renderer/views/List/MyList/useMenu'
import useListUpdate from '@renderer/views/List/MyList/useListUpdate'
import useSort from '@renderer/views/List/MyList/useSort'
import useDuplicate from '@renderer/views/List/MyList/useDuplicate'
import {
  playlistModal,
  renameTargetList,
  selectedPlaylistId,
  removeListCoverCache,
} from './collectionTabs'

const t = useI18n()
const rightClickIndex = ref(-10)
const moveListId = ref('')

const { handleImportList, handleExportList } = useShare()
const { handleUpdateSourceList } = useListUpdate()
const { isShowListSortModal, sortListInfo, handleSortList } = useSort()
const { isShowDuplicateMusicModal, duplicateListInfo, handleDuplicateList } = useDuplicate()

const handleOpenSourceDetailPage = async(listInfo) => {
  const { source, sourceListId } = listInfo
  if (!sourceListId) return
  let url
  if (/board__/.test(sourceListId)) {
    const id = sourceListId.replace(/board__/, '')
    url = musicSdk[source]?.leaderboard?.getDetailPageUrl(id)
  } else if (musicSdk[source]?.songList?.getDetailPageUrl) {
    url = await musicSdk[source].songList.getDetailPageUrl(sourceListId)
  }
  if (url) void openUrl(url)
}

const handleRemove = (listInfo) => {
  if (!listInfo?.id) return
  void dialog.confirm({
    message: t('lists__remove_tip', { name: listInfo.name }),
    confirmButtonText: t('lists__remove_tip_button'),
  }).then(isRemove => {
    if (!isRemove) return
    void removeUserList([listInfo.id])
    removeListCoverCache(listInfo.id)
    if (selectedPlaylistId.value === listInfo.id) selectedPlaylistId.value = LIST_IDS.DEFAULT
  })
}

const handleRename = (index) => {
  const target = userLists[index]
  if (!target) return
  renameTargetList.value = target
  playlistModal.value = 'rename'
}

const {
  menus,
  menuLocation,
  isShowMenu,
  showMenu,
  menuClick,
} = useMenu({
  emit: () => {},
  handleImportList,
  handleExportList,
  handleUpdateSourceList,
  handleOpenSourceDetailPage,
  handleSortList,
  handleMoveList(id) { moveListId.value = id },
  handleDuplicateList,
  handleRename,
  handleRemove,
})

const resolveMenuIndex = (listId) => {
  if (listId === loveList.id) return -1
  if (listId === defaultList.id) return -2
  if (listId === bliveList.id) return -3
  return userLists.findIndex(item => item.id === listId)
}

const handleMenuClick = (action) => {
  const index = rightClickIndex.value
  if (index < -3) return
  menuClick(action, index)
}

const openMenu = (event, listId) => {
  if (!event) return
  const index = resolveMenuIndex(listId)
  if (index < -3) return
  event.preventDefault()
  event.stopPropagation()
  rightClickIndex.value = index
  showMenu(event, index)
}

defineExpose({ openMenu })
</script>
