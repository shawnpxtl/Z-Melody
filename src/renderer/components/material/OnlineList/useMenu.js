import { openSongCatalog } from '@renderer/views/Search/catalogIdentity'
import { useRouter } from '@common/utils/vueRouter'
import { inject } from 'vue'
import { computed, ref, reactive, nextTick } from '@common/utils/vueTools'
import musicSdk from '@renderer/utils/musicSdk'
import { useI18n } from '@renderer/plugins/i18n'
import { hasDislike, addDislikeInfo } from '@renderer/core/dislikeList'
import { pinTrackToQuickPlay, pinTracksToQuickPlay, PIN_MENU_LABEL } from '@renderer/components/zune/quickPlayPins'
import { dialog } from '@renderer/plugins/Dialog'
import { playList } from '@renderer/core/player'
import { playInfo, playMusicInfo } from '@renderer/store/player/state'
import { getListMusicsFromCache } from '@renderer/store/list/action'
import { LIST_IDS } from '@common/constants'
import { addSongsToQueueView, applyQueueOverlay } from '@renderer/components/zune/queueExclusions'
import { setPlayContext } from '@renderer/components/zune/playContext'

export default ({
  props,
  assertApiSupport,
  emit,

  handleShowDownloadModal,
  handlePlayMusic,
  handlePlayMusicLater,
  handleSearch,
  handleShowMusicAddModal,
  handleOpenMusicDetail,
  handleDislikeMusic,
  selectedList,
  removeAllSelect,
}) => {
  const itemMenuControl = reactive({
    play: true,
    addTo: true,
    playLater: true,
    download: true,
    search: true,
    sourceDetail: true,
    dislike: true,
  })
  const t = useI18n()
  const router = useRouter()
  const nestedCatalog = inject('openNestedCatalog', null)
  let currentSong = null
  const catalog = type => openSongCatalog(router, currentSong, type, nestedCatalog)
  const menuLocation = reactive({ x: 0, y: 0 })
  const isShowItemMenu = ref(false)

  const menus = computed(() => {
    const list = [
      {
        name: t('list__play'),
        action: 'play',
        disabled: !itemMenuControl.play,
      },
      {
        name: t('list__download'),
        action: 'download',
        disabled: !itemMenuControl.download,
      },
      {
        name: t('list__play_later'),
        action: 'playLater',
        disabled: !itemMenuControl.playLater || (selectedList?.value?.length || 0) > 1,
      },
      { name: t('catalog__artist'), action: 'catalogArtist' },
      { name: t('catalog__album'), action: 'catalogAlbum' },
      {
        name: t('list__search'),
        action: 'search',
        disabled: !itemMenuControl.search,
      },
      {
        name: t('list__add_to'),
        action: 'addTo',
        disabled: !itemMenuControl.addTo,
      },
      {
        name: PIN_MENU_LABEL,
        action: 'pinQuickPlay',
      },
      {
        name: t('list__source_detail'),
        action: 'sourceDetail',
        disabled: !itemMenuControl.sourceDetail,
      },
      {
        name: t('list__dislike'),
        action: 'dislike',
        disabled: !itemMenuControl.dislike,
      },
    ]
    // 仅多选（2 首及以上）时才灰掉非批量/指定选项；单首恢复全部右键功能
    const isMulti = (selectedList?.value?.length || 0) > 1
    if (!isMulti) return list
    const ALLOWED = ['play', 'download', 'playLater', 'addTo', 'pinQuickPlay', 'moveTo', 'dislike', 'remove']
    return list.map(item => {
      if (!ALLOWED.includes(item.action)) return { ...item, disabled: true }
      if (item.action === 'playLater') return { ...item, disabled: true }
      return { ...item, disabled: item.action === 'download' ? !itemMenuControl.download : false }
    })
  })

  const showMenu = (event, musicInfo) => {
    currentSong = musicInfo
    itemMenuControl.sourceDetail = !!musicSdk[musicInfo.source]?.getMusicDetailPageUrl
    // this.listMenu.itemMenuControl.play =
    //   this.listMenu.itemMenuControl.playLater =
    itemMenuControl.download = assertApiSupport(musicInfo.source)

    itemMenuControl.dislike = !hasDislike(musicInfo)

    if (props.checkApiSource) {
      itemMenuControl.playLater =
      itemMenuControl.play =
        itemMenuControl.download
    }

    menuLocation.x = event.pageX
    menuLocation.y = event.pageY

    if (isShowItemMenu.value) return
    emit('show-menu')
    nextTick(() => {
      isShowItemMenu.value = true
    })
  }

  const hideMenu = () => {
    isShowItemMenu.value = false
  }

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

  const getTargets = (index) => {
    const sel = selectedList?.value || []
    const clicked = props.list[index]
    if (sel.length > 1 && clicked && sel.some(s => s === clicked || String(s.id) === String(clicked.id))) {
      return uniqueSongs(sel)
    }
    return uniqueSongs(clicked ? [clicked] : [])
  }

  const currentQueueListId = () => playInfo.playerListId || playMusicInfo.listId || LIST_IDS.DEFAULT

  const handleBatchPlayNow = (targets) => {
    const qListId = currentQueueListId()
    addSongsToQueueView(qListId, targets)
    const eff = applyQueueOverlay(qListId, getListMusicsFromCache(qListId) || [])
    const startIndex = Math.max(0, eff.findIndex(s => String(s.id) === String(targets[0].id)))
    setPlayContext('songlist', '当前播放列表')
    playList(qListId, startIndex, false)
  }

  const handleDislikeTargets = async(targets) => {
    if (!targets.length) return
    const ok = targets.length > 1
      ? await dialog.confirm({ message: `确定将选中的 ${targets.length} 首歌曲设为不喜欢吗？`, confirmButtonText: '确定' })
      : await dialog.confirm({ message: targets[0].singer ? `确定将「${targets[0].name}（${targets[0].singer}）」设为不喜欢吗？` : `确定将「${targets[0].name}」设为不喜欢吗？`, confirmButtonText: '确定' })
    if (!ok) return
    await addDislikeInfo(targets.map(m => ({ name: m.name, singer: m.singer })))
    removeAllSelect?.()
  }

  const menuClick = (action, index) => {
    // console.log(action)
    hideMenu()
    if (!action) return

    const targets = getTargets(index)
    switch (action.action) {
      case 'download':
        handleShowDownloadModal(index, targets.length <= 1)
        break
      case 'play':
        if (targets.length > 1) handleBatchPlayNow(targets)
        else handlePlayMusic(index)
        break
      case 'playLater':
        if ((selectedList?.value?.length || 0) <= 1) handlePlayMusicLater(index, true)
        break
      case 'catalogArtist':
        if ((selectedList?.value?.length || 0) <= 1) return catalog('artist')
        break
      case 'catalogAlbum':
        if ((selectedList?.value?.length || 0) <= 1) return catalog('album')
        break
      case 'search':
        if ((selectedList?.value?.length || 0) <= 1) handleSearch(index)
        break
      case 'sourceDetail':
        if ((selectedList?.value?.length || 0) <= 1) handleOpenMusicDetail(index)
        break
      case 'addTo':
        handleShowMusicAddModal(index, targets.length <= 1)
        break
      case 'pinQuickPlay':
        if (targets.length > 1) pinTracksToQuickPlay(targets)
        else pinTrackToQuickPlay(targets[0] || props.list?.[index] || currentSong)
        break
      case 'dislike':
        handleDislikeTargets(targets)
        break
      default:
        break
    }
  }

  return {
    menus,
    menuLocation,
    isShowItemMenu,
    showMenu,
    menuClick,
  }
}
