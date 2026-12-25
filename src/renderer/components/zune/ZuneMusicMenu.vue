<!-- 复用原版 LX 歌曲列表（MusicList）的右键菜单与全部配套弹窗，挂载到稳定的 #root，避免污染 #view -->
<template>
  <base-menu
    v-model="isShowItemMenu"
    :menus="displayMenus"
    :xy="menuLocation"
    item-name="name"
    @menu-click="handleMenuClick"
  />
  <common-list-add-modal
    v-model:show="isShowListAdd"
    :is-move="isMove"
    :from-list-id="listId"
    :music-info="selectedAddMusicInfo"
    :exclude-list-id="excludeListIds"
    teleport="#root"
  />
  <common-list-add-multiple-modal
    v-model:show="isShowListAddMultiple"
    :from-list-id="listId"
    :is-move="isMoveMultiple"
    :music-list="selectedList"
    :exclude-list-id="excludeListIds"
    teleport="#root"
  />
  <common-download-modal
    v-model:show="isShowDownload"
    :music-info="selectedDownloadMusicInfo"
    teleport="#root"
    :list-id="listId"
  />
  <music-sort-modal
    v-model:show="isShowMusicSortModal"
    :music-info="selectedSortMusicInfo"
    :selected-num="selectedNum"
    teleport="#root"
    @confirm="sortMusic"
  />
  <music-toggle-modal
    v-model:show="isShowMusicToggleModal"
    :music-info="selectedToggleMusicInfo"
    teleport="#root"
    @toggle="toggleSource"
  />
</template>

<script setup>
import { computed, ref } from '@common/utils/vueTools'
import { assertApiSupport } from '@renderer/store/utils'
import { playListById } from '@renderer/core/player'
import MusicSortModal from '@renderer/views/List/MusicList/components/MusicSortModal.vue'
import MusicToggleModal from '@renderer/views/List/MusicList/components/MusicToggleModal.vue'
import useMenu from '@renderer/views/List/MusicList/useMenu'
import usePlay from '@renderer/views/List/MusicList/usePlay'
import useMusicDownload from '@renderer/views/List/MusicList/useMusicDownload'
import useMusicAdd from '@renderer/views/List/MusicList/useMusicAdd'
import useSort from '@renderer/views/List/MusicList/useSort'
import useMusicActions from '@renderer/views/List/MusicList/useMusicActions'
import useMusicToggle from '@renderer/views/List/MusicList/useMusicToggle'

const props = defineProps({
  list: { type: Array, required: true },
  listId: { type: String, required: true },
  // 非单一列表的聚合视图（如收藏页右侧混合来源 A-Z）禁用移动/排序/换源/移除
  removable: { type: Boolean, default: false },
  playHandler: { type: Function, default: null },
})

const list = computed(() => props.list || [])
const selectedList = ref([])
const rightClickSelectedIndex = ref(-1)
const removeAllSelect = () => { selectedList.value = [] }
const excludeListIds = computed(() => (props.removable ? [props.listId] : []))

const {
  handlePlayMusicLater,
} = usePlay({ props, selectedList, list, removeAllSelect })

const handlePlayMusic = (index) => {
  const target = list.value[index]
  if (!target) return
  if (typeof props.playHandler === 'function') {
    props.playHandler(index)
    return
  }
  if (!assertApiSupport(target.source)) return
  playListById(props.listId, target.id)
}

const {
  isShowListAdd,
  isMove,
  isShowListAddMultiple,
  isMoveMultiple,
  selectedAddMusicInfo,
  handleShowMusicAddModal,
  handleShowMusicMoveModal,
} = useMusicAdd({ selectedList, list })

const {
  isShowDownload,
  selectedDownloadMusicInfo,
  handleShowDownloadModal,
} = useMusicDownload({ selectedList, list })

const {
  isShowMusicSortModal,
  selectedNum,
  selectedSortMusicInfo,
  handleShowSortModal,
  sortMusic,
} = useSort({ props, list, selectedList, removeAllSelect })

const {
  handleShowMusicToggleModal,
  isShowMusicToggleModal,
  selectedToggleMusicInfo,
  toggleSource,
} = useMusicToggle(props, list)

const {
  handleSearch,
  handleOpenMusicDetail,
  handleCopyName,
  handleDislikeMusic,
  handleRemoveMusic,
} = useMusicActions({ props, list, removeAllSelect, selectedList })

const {
  menus,
  menuLocation,
  isShowItemMenu,
  showMenu,
  menuClick,
} = useMenu({
  assertApiSupport,
  emit: () => {},
  handleShowDownloadModal,
  handlePlayMusic,
  handlePlayMusicLater,
  handleSearch,
  handleShowMusicToggleModal,
  handleShowMusicAddModal,
  handleShowMusicMoveModal,
  handleShowSortModal,
  handleOpenMusicDetail,
  handleCopyName,
  handleDislikeMusic,
  handleRemoveMusic,
})

const displayMenus = computed(() => menus.value.map(item => {
  if (!props.removable && ['moveTo', 'sort', 'toggleSource', 'remove'].includes(item.action)) {
    return { ...item, disabled: true }
  }
  return item
}))

const handleMenuClick = (action) => {
  const index = rightClickSelectedIndex.value
  rightClickSelectedIndex.value = -1
  if (index < 0) return
  menuClick(action, index)
}

const openMenu = (event, index) => {
  if (!event || index < 0 || index >= list.value.length) return
  event.preventDefault()
  event.stopPropagation()
  rightClickSelectedIndex.value = index
  showMenu(event, list.value[index])
}

defineExpose({ openMenu })
</script>
