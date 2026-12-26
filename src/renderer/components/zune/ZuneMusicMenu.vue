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
  <common-download-multiple-modal
    v-model:show="isShowDownloadMultiple"
    :list="selectedList"
    teleport="#root"
    @confirm="removeAllSelect"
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
import { playListById, playNext } from '@renderer/core/player'
import { pinTrackToQuickPlay, pinTracksToQuickPlay } from '@renderer/components/zune/quickPlayPins'
import { addDislikeInfo, hasDislike } from '@renderer/core/dislikeList'
import { playMusicInfo } from '@renderer/store/player/state'
import { dialog } from '@renderer/plugins/Dialog'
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
  // 外部多选已选中的歌曲集合：右键命中的行在该集合内时，移除/稍后播放/添加到等批量操作作用于整组
  selectedItems: { type: Array, default: null },
  // 自定义「移除」处理函数：提供时「移除」菜单始终可用并调用该函数（用于只从播放队列移除而不删歌单）
  removeHandler: { type: Function, default: null },
  // 红框白名单菜单模式：仅红框项可用且支持批量处理，其余选项全部灰掉
  whitelistBatchMenu: { type: Boolean, default: false },
  // 批量播放选中歌曲的处理函数（歌曲数组）
  batchPlayHandler: { type: Function, default: null },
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
  isShowDownloadMultiple,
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

// 截图红框允许可用并支持批量的动作：播放、下载、稍后播放、添加到...、锁定到Quickplay、移动到...、不喜欢、移除
const BATCH_WHITELIST = ['play', 'download', 'playLater', 'addTo', 'pinQuickPlay', 'moveTo', 'dislike', 'remove']

const displayMenus = computed(() => {
  const isMultiSelect = (selectedList.value?.length || 0) > 1
  if (props.whitelistBatchMenu && isMultiSelect) {
    return menus.value.map(item => {
      if (!BATCH_WHITELIST.includes(item.action)) return { ...item, disabled: true }
      // 多选时稍后播放与指定非批量项置灰，其余红框项保持可用
      if (item.action === 'download') return { ...item, disabled: !!item.disabled }
      if (item.action === 'playLater') return { ...item, disabled: true }
      return { ...item, disabled: false }
    })
  }
  return menus.value.map(item => {
    if (item.action === 'remove' && (props.removeHandler || props.whitelistBatchMenu)) return { ...item, disabled: false }
    if (!props.whitelistBatchMenu && !props.removable && ['moveTo', 'sort', 'toggleSource', 'remove'].includes(item.action)) {
      return { ...item, disabled: true }
    }
    return item
  })
})

const uniqueSongs = (songs) => {
  const seen = new Set()
  const out = []
  for (const s of songs || []) {
    if (s?.id == null) continue
    const k = String(s.id)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(s)
  }
  return out
}

const getActionTargets = (index) => {
  // selectedList 已在 openMenu 时按「右键行是否在多选中」同步好，所有批量项共用同一份判定
  if (Array.isArray(selectedList.value) && selectedList.value.length > 1) {
    return uniqueSongs(selectedList.value)
  }
  return uniqueSongs([list.value[index]])
}

const handleDislikeBatch = async(targets) => {
  if (!targets.length) return
  const ok = targets.length === 1
    ? await dialog.confirm({ message: targets[0].singer ? `确定将「${targets[0].name}（${targets[0].singer}）」设为不喜欢吗？` : `确定将「${targets[0].name}」设为不喜欢吗？`, confirmButtonText: '确定' })
    : await dialog.confirm({ message: `确定将选中的 ${targets.length} 首歌曲设为不喜欢吗？`, confirmButtonText: '确定' })
  if (!ok) return
  await addDislikeInfo(targets.map(m => ({ name: m.name, singer: m.singer })))
  removeAllSelect()
  if (playMusicInfo.musicInfo && hasDislike(playMusicInfo.musicInfo)) void playNext(true)
}

const handleMenuClick = (action) => {
  const index = rightClickSelectedIndex.value
  rightClickSelectedIndex.value = -1
  if (index < 0) return
  const key = typeof action === 'object' ? action?.action : action
  if (props.whitelistBatchMenu) {
    if (key === 'remove') {
      if (typeof props.removeHandler === 'function') props.removeHandler(index, getActionTargets(index))
      else void menuClick(action, index)
      return
    }
    if (key === 'play') {
      const targets = getActionTargets(index)
      if (targets.length > 1 && typeof props.batchPlayHandler === 'function') {
        props.batchPlayHandler(targets)
      } else {
        handlePlayMusic(index)
      }
      return
    }
    if (key === 'playLater') {
      // 多选下已置灰；单首恢复原版「稍后播放」逻辑
      if ((selectedList.value?.length || 0) <= 1) handlePlayMusicLater(index, true)
      return
    }
    if (key === 'pinQuickPlay') {
      const targets = getActionTargets(index)
      if (targets.length > 1) pinTracksToQuickPlay(targets)
      else pinTrackToQuickPlay(targets[0] || list.value[index])
      return
    }
    if (key === 'dislike') {
      void handleDislikeBatch(getActionTargets(index))
      return
    }
    // download / playLater / addTo / moveTo 均由原版 hooks 读取 selectedList 批量处理
    menuClick(action, index)
    return
  }
  if (action?.action === 'remove' && typeof props.removeHandler === 'function') {
    const items = selectedList.value.length ? [...selectedList.value] : [list.value[index]].filter(Boolean)
    props.removeHandler(index, items)
    return
  }
  menuClick(action, index)
}

const openMenu = (event, index) => {
  if (!event || index < 0 || index >= list.value.length) return
  event.preventDefault()
  event.stopPropagation()
  rightClickSelectedIndex.value = index
  const ext = props.selectedItems
  const rowSong = list.value[index]
  if (Array.isArray(ext) && ext.length > 1 && rowSong && ext.some(s => s === rowSong || (s?.id && s.id === rowSong.id))) {
    selectedList.value = uniqueSongs(ext)
  } else {
    selectedList.value = []
  }
  showMenu(event, rowSong)
}

defineExpose({ openMenu })
</script>
