<!-- eslint-disable -->
<template>
  <footer :class="[$style.player, { [$style.dark]: isDark, [$style.detail]: detail }]">
    <zune-spectrum />
    <div ref="leftIconsRef" :class="$style.leftIcons" :style="{ transform: leftIconsShift ? 'translateY(' + leftIconsShift + 'px)' : 'none' }" ignore-tip>
      <!-- 左下角还原为 Zune 原版 3 个按钮：下载、试听列表、我的列表（收藏-播放列表） -->
      <button v-if="appSetting['download.enable']" type="button" ignore-tip :class="$style.deviceBtn" :aria-label="$t('download')" @click="go('/download')">
        <zune-icon name="phone" :size="iconLarge" :stroke-width="1.45" />
      </button>
      <button type="button" ignore-tip :class="$style.deviceBtn" :aria-label="$t('song_list')" @click="go('/songList/list')">
        <zune-icon name="disc" :size="iconLarge" :stroke-width="1.45" />
      </button>
      <button type="button" ignore-tip :class="[$style.deviceBtn, { [$style.deviceActive]: isMyListActive }]" aria-label="我的列表" data-nav="my-list" @click="goMyList">
        <zune-icon name="playlist" :size="iconLarge" :stroke-width="1.45" />
      </button>
    </div>

    <!-- 播放详情页左下角：复刻动态字体歌词界面入口（与专辑图左对齐、与播放控件中心对齐） -->
    <button
      v-if="detail"
      ref="kineticBtnRef"
      type="button"
      ignore-tip
      :class="$style.kineticTrigger"
      :style="{ opacity: kineticBtnReady ? 1 : 0, transform: kineticBtnShift ? 'translateY(' + kineticBtnShift + 'px)' : 'none' }"
      aria-label="打开动态歌词界面"
      data-control="open-kinetic-player"
      @click.stop="openKineticPlayer"
    >
      <zune-icon name="lyrics" :size="kineticIconSize" :stroke-width="1.75" />
    </button>

    <!-- 音效设置入口：详情页左下圆钮（动态歌词入口）右侧，同款圆形轮廓 + Zune 音效面板 -->
    <ZuneSoundEffect v-if="detail" :shift-y="kineticBtnShift" :ready="kineticBtnReady" />

    <div ref="centerBoxRef" :class="$style.center" :aria-label="nowTitle">
      <button v-if="!detail" type="button" ignore-tip :class="$style.art" :aria-label="$t('player__pic_tip')" @click="showDetail">
        <img v-if="musicInfo.pic" :src="musicInfo.pic" alt="" draggable="false" />
        <span v-else :class="$style.artFallback"><zune-icon name="disc" :size="30" :stroke-width="1.4" /></span>
      </button>
      <div :class="$style.now">
        <div :class="$style.titleRow">
          <button type="button" :class="$style.titleBtn" :aria-label="nowTitle" @click="showDetail">
            <transition name="zune-meta" mode="out-in">
              <span :key="metaIndex + nowTitle" :class="$style.titleText">{{ nowTitle }}</span>
            </transition>
          </button>
          <button type="button" ignore-tip :class="[$style.heart, { [$style.heartOn]: liked }]" :aria-label="liked ? '已收藏到我的收藏' : '收藏到我的收藏'" @click.stop="likeCurrent">
            <zune-icon name="heart" :size="heartSize" :stroke-width="1.7" />
          </button>
        </div>
        <div ref="seekRef" :class="$style.seekHit" role="slider" aria-valuemin="0" :aria-valuemax="Math.round(maxPlayTime)" :aria-valuenow="Math.round(nowPlayTime)" tabindex="0" @pointerdown="handleSeekDown" @keydown="handleSeekKey">
          <div :class="$style.seekTrack">
            <div :class="$style.seekPlayed" :style="{ width: playedPercent + '%' }" />
          </div>
        </div>
        <div :class="$style.times">
          <span :class="$style.elapsed">{{ currentLabel }}</span>
          <span :class="$style.remaining">{{ remainingLabel }}</span>
        </div>
      </div>
    </div>

    <div ref="rightBoxRef" :class="$style.right" :style="{ transform: (rightBoxShiftX || rightBoxShift) ? ('translate(' + rightBoxShiftX + 'px, ' + rightBoxShift + 'px)') : 'none' }">
      <div ref="controlsRowRef" :class="$style.controlsRow">
        <button v-if="detail" type="button" ignore-tip :class="[$style.plainBtn, $style.pink]" :aria-label="$t('player__play_toggle_mode_list_loop')" @click="goQueue"><zune-icon name="list-bars" :size="plainSize" /></button>
        <!-- Smart DJ：仅在歌单内且歌曲数超过 8 首时出现，放在模式按钮左侧 -->
        <button v-if="smartDjVisible" type="button" ignore-tip :class="[$style.lxBtn, $style.smartDjBtn]" aria-label="Smart DJ 随机环绕" title="Smart DJ：随机 8 曲环绕当前歌曲" data-control="smart-dj" @click="onSmartDjClick">
          <svg :class="$style.svgIcon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="2.5" y="2.5" width="6" height="6" fill="currentColor" opacity=".5" />
            <rect x="9" y="2.5" width="6" height="6" fill="currentColor" />
            <rect x="15.5" y="2.5" width="6" height="6" fill="currentColor" opacity=".5" />
            <rect x="2.5" y="9" width="6" height="6" fill="currentColor" />
            <rect x="9" y="9" width="6" height="6" fill="currentColor" opacity=".35" />
            <rect x="15.5" y="9" width="6" height="6" fill="currentColor" />
            <rect x="2.5" y="15.5" width="6" height="6" fill="currentColor" opacity=".5" />
            <rect x="9" y="15.5" width="6" height="6" fill="currentColor" />
            <rect x="15.5" y="15.5" width="6" height="6" fill="currentColor" opacity=".5" />
          </svg>
        </button>
        <!-- 播放模式：LX 原版单模式图标 + 5 模式白底弹窗 -->
        <div :class="$style.modeWrap" ignore-tip @mouseenter="openModePopup" @mouseleave="scheduleCloseModePopup" @focusin="openModePopup" @focusout="scheduleCloseModePopup">
          <button type="button" ignore-tip :class="$style.lxBtn" :aria-label="nextTogglePlayName" :aria-expanded="modePopupOpen" aria-haspopup="true" data-control="play-mode" @click="openModePopup">
            <svg :class="$style.svgIcon" :viewBox="currentModeViewBox" aria-hidden="true">
              <use :xlink:href="currentModeIcon" />
            </svg>
          </button>
          <transition name="zune-mode-pop">
            <div v-if="modePopupOpen" :class="$style.modePopup" role="menu" aria-label="播放模式" @mouseenter="cancelCloseModePopup" @mouseleave="scheduleCloseModePopup">
              <button v-for="m in modeOptions" :key="m.id" type="button" ignore-tip :class="$style.modeItem" :aria-label="m.label" @click="selectMode(m.id)">
                <svg :viewBox="m.viewBox" aria-hidden="true">
                  <use :xlink:href="m.icon" />
                </svg>
              </button>
            </div>
          </transition>
        </div>
        <button type="button" :class="[$style.orb, $style.orbSmall]" :aria-label="$t('player__prev')" :title="$t('player__prev')" @click="playPrev()">
          <zune-icon name="prev" :size="smallSolid" />
        </button>
        <button ref="playBtnRef" type="button" :class="[$style.orb, $style.orbLarge]" :aria-label="playingVisual ? $t('player__pause') : $t('player__play')" :title="playingVisual ? $t('player__pause') : $t('player__play')" @click="togglePlay()">
          <zune-icon :name="playingVisual ? 'pause' : 'play'" :size="largeSolid" />
        </button>
        <button type="button" :class="[$style.orb, $style.orbSmall]" :aria-label="$t('player__next')" :title="$t('player__next')" @click="playNext()">
          <zune-icon name="next" :size="smallSolid" />
        </button>
        <div ref="eqWrapRef" :class="$style.eqWrap" ignore-tip>
          <button type="button" ignore-tip :class="[$style.miniEq, { [$style.eqPlaying]: playingVisual }]" aria-label="当前播放列表" title="当前播放列表" :aria-expanded="queuePopupOpen" aria-haspopup="true" data-control="current-queue" @click.stop="toggleQueuePopup">
            <i v-for="n in 5" :key="n" />
          </button>
          <transition name="zune-queue-pop">
            <div v-if="queuePopupOpen" :class="$style.queuePopup" role="dialog" aria-label="当前播放列表" @click.stop>
              <div :class="$style.queueHeader">
                <strong>当前播放列表</strong>
                <div :class="$style.queueHeaderRight">
                  <span :class="$style.queueCount">{{ queueSongs.length }} 首</span>
                  <button
                    type="button"
                    ignore-tip
                    :class="$style.queueClearBtn"
                    :disabled="!queueSongs.length || queueClearing"
                    aria-label="清空播放列表"
                    title="清空播放列表"
                    data-control="clear-queue"
                    @click.stop="queueConfirmClear = true"
                  >清空</button>
                </div>
              </div>
              <div v-if="queueConfirmClear" :class="$style.queueConfirm" role="alertdialog" aria-label="确认清空播放列表">
                <span :class="$style.queueConfirmText">{{ queueClearHint }}</span>
                <div :class="$style.queueConfirmActions">
                  <button type="button" ignore-tip :class="$style.queueConfirmCancel" data-control="cancel-clear-queue" @click.stop="queueConfirmClear = false">取消</button>
                  <button type="button" ignore-tip :class="$style.queueConfirmOk" :disabled="queueClearing" data-control="confirm-clear-queue" @click.stop="confirmClearQueue">确定清空</button>
                </div>
              </div>
              <div ref="queueBodyRef" :class="$style.queueBody" class="scroll">
                <button
                  v-for="(song, idx) in queueSongs"
                  :key="song.id + ':' + idx"
                  type="button"
                  ignore-tip
                  :class="[$style.queueRow, { [$style.queueRowActive]: musicInfo.id && song.id === musicInfo.id }]"
                  :data-queue-playing="musicInfo.id && song.id === musicInfo.id ? '1' : undefined"
                  :aria-label="`播放 ${song.name}`"
                  @click="playQueueRow(idx)"
                >
                  <span :class="$style.queueIndex">{{ musicInfo.id && song.id === musicInfo.id ? '▶' : idx + 1 }}</span>
                  <span :class="$style.queueMeta">
                    <strong>{{ song.name }}</strong>
                    <small>{{ song.singer || '' }}</small>
                  </span>
                </button>
                <div v-if="!queueSongs.length" :class="$style.queueEmpty">当前播放列表为空</div>
              </div>
            </div>
          </transition>
        </div>
        <button type="button" ignore-tip :class="[$style.lxBtn, $style.rightLrcBtn, { [$style.lxOn]: appSetting['desktopLyric.enable'] }]" :aria-label="toggleDesktopLyricBtnTitle" :aria-pressed="appSetting['desktopLyric.enable']" @click="toggleDesktopLyric" @contextmenu.prevent="toggleLockDesktopLyric">
          <svg :class="[$style.svgIcon, $style.lrcIcon]" viewBox="0 0 512 512" aria-hidden="true">
            <use :xlink:href="appSetting['desktopLyric.enable'] ? '#icon-desktop-lyric-on' : '#icon-desktop-lyric-off'" />
          </svg>
        </button>
        <span :class="$style.closeSlot">
          <!-- 原关闭按钮位置替换为倍速播放控件 -->
          <ZunePlaybackRate />
        </span>
      </div>
      <!-- 音量区：默认显示「音量 N」，鼠标飘过变为 喇叭 + 横向音量条 + 数值（不引起上方控制键位移） -->
      <div ref="volAreaRef" :class="$style.volume" :style="{ transform: volumeShift ? 'translateX(' + volumeShift + 'px)' : 'none' }" ignore-tip @wheel.prevent="adjustVolume">
        <div :class="$style.volLabel" aria-hidden="true">音量 <span>{{ volumeLabel }}</span></div>
        <div :class="$style.volHover">
          <button type="button" ignore-tip title="" :class="$style.volMuteBtn" :aria-label="isMute ? '取消静音' : '静音'" @click.stop="toggleMute">
            <svg viewBox="0 0 24 24" aria-hidden="true"><use :xlink:href="volumeIcon" /></svg>
          </button>
          <div ref="volTrackRef" :class="$style.volTrack" role="slider" aria-label="音量滑块" ignore-tip tabindex="0" :aria-valuenow="volumeLabel" aria-valuemin="0" aria-valuemax="100" @pointerdown="handleVolDown" @keydown="handleVolKey">
            <div :class="$style.volTrackBg"><div :class="$style.volFill" :style="{ width: volumeLabel + '%' }" /></div>
          </div>
          <span :class="$style.volNum">{{ volumeLabel }}</span>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from '@common/utils/vueTools'
import { useRoute, useRouter } from '@common/utils/vueRouter'
import ZuneIcon from './ZuneIcon.vue'
import ZuneSpectrum from './ZuneSpectrum.vue'
import ZuneSoundEffect from './ZuneSoundEffect.vue'
import ZunePlaybackRate from './ZunePlaybackRate.vue'
import {
  isPlay,
  isShowPlayerDetail,
  musicInfo,
  playInfo,
  playMusicInfo,
} from '@renderer/store/player/state'
import { playProgress } from '@renderer/store/player/playProgress'
import { setShowPlayerDetail, setPlayMusicInfo, clearTempPlayeList } from '@renderer/store/player/action'
import { appSetting } from '@renderer/store/setting'
import { volume, isMute } from '@renderer/store/player/volume'
import { togglePlay } from '@renderer/core/player'
import { playPrev, playNext, playList, stop } from '@renderer/core/player/action'
import { setCurrentTime } from '@renderer/plugins/player'
import useNextTogglePlay from '@renderer/utils/compositions/useNextTogglePlay'
import useToggleDesktopLyric from '@renderer/utils/compositions/useToggleDesktopLyric'
import { useI18n } from '@renderer/plugins/i18n'
import { clearListMusics } from '@renderer/store/list/action'
import { listChangeVersions } from '@renderer/store/list/state'
import { isCurrentLoved, toggleCurrentLove } from './loveState'
import { applyQueueOverlay, excludeQueueSongs, clearQueueExclusions, queueSyncTick } from './queueExclusions'
import { LIST_IDS } from '@common/constants'
import { collectionTab, selectedPlaylistId } from './collectionTabs'
import { loadQueueEntries, openSmartDj, playContext, smartDjOpen, setPlayContext } from './playContext'
import { openKineticPlayer } from './kineticPlayer'

const props = withDefaults(defineProps<{ detail?: boolean }>(), { detail: false })
const route = useRoute()
const router = useRouter()
const { nextTogglePlayName, toggleNextPlayMode } = useNextTogglePlay()
const { toggleDesktopLyricBtnTitle, toggleDesktopLyric, toggleLockDesktopLyric } = useToggleDesktopLyric()
const t = useI18n()
const demo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('zune-demo')
const playingVisual = computed(() => isPlay.value || demo)

const isDark = computed(() => props.detail || route.path === '/songList/list')
const isDetailOpen = isShowPlayerDetail
const iconLarge = computed(() => 'clamp(28px, 1.95vw, 44px)')
const plainSize = computed(() => 'clamp(17px, 1.15vw, 27px)')
const heartSize = computed(() => 'clamp(16px, 1.05vw, 25px)')
const smallSolid = computed(() => 'clamp(14px, .92vw, 22px)')
const largeSolid = computed(() => 'clamp(19px, 1.22vw, 29px)')

const hasTrack = computed(() => !!musicInfo.id)
const nowTitle = computed(() => {
  if (!hasTrack.value) return '选择一首音乐开始播放'
  return metaCycle.value[metaIndex.value] ?? musicInfo.name
})

// Zune gently cross-fades the footer between title, album and contributing
// artists while the song plays. Keep only meaningful, de-duplicated values.
const metaIndex = ref(0)
let metaTimer: ReturnType<typeof setInterval> | null = null
const metaCycle = computed(() => {
  if (!hasTrack.value) return ['选择一首音乐开始播放']
  const values = [musicInfo.name, musicInfo.album, musicInfo.singer].filter(Boolean).map(v => String(v).trim())
  return [...new Set(values)]
})
const startMetaTimer = () => {
  if (metaTimer) clearInterval(metaTimer)
  metaIndex.value = 0
  if (metaCycle.value.length < 2) return
  metaTimer = setInterval(() => {
    if (playingVisual.value) metaIndex.value = (metaIndex.value + 1) % metaCycle.value.length
  }, 4100)
}
watch(() => musicInfo.id, startMetaTimer)
watch(() => metaCycle.value.length, () => {
  if (metaIndex.value >= metaCycle.value.length) metaIndex.value = 0
})

const nowPlayTime = computed(() => Number(playProgress.nowPlayTime) || 0)
const maxPlayTime = computed(() => Number(playProgress.maxPlayTime) || 0)
const playedPercent = computed(() => {
  if (!maxPlayTime.value) return 0
  return Math.min(100, Math.max(0, (playProgress.nowPlayTime / maxPlayTime.value) * 100))
})
const fmt = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
const currentLabel = computed(() => fmt(nowPlayTime.value))
const remainingLabel = computed(() => maxPlayTime.value ? `-${fmt(Math.max(0, maxPlayTime.value - nowPlayTime.value))}` : '-0:00')

const volumeLabel = computed(() => Math.round(Math.max(0, Math.min(1, Number(volume.value) || 0)) * 100))
const volumePercent = computed(() => Math.trunc((Number(volume.value) || 0) * 100))
const applyVolume = (v: number) => {
  const next = Math.max(0, Math.min(1, v))
  if (next > 0 && isMute.value) window.app_event.setVolumeIsMute(false)
  window.app_event.setVolume(next)
}
const adjustVolume = (e: Event) => {
  const we = e as WheelEvent
  // LX 原版滚轮步进逻辑（VolumeBtn handleWheel）
  const next = Math.round(Number(volume.value || 0) * 100 + (-we.deltaY / 100 * 2)) / 100
  window.app_event.setVolume(Math.max(0, Math.min(1, next)))
}
const toggleMute = () => {
  window.app_event.setVolumeIsMute(!isMute.value)
}

const volumeIcon = computed(() => {
  if (isMute.value) return '#icon-volume-mute-outline'
  if (volume.value <= 0.001) return '#icon-volume-off-outline'
  if (volume.value < 0.3) return '#icon-volume-low-outline'
  if (volume.value < 0.7) return '#icon-volume-medium-outline'
  return '#icon-volume-high-outline'
})
const volTrackRef = ref<HTMLElement | null>(null)
let volScrubbing = false
const setVolAtClientX = (clientX: number) => {
  const el = volTrackRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  applyVolume((clientX - rect.left) / Math.max(1, rect.width))
}
const handleVolDown = (e: PointerEvent) => {
  e.preventDefault()
  e.stopPropagation()
  volScrubbing = true
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  setVolAtClientX(e.clientX)
}
const handleVolMove = (e: PointerEvent) => { if (volScrubbing) setVolAtClientX(e.clientX) }
const handleVolUp = () => { volScrubbing = false }
const handleVolKey = (e: KeyboardEvent) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  applyVolume(Number(volume.value || 0) + (e.key === 'ArrowRight' ? 0.05 : -0.05))
}

// 原版 LX 播放模式：列表循环 / 随机 / 顺序 / 单曲循环 / 单曲播放
type PlayMode = LX.AppSetting['player.togglePlayMethod']
const modePopupOpen = ref(false)
let modeCloseTimer: ReturnType<typeof setTimeout> | null = null
const modeOptions = computed(() => [
  { id: 'listLoop' as PlayMode, icon: '#icon-list-loop', viewBox: '0 0 24 24', label: t('player__play_toggle_mode_list_loop') },
  { id: 'random' as PlayMode, icon: '#icon-list-random', viewBox: '0 0 24 24', label: t('player__play_toggle_mode_random') },
  { id: 'list' as PlayMode, icon: '#icon-list-order', viewBox: '0 0 32 32', label: t('player__play_toggle_mode_list') },
  { id: 'singleLoop' as PlayMode, icon: '#icon-single-loop', viewBox: '0 0 24 24', label: t('player__play_toggle_mode_single_loop') },
  { id: 'none' as PlayMode, icon: '#icon-single', viewBox: '0 0 32 32', label: t('player__play_toggle_mode_off') },
])
const currentModeOpt = computed(() => modeOptions.value.find(m => m.id === appSetting['player.togglePlayMethod']) || modeOptions.value[0])
const currentModeIcon = computed(() => currentModeOpt.value.icon)
const currentModeViewBox = computed(() => currentModeOpt.value.viewBox)
const cancelCloseModePopup = () => { if (modeCloseTimer) { clearTimeout(modeCloseTimer); modeCloseTimer = null } }
const openModePopup = () => { cancelCloseModePopup(); modePopupOpen.value = true }
const scheduleCloseModePopup = () => {
  cancelCloseModePopup()
  modeCloseTimer = setTimeout(() => { modePopupOpen.value = false }, 160)
}
const selectMode = (mode: PlayMode) => {
  toggleNextPlayMode(mode)
  modePopupOpen.value = false
}

const isMyListActive = computed(() => route.path === '/collection' && collectionTab.value === 'songlist')
// 与详情页左下爱心共享同一份收藏状态：未收藏显示灰色心形，已收藏显示粉色心形
const liked = isCurrentLoved
const likeCurrent = () => { void toggleCurrentLove() }

const showDetail = () => {
  if (!hasTrack.value) return
  setShowPlayerDetail(true)
  // If the user has enabled auto-hide in the upstream player, reveal controls.
  document.querySelector('.zune-detail')?.classList.remove('zune-idle')
  window.dispatchEvent(new Event('zune-detail-awake'))
}
const closeDetail = () => setShowPlayerDetail(false)
const go = (path: string) => {
  if (isDetailOpen.value) setShowPlayerDetail(false)
  void router.push(path)
}
const goMyList = () => {
  collectionTab.value = 'songlist'
  go('/collection')
}
const goQueue = () => {
  const target = playInfo.playerListId || playMusicInfo.listId || LIST_IDS.DEFAULT
  selectedPlaylistId.value = target === LIST_IDS.TEMP ? LIST_IDS.DEFAULT : target
  collectionTab.value = 'songlist'
  setShowPlayerDetail(false)
  void router.push({ path: '/collection' })
}

// Smart DJ 与当前播放列表（均衡条图标点击弹出）
const eqWrapRef = ref<HTMLElement | null>(null)
const queuePopupOpen = ref(false)
const rawQueueEntries = ref<Array<{ song: any, queueIndex: number }>>([])
// 过滤会话级剔除项（保留 entry.queueIndex 原始索引，点击行仍准确定位原列表位置），与收藏页三页同步
const queueEntries = computed(() => applyQueueOverlay(queueListId.value, rawQueueEntries.value.map(e => e.song)).map((song, i) => ({ song, queueIndex: i })))
const queueSongs = computed(() => queueEntries.value.map(e => e.song))
// 记住弹窗最近展示的列表，避免清空后 playerListId 置空导致弹窗回退跳去显示 default 列表
const lastQueueListId = ref(playInfo.playerListId || playMusicInfo.listId || LIST_IDS.DEFAULT)
const queueListId = computed(() => playInfo.playerListId || playMusicInfo.listId || lastQueueListId.value)
let queueSeq = 0
const queueBodyRef = ref<HTMLElement | null>(null)
// 将当前正在播放的行滚动定位到弹窗可视区中间（打开时瞬时定位，切歌时平滑跟随）
const scrollQueueToActive = (behavior: ScrollBehavior = 'auto') => {
  const body = queueBodyRef.value
  if (!body) return
  const activeRow = body.querySelector<HTMLElement>('[data-queue-playing="1"]')
  if (!activeRow) return
  const br = body.getBoundingClientRect()
  const rr = activeRow.getBoundingClientRect()
  const delta = (rr.top + rr.bottom) / 2 - (br.top + br.bottom) / 2
  body.scrollTo({ top: body.scrollTop + delta, behavior })
}
const refreshQueueSongs = async() => {
  const seq = ++queueSeq
  const list = await loadQueueEntries(queueListId.value)
  if (seq !== queueSeq) return
  rawQueueEntries.value = list
  if (queuePopupOpen.value) {
    void nextTick(() => { scrollQueueToActive('auto') })
  }
}
const smartDjVisible = computed(() => playContext.kind === 'songlist' && queueEntries.value.length > 8 && hasTrack.value)
const onSmartDjClick = () => {
  queuePopupOpen.value = false
  modePopupOpen.value = false
  openSmartDj()
}
const queueConfirmClear = ref(false)
const queueClearing = ref(false)
const queueClearHint = computed(() => {
  const id = queueListId.value
  if (id === LIST_IDS.TEMP) return '将清空当前临时播放队列并停止播放，不会影响已保存的歌单。'
  if (id === LIST_IDS.DEFAULT) return '将清空「试听列表」内的所有歌曲并停止播放（会同步清空试听列表本身）。'
  return '将从当前播放列表中移除全部歌曲并停止播放，不会删除该歌单本身保存的歌曲。'
})
const confirmClearQueue = async() => {
  if (queueClearing.value || !queueSongs.value.length) return
  const targetListId = queueListId.value
  queueClearing.value = true
  try {
    const canSyncListClear = targetListId === LIST_IDS.DEFAULT || targetListId === LIST_IDS.TEMP
    lastQueueListId.value = targetListId
    if (canSyncListClear) {
      // 试听列表 / 临时队列：允许同步清空列表本身
      await clearListMusics([targetListId])
      rawQueueEntries.value = []
      clearQueueExclusions(targetListId)
    } else {
      // 已保存歌单：只清空当前播放队列（会话级剔除全部曲目），绝不删除歌单文件/数据库中的歌曲
      const ids = rawQueueEntries.value.map(e => e.song?.id).filter(id => id != null)
      if (ids.length) excludeQueueSongs(targetListId, ids)
      queueSyncTick.value++
    }
    clearTempPlayeList()
    window.lx.isPlayedStop = true
    stop()
    setTimeout(() => {
      setPlayMusicInfo(null, null)
    }, 0)
    setPlayContext('other')
    queueConfirmClear.value = false
    setTimeout(() => {
      if (!canSyncListClear || queueListId.value === targetListId) void refreshQueueSongs()
    }, 150)
  } catch (err) {
    console.warn('[zune-playbar] clear queue failed', err)
  } finally {
    queueClearing.value = false
  }
}
const toggleQueuePopup = () => {
  queuePopupOpen.value = !queuePopupOpen.value
  queueConfirmClear.value = false
  if (queuePopupOpen.value) {
    modePopupOpen.value = false
    void refreshQueueSongs()
  }
}
const playQueueRow = (index: number) => {
  const entry = queueEntries.value[index]
  if (!entry) return
  playList(queueListId.value, entry.queueIndex)
}
const onDocClickForQueue = (e: MouseEvent) => {
  if (!queuePopupOpen.value) return
  if (eqWrapRef.value && e.target instanceof Node && eqWrapRef.value.contains(e.target)) return
  queuePopupOpen.value = false
  queueConfirmClear.value = false
}
const onKeydownForQueue = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && queuePopupOpen.value) {
    if (queueConfirmClear.value) queueConfirmClear.value = false
    else queuePopupOpen.value = false
  }
}
watch(queueListId, (id) => {
  lastQueueListId.value = id
  queueConfirmClear.value = false
  void refreshQueueSongs()
}, { immediate: true })
watch(() => listChangeVersions[queueListId.value] || 0, () => { void refreshQueueSongs() })
watch(queueSyncTick, () => { void refreshQueueSongs() })
watch(() => playMusicInfo.musicInfo, () => {
  if (!rawQueueEntries.value.length) void refreshQueueSongs()
})
watch(() => musicInfo.id, () => {
  if (!queuePopupOpen.value) return
  void nextTick(() => { scrollQueueToActive('smooth') })
})
watch(smartDjOpen, open => { if (open) queuePopupOpen.value = false })

// Scrubbing is real: click or drag this Zune track to seek the underlying
// audio element, and keyboard arrows move five seconds at a time.
const seekRef = ref<HTMLElement | null>(null)
let scrubbing = false
const seekAt = (clientX: number) => {
  const el = seekRef.value
  if (!el || !maxPlayTime.value) return
  const rect = el.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)))
  setCurrentTime(maxPlayTime.value * ratio, true)
}
const handleSeekDown = (e: PointerEvent) => {
  if (!maxPlayTime.value) return
  scrubbing = true
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  seekAt(e.clientX)
}
const handleSeekMove = (e: PointerEvent) => { if (scrubbing) seekAt(e.clientX) }
const handleSeekUp = (e: PointerEvent) => {
  if (!scrubbing) return
  scrubbing = false
  ;(e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId)
}
const handleSeekKey = (e: KeyboardEvent) => {
  if (!maxPlayTime.value) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    setCurrentTime(Math.max(0, Math.min(maxPlayTime.value, nowPlayTime.value + (e.key === 'ArrowRight' ? 5 : -5))), true)
  }
}
// 音量区水平中心对齐大播放圆钮（prev / play / next 组中心），不受右侧歌词/关闭槽位影响
const rightBoxRef = ref<HTMLElement | null>(null)
const controlsRowRef = ref<HTMLElement | null>(null)
const playBtnRef = ref<HTMLElement | null>(null)
const volAreaRef = ref<HTMLElement | null>(null)
const volumeShift = ref(0)
const leftIconsRef = ref<HTMLElement | null>(null)
const leftIconsShift = ref(0)
const centerBoxRef = ref<HTMLElement | null>(null)
const rightBoxShift = ref(0)
const rightBoxShiftX = ref(0)
const kineticBtnRef = ref<HTMLElement | null>(null)
const kineticBtnShift = ref(0)
const kineticBtnReady = ref(false)
const kineticIconSize = computed(() => 'clamp(17px, 1.25vw, 24px)')
let volResizeObs: ResizeObserver | null = null
const syncVolumeCenter = () => {
  const btn = playBtnRef.value
  if (!btn) return
  const br = btn.getBoundingClientRect()
  const centerBox = centerBoxRef.value
  const cb = centerBox ? centerBox.getBoundingClientRect() : null
  // 主/详情页底栏同高且都贴底边：以各自底栏几何中心 Y 为共同目标线，使两页所有底栏元素位置一个像素不差
  const footEl = btn.closest('footer')
  const footRect = footEl ? footEl.getBoundingClientRect() : null
  let targetY = footRect && footRect.height > 0 ? (footRect.top + footRect.bottom) / 2 : (cb && cb.width > 0 && cb.height > 0 ? (cb.top + cb.bottom) / 2 : (br.top + br.bottom) / 2)
  let targetX = 0
  if (props.detail) {
    const mainFoot = [...document.querySelectorAll('footer')].find(f => !f.closest('.play-detail') && f.querySelector('button[aria-label="暂停"], button[aria-label="播放"]'))
    const mainBtn = mainFoot ? mainFoot.querySelector('button[aria-label="暂停"], button[aria-label="播放"]') : null
    if (mainBtn) {
      const mr = mainBtn.getBoundingClientRect()
      targetX = (mr.left + mr.right) / 2
    }
  }
  let changed = false
  const vol = volAreaRef.value
  if (vol) {
    const vr = vol.getBoundingClientRect()
    const diff = (vr.left + vr.right) / 2 - (br.left + br.right) / 2
    if (Math.abs(diff) > 0.005) {
      volumeShift.value = +(volumeShift.value - diff).toFixed(3)
      changed = true
    }
  }
  const leftIcons = leftIconsRef.value
  if (leftIcons) {
    const lr = leftIcons.getBoundingClientRect()
    if (lr.width > 0 && lr.height > 0) {
      const yDiff = (lr.top + lr.bottom) / 2 - targetY
      if (Math.abs(yDiff) > 0.005) {
        leftIconsShift.value = +(leftIconsShift.value - yDiff).toFixed(3)
        changed = true
      }
    }
  }
  if (rightBoxRef.value) {
    const rb = rightBoxRef.value.getBoundingClientRect()
    if (rb.width > 0 && rb.height > 0) {
      // 主页与详情页都让右侧整组（播放键行 + 音量行）中心对齐同一底栏中线；水平播放钮对齐共同 targetX，确保两页逐像素一致
      const pb = btn.getBoundingClientRect()
      const ryDiff = (rb.top + rb.bottom) / 2 - targetY
      if (Math.abs(ryDiff) > 0.005) {
        rightBoxShift.value = +(rightBoxShift.value - ryDiff).toFixed(3)
        changed = true
      }
      const wantX = targetX || pb.left + pb.width / 2
      const rxDiff = (pb.left + pb.right) / 2 - wantX
      if (Math.abs(rxDiff) > 0.005) {
        rightBoxShiftX.value = +(rightBoxShiftX.value - rxDiff).toFixed(3)
        changed = true
      }
    }
  }
  // 详情页左下角动态歌词/音效圆钮：中心 Y 对齐底栏共同中线，左边缘由 CSS 与专辑图 left 完全一致
  if (props.detail && kineticBtnRef.value) {
    const kr = kineticBtnRef.value.getBoundingClientRect()
    if (kr.width > 0 && kr.height > 0) {
      const kDiff = (kr.top + kr.bottom) / 2 - targetY
      if (Math.abs(kDiff) > 0.005) {
        kineticBtnShift.value = +(kineticBtnShift.value - kDiff).toFixed(3)
        changed = true
      }
      if (Math.abs(kDiff) < 1.2) kineticBtnReady.value = true
    }
  }
  if (changed) requestAnimationFrame(() => syncVolumeCenter())
}
onMounted(() => {
  requestAnimationFrame(syncVolumeCenter)
  setTimeout(syncVolumeCenter, 400)
  window.addEventListener('resize', syncVolumeCenter)
  if (typeof ResizeObserver !== 'undefined') {
    volResizeObs = new ResizeObserver(() => { requestAnimationFrame(syncVolumeCenter) })
    if (controlsRowRef.value) volResizeObs.observe(controlsRowRef.value)
    if (rightBoxRef.value) volResizeObs.observe(rightBoxRef.value)
    if (leftIconsRef.value) volResizeObs.observe(leftIconsRef.value)
    if (centerBoxRef.value) volResizeObs.observe(centerBoxRef.value)
  }
  watch(smartDjVisible, () => { setTimeout(syncVolumeCenter, 60) })
  watch(() => props.detail, () => { setTimeout(syncVolumeCenter, 60) })
})
onBeforeUnmount(() => {
  volResizeObs?.disconnect()
  window.removeEventListener('resize', syncVolumeCenter)
})

onMounted(() => {
  startMetaTimer()
  window.addEventListener('pointermove', handleSeekMove)
  window.addEventListener('pointerup', handleSeekUp)
  window.addEventListener('pointermove', handleVolMove)
  window.addEventListener('pointerup', handleVolUp)
  document.addEventListener('click', onDocClickForQueue)
  window.addEventListener('keydown', onKeydownForQueue)
})
onBeforeUnmount(() => {
  if (metaTimer) clearInterval(metaTimer)
  cancelCloseModePopup()
  window.removeEventListener('pointermove', handleSeekMove)
  window.removeEventListener('pointerup', handleSeekUp)
  window.removeEventListener('pointermove', handleVolMove)
  window.removeEventListener('pointerup', handleVolUp)
  document.removeEventListener('click', onDocClickForQueue)
  window.removeEventListener('keydown', onKeydownForQueue)
})
</script>

<style module lang="less">
.player {
  --zune-text: #777379;
  --zune-strong: #1e1b1e;
  --zune-track: #a8a7a8;
  --zune-played: var(--color-primary);
  --zune-icon: #848186;
  --zune-ring: #77777a;
  --zune-pink: var(--color-primary);
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--zune-player-height);
  z-index: 30;
  box-sizing: border-box;
  color: var(--zune-text);
  background: #fff;
  pointer-events: none;
  font-family: var(--app-font-family);
  -webkit-app-region: no-drag;
  transition: background-color .45s ease, color .45s ease;

  &, * { box-sizing: border-box; }
  button { font: inherit; }
  button:focus-visible, [role='slider']:focus-visible { outline: 2px solid var(--zune-pink); outline-offset: 3px; }
}
.dark {
  --zune-text: #a9a5aa;
  --zune-strong: #f5f2f5;
  --zune-track: #817c82;
  --zune-played: var(--color-primary);
  --zune-icon: #939095;
  --zune-ring: #aaa7aa;
  /* QuickPlay 底栏背景透明，只保留控件元素（.detail 底栏渐变背景在下方单独覆盖不受影响） */
  background: transparent;
}
.detail {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  width: 100%;
  height: var(--zune-player-height);
  background:
    linear-gradient(180deg, rgba(3, 7, 10, 0) 0%, rgba(3, 7, 10, .48) 37%, rgba(3, 6, 9, .9) 100%);
  box-shadow: 0 -1px 0 rgba(255, 255, 255, .035) inset;
  pointer-events: auto;
  & :global(canvas) { height: 100%; --zune-spectrum-strength: .92; }
}

.leftIcons {
  position: absolute;
  left: clamp(24px, 2.9vw, 70px);
  bottom: clamp(22px, 1.8vw, 44px);
  display: flex;
  align-items: center;
  gap: clamp(10px, .85vw, 20px);
  pointer-events: auto;
  z-index: 2;
}
.lxBtn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: clamp(26px, 1.8vw, 42px);
  height: clamp(26px, 1.8vw, 42px);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primary);
  opacity: .84;
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: color .18s ease, transform .18s ease, opacity .18s ease;
  &:hover { color: var(--color-primary); opacity: 1; transform: scale(1.08); }
}
.lxOn { color: var(--color-primary); opacity: 1; }
.svgIcon {
  display: block;
  width: clamp(21px, 1.4vw, 32px);
  height: clamp(21px, 1.4vw, 32px);
  fill: currentColor;
}
.lrcIcon { width: clamp(23px, 1.52vw, 35px); height: clamp(21px, 1.4vw, 32px); }
.deviceBtn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  border: 0;
  background: transparent;
  color: var(--color-primary);
  opacity: .94;
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: color .18s ease, transform .18s ease, opacity .18s ease;
  &:hover { color: var(--color-primary); opacity: 1; transform: scale(1.08); }
}
.deviceActive { color: var(--color-primary); opacity: 1; }
.dark .deviceBtn { color: #ffffff; opacity: .96; }
.dark .deviceBtn:hover, .dark .deviceActive { color: #ffffff; opacity: 1; }
.rightLrcBtn { margin-left: clamp(4px, .45vw, 12px); width: clamp(26px, 1.7vw, 40px); height: clamp(26px, 1.7vw, 40px); }
.lxGroup {
  display: inline-flex;
  align-items: center;
  gap: clamp(6px, .6vw, 14px);
  margin-right: clamp(4px, .4vw, 10px);
}
.modeWrap, .volBtnWrap { position: relative; display: inline-flex; align-items: center; }
.volPopup {
  position: absolute;
  bottom: calc(100% + 12px);
  left: 50%;
  transform: translateX(-50%);
  width: clamp(156px, 11vw, 230px);
  padding: 11px 13px 13px;
  background: #fff;
  border-radius: 9px;
  box-shadow: 0 8px 28px rgba(20, 8, 20, .2), 0 2px 6px rgba(0, 0, 0, .08);
  color: #333;
  z-index: 300;
  pointer-events: auto;
  &::after {
    content: '';
    position: absolute;
    top: 100%;
    left: 50%;
    transform: translateX(-50%);
    width: 0; height: 0;
    border-left: 8px solid transparent;
    border-right: 8px solid transparent;
    border-top: 8px solid #fff;
  }
}
.volPopupTop { display: flex; align-items: center; justify-content: space-between; margin-bottom: 9px; font-size: 13px; }
.volPct { font-weight: 600; color: #444; font-variant-numeric: tabular-nums; }
.muteCheck { display: inline-flex; align-items: center; gap: 5px; border: 0; background: transparent; color: #555; font-size: 12px; cursor: pointer; padding: 0; }
.checkBox { width: 14px; height: 14px; border: 1px solid #aaa; border-radius: 3px; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; line-height: 1; color: #fff; background: #fff; }
.checkOn { background: var(--color-primary); border-color: var(--color-primary); }
.popVolTrack { position: relative; width: 100%; height: 18px; display: flex; align-items: center; cursor: pointer; touch-action: none; }
.popVolBg { position: relative; width: 100%; height: 4px; border-radius: 2px; background: #e2dfe2; overflow: hidden; }
.popVolFill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--color-primary); }
.modePopup {
  position: absolute;
  bottom: calc(100% + 12px);
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 11px 13px;
  background: #fff;
  border-radius: 9px;
  box-shadow: 0 8px 28px rgba(20, 8, 20, .2), 0 2px 6px rgba(0, 0, 0, .08);
  z-index: 300;
  pointer-events: auto;
  &::after {
    content: '';
    position: absolute;
    top: 100%;
    left: 50%;
    transform: translateX(-50%);
    width: 0; height: 0;
    border-left: 8px solid transparent;
    border-right: 8px solid transparent;
    border-top: 8px solid #fff;
  }
}
.modeItem {
  display: flex;
  align-items: center;
  justify-content: center;
  width: clamp(24px, 1.7vw, 38px);
  height: clamp(24px, 1.7vw, 38px);
  padding: 2px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: #8c8c8c;
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: color .16s ease, background-color .16s ease;
  svg { width: 100%; height: 100%; fill: currentColor; display: block; }
  &:hover { color: var(--color-primary); background: rgba(0, 0, 0, .04); }
}
.modeItemActive { color: #6d6d6d; }
.smartDjBtn { color: var(--color-primary); }
.queuePopup {
  position: absolute;
  bottom: calc(100% + 14px);
  right: -26px;
  width: clamp(300px, 23vw, 400px);
  height: clamp(280px, 44vh, 480px);
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #242024;
  border: 1px solid rgba(0, 0, 0, .07);
  box-shadow: 0 14px 38px rgba(20, 8, 20, .24), 0 2px 8px rgba(0, 0, 0, .08);
  z-index: 350;
  pointer-events: auto;
  font-family: var(--app-font-family);
}
.queueHeader {
  flex: none;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 13px 16px 11px;
  border-bottom: 1px solid rgba(0, 0, 0, .08);
  strong { font-size: 15px; font-weight: 600; }
}
.queueCount { font-size: 12px; color: #8c868c; }
.queueHeaderRight { display: flex; align-items: center; gap: 12px; }
.queueClearBtn {
  padding: 3px 8px;
  border: 1px solid rgba(0, 0, 0, .14);
  background: transparent;
  color: #5d575d;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.2;
  cursor: pointer;
  transition: color .15s ease, border-color .15s ease, background-color .15s ease;
  &:hover:not(:disabled) { color: var(--color-primary); border-color: var(--color-primary); background: rgba(229, 0, 125, .04); }
  &:disabled { opacity: .4; cursor: default; }
}
.queueConfirm {
  flex: none;
  padding: 10px 14px;
  background: rgba(229, 0, 125, .05);
  border-bottom: 1px solid rgba(229, 0, 125, .14);
  font-family: var(--app-font-family);
}
.queueConfirmText { display: block; font-size: 12px; line-height: 1.5; color: #5b525b; }
.queueConfirmActions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
.queueConfirmCancel, .queueConfirmOk {
  padding: 4px 12px;
  border: 0;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;
}
.queueConfirmCancel { background: rgba(0, 0, 0, .06); color: #4a444a; &:hover { background: rgba(0, 0, 0, .12); } }
.queueConfirmOk { background: var(--color-primary); color: #fff; &:hover { filter: brightness(.95); } &:disabled { opacity: .6; cursor: default; } }
.queueBody { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 0; }
.queueRow {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: #333034;
  transition: background-color .15s ease;
  &:hover { background: rgba(0, 0, 0, .045); }
}
.queueRowActive {
  color: var(--color-primary);
  background: rgba(229, 0, 125, .06);
  &:hover { background: rgba(229, 0, 125, .1); }
}
.queueIndex { flex: none; width: 24px; text-align: center; font-size: 12px; color: #969096; font-variant-numeric: tabular-nums; }
.queueRowActive .queueIndex { color: var(--color-primary); }
.queueMeta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  strong { font-size: 13px; font-weight: 500; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  small { font-size: 11.5px; color: #8d878d; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
}
.queueEmpty { padding: 40px 0; text-align: center; font-size: 13px; color: #999; }
.zune-mode-pop-enter-active, .zune-mode-pop-leave-active { transition: opacity .15s ease, transform .15s ease; }
.zune-mode-pop-enter-from, .zune-mode-pop-leave-to { opacity: 0; transform: translate(-50%, 4px); }
.zune-queue-pop-enter-active, .zune-queue-pop-leave-active { transition: opacity .15s ease, transform .15s ease; }
.zune-queue-pop-enter-from, .zune-queue-pop-leave-to { opacity: 0; transform: translateY(4px); }
.detail .leftIcons { opacity: 0; pointer-events: none; }

.center {
  position: absolute;
  left: 50%;
  top: 50%;
  bottom: auto;
  transform: translate(-50%, -50%);
  width: clamp(330px, 22.1vw, 560px);
  max-width: calc(100vw - 420px);
  display: flex;
  align-items: center;
  gap: clamp(8px, .65vw, 16px);
  pointer-events: auto;
}
.detail .center {
  width: clamp(330px, 22.1vw, 560px);
  max-width: calc(100vw - 420px);
}
.art {
  flex: none;
  width: clamp(46px, 2.98vw, 72px);
  height: clamp(46px, 2.98vw, 72px);
  padding: clamp(2px, .16vw, 4px);
  background: #fff;
  border: 0;
  box-shadow: 0 0 0 1px rgba(70, 70, 70, .45), 0 2px 4px rgba(0, 0, 0, .28);
  cursor: pointer;
  overflow: hidden;
  transition: transform .2s ease, box-shadow .2s ease;
  img { width: 100%; height: 100%; display: block; object-fit: cover; }
  &:hover { transform: scale(1.04); background: #fff; box-shadow: 0 0 0 1px #fff, 0 0 0 4px rgba(255, 255, 255, .96), 0 0 20px 8px rgba(255, 255, 255, .92), 0 6px 24px 6px rgba(0, 0, 0, .28); }
}
.artFallback {
  width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
  color: #a5a5aa;
  background: linear-gradient(135deg, #332d36, #15151c);
}
.now { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.titleRow { display: flex; align-items: center; justify-content: space-between; height: clamp(23px, 1.5vw, 36px); }
.titleBtn {
  flex: 1; min-width: 0; padding: 0; border: 0; background: transparent; cursor: pointer;
  text-align: left; color: var(--zune-text); font-size: clamp(17px, 1.045vw, 26px); font-weight: 300; letter-spacing: .01em;
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  &:hover { color: var(--zune-pink); }
  .dark & { color: #aaa6aa; }
  .dark &:hover { color: #f3eff3; }
}
.titleText { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.heart {
  flex: none; border: 0; padding: 0 0 0 8px; background: transparent; color: #9c979d; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; transition: color .18s ease, transform .18s ease;
  svg { transition: fill .18s ease; }
  &:hover { color: #7f7a80; transform: scale(1.08); }
  &.heartOn:hover { color: var(--zune-pink); }
}
.heartOn { color: var(--zune-pink); svg { fill: currentColor; fill-opacity: .18; } }
.seekHit {
  position: relative; width: 100%; height: clamp(11px, .72vw, 18px); cursor: pointer; touch-action: none;
  display: flex; align-items: center; margin-top: clamp(-1px, -.04vw, 0px);
  &::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 14px; transform: translateY(-50%); }
}
.seekTrack {
  position: relative; width: 100%; height: clamp(3px, .185vw, 4.5px); background: var(--zune-track); overflow: hidden;
  border-radius: .5px; transition: background-color .35s ease;
}
.seekPlayed { position: absolute; left: 0; top: 0; bottom: 0; background: var(--zune-played); }
.times { display: flex; justify-content: space-between; align-items: center; height: clamp(21px, 1.32vw, 32px); margin-top: clamp(1px, .12vw, 3px); font-size: clamp(14px, .94vw, 23px); font-weight: 400; font-variant-numeric: tabular-nums; letter-spacing: .015em; }
.elapsed { color: var(--zune-strong); .dark & { color: #dedbde; } }
.remaining { color: var(--zune-text); }

.right {
  position: absolute;
  right: var(--zune-page-right);
  bottom: clamp(9px, .78vw, 19px);
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.controlsRow { display: flex; align-items: center; gap: clamp(5px, .55vw, 13px); height: clamp(40px, 2.6vw, 63px); }
.plainBtn {
  display: inline-flex; align-items: center; justify-content: center; border: 0; background: transparent;
  padding: clamp(2px, .2vw, 5px); color: var(--zune-icon); cursor: pointer; transition: color .18s ease, transform .18s ease;
  &:hover { color: var(--zune-pink); transform: scale(1.06); }
}
.pink { color: var(--zune-pink); }
.lyricIcon {
  display: block;
  width: clamp(17px, 1.15vw, 27px);
  height: clamp(17px, 1.15vw, 27px);
  fill: currentColor;
}
.orb {
  flex: none; display: inline-flex; align-items: center; justify-content: center; padding: 0; cursor: pointer;
  border-radius: 50%; border: clamp(1.3px, .1vw, 2px) solid var(--zune-ring); background: transparent; color: var(--zune-strong);
  transition: color .18s ease, border-color .18s ease, transform .18s ease, background-color .18s ease;
  &:hover { color: var(--zune-pink); border-color: var(--zune-pink); transform: scale(1.055); }
  &:active { transform: scale(.95); }
}
.orbSmall { width: clamp(29px, 1.95vw, 47px); height: clamp(29px, 1.95vw, 47px); }
.orbLarge { width: clamp(38px, 2.52vw, 60px); height: clamp(38px, 2.52vw, 60px); margin: 0 clamp(1px, .12vw, 3px); }
.eqWrap { position: relative; display: inline-flex; align-items: center; }
.miniEq {
  display: inline-flex; align-items: flex-end; justify-content: center; gap: clamp(1.5px, .14vw, 3.5px);
  border: 0; background: transparent; cursor: pointer; -webkit-app-region: no-drag;
  width: clamp(21px, 1.5vw, 37px); height: clamp(19px, 1.35vw, 32px); padding: 0 clamp(1px,.12vw,3px); color: var(--zune-pink);
  transition: transform .18s ease;
  &:hover { transform: scale(1.12); }
  i { display: block; width: clamp(2px, .16vw, 4px); border-radius: .5px; background: currentColor; height: 34%; transform-origin: bottom; }
  i:nth-child(1) { height: 42%; }
  i:nth-child(2) { height: 76%; }
  i:nth-child(3) { height: 55%; }
  i:nth-child(4) { height: 100%; }
  i:nth-child(5) { height: 66%; }
}
.eqPlaying i { animation: zuneBars .64s ease-in-out infinite alternate; }
.eqPlaying i:nth-child(2) { animation-duration: .48s; animation-delay: -.33s; }
.eqPlaying i:nth-child(3) { animation-duration: .56s; animation-delay: -.19s; }
.eqPlaying i:nth-child(4) { animation-duration: .43s; animation-delay: -.26s; }
.eqPlaying i:nth-child(5) { animation-duration: .71s; animation-delay: -.09s; }
@keyframes zuneBars { 0% { transform: scaleY(.32); } 48% { transform: scaleY(1); } 100% { transform: scaleY(.52); } }
.volume {
  position: relative;
  width: clamp(124px, 8.6vw, 206px);
  height: clamp(20px, 1.32vw, 31px);
  margin-top: 0;
  color: var(--zune-text);
  font-size: clamp(13px, .86vw, 21px);
  font-weight: 300;
  letter-spacing: .04em;
  white-space: nowrap;
  user-select: none;
  cursor: default;
}
.volLabel {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  transition: opacity .15s ease;
  span { margin-left: .35em; font-variant-numeric: tabular-nums; letter-spacing: .02em; }
}
.volHover {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center; gap: clamp(6px, .5vw, 11px);
  opacity: 0;
  pointer-events: none;
  transition: opacity .15s ease;
}
.volume:hover .volLabel, .volume:focus-within .volLabel { opacity: 0; }
.volume:hover .volHover, .volume:focus-within .volHover { opacity: 1; pointer-events: auto; }
.volMuteBtn {
  flex: none;
  width: clamp(18px, 1.2vw, 26px);
  height: clamp(18px, 1.2vw, 26px);
  padding: 0; border: 0; background: transparent;
  color: var(--zune-icon);
  cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  -webkit-app-region: no-drag;
  svg { width: 100%; height: 100%; fill: currentColor; }
  &:hover { color: var(--color-primary); }
}
.dark .volMuteBtn { color: #cfcfd4; }
.volTrack {
  position: relative;
  flex: 1; min-width: 40px;
  height: 100%;
  display: flex; align-items: center;
  cursor: pointer;
  touch-action: none;
  -webkit-app-region: no-drag;
}
.volTrackBg {
  width: 100%; height: 3px;
  background: rgba(128, 128, 128, .32);
  border-radius: 1px;
  overflow: hidden;
}
.volFill { height: 100%; background: var(--color-primary); }
.dark .volFill { background: #fff; }
.dark .volTrackBg { background: rgba(255, 255, 255, .22); }
.volNum {
  flex: none;
  min-width: 2ch;
  text-align: left;
  font-size: clamp(12px, .84vw, 20px);
  font-variant-numeric: tabular-nums;
  color: var(--zune-text);
  letter-spacing: .01em;
}
.detail .volume, .detail .right { color: #a19ea3; }
.kineticTrigger {
  position: absolute;
  left: clamp(32px, 3.2vw, 72px);
  top: 0;
  z-index: 6;
  width: clamp(36px, 2.6vw, 50px);
  height: clamp(36px, 2.6vw, 50px);
  border-radius: 50%;
  border: 1.5px solid rgba(244, 246, 247, .88);
  background: rgba(8, 15, 20, .32);
  color: #f7f4f7;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, .28);
  transition: background-color .18s ease, border-color .18s ease, color .18s ease, opacity .2s ease;
  &:hover { background: var(--color-primary-alpha-600); border-color: #fff; }
}
@media (max-width: 1100px) {
  .kineticTrigger { left: 28px; }
}
@media (max-width: 760px) {
  .kineticTrigger { left: 20px; }
}
.closeSlot { display: inline-flex; align-items: center; justify-content: center; flex: none; width: clamp(28px, 1.9vw, 46px); height: clamp(28px, 1.9vw, 46px); }
.closeSlot .detailClose { width: 100%; height: 100%; }
.detailClose { opacity: .82; }
.zune-meta-enter-active, .zune-meta-leave-active { transition: opacity .32s ease, transform .32s ease; }
.zune-meta-enter-from { opacity: 0; transform: translateY(4px); }
.zune-meta-leave-to { opacity: 0; transform: translateY(-4px); }

@media (max-width: 1120px) {
  .leftIcons { gap: 8px; left: 18px; }
  .right { right: var(--zune-page-right); }
  .detail .center { max-width: calc(100vw - 430px); }
  .detail .leftIcons { display: none; }
}
@media (max-width: 820px) {
  .leftIcons { left: 10px; gap: 4px; }
  .center { max-width: calc(100vw - 280px); }
  .right { bottom: 8px; right: 12px; }
  .plainBtn { padding: 2px; }
  .detail .center { max-width: calc(100vw - 300px); }
}
@media (prefers-reduced-motion: reduce) {
  .eqPlaying i { animation: none; }
  .zune-meta-enter-active, .zune-meta-leave-active { transition: none; }
}
</style>
