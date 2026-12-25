<!-- eslint-disable -->
<template>
  <footer :class="[$style.player, { [$style.dark]: isDark, [$style.detail]: detail }]">
    <zune-spectrum />
    <div :class="$style.leftIcons" ignore-tip>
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

    <div :class="$style.center" :aria-label="nowTitle">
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

    <div :class="$style.right">
      <div :class="$style.controlsRow">
        <button v-if="detail" type="button" ignore-tip :class="[$style.plainBtn, $style.pink]" :aria-label="$t('player__play_toggle_mode_list_loop')" @click="goQueue"><zune-icon name="list-bars" :size="plainSize" /></button>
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
        <button type="button" :class="[$style.orb, $style.orbLarge]" :aria-label="playingVisual ? $t('player__pause') : $t('player__play')" :title="playingVisual ? $t('player__pause') : $t('player__play')" @click="togglePlay()">
          <zune-icon :name="playingVisual ? 'pause' : 'play'" :size="largeSolid" />
        </button>
        <button type="button" :class="[$style.orb, $style.orbSmall]" :aria-label="$t('player__next')" :title="$t('player__next')" @click="playNext()">
          <zune-icon name="next" :size="smallSolid" />
        </button>
        <span :class="[$style.miniEq, { [$style.eqPlaying]: playingVisual }]" aria-hidden="true">
          <i v-for="n in 5" :key="n" />
        </span>
        <button type="button" ignore-tip :class="[$style.lxBtn, $style.rightLrcBtn, { [$style.lxOn]: appSetting['desktopLyric.enable'] }]" :aria-label="toggleDesktopLyricBtnTitle" :aria-pressed="appSetting['desktopLyric.enable']" @click="toggleDesktopLyric" @contextmenu.prevent="toggleLockDesktopLyric">
          <svg :class="[$style.svgIcon, $style.lrcIcon]" viewBox="0 0 512 512" aria-hidden="true">
            <use :xlink:href="appSetting['desktopLyric.enable'] ? '#icon-desktop-lyric-on' : '#icon-desktop-lyric-off'" />
          </svg>
        </button>
        <span :class="$style.closeSlot">
          <button v-if="detail" type="button" ignore-tip :class="[$style.plainBtn, $style.detailClose]" :aria-label="$t('player__hide_detail_tip')" :title="$t('player__hide_detail_tip')" @click="closeDetail"><zune-icon name="close" :size="plainSize" :stroke-width="2" /></button>
        </span>
      </div>
      <!-- 音量区：默认显示「音量 N」，鼠标飘过变为 喇叭 + 横向音量条 + 数值（不引起上方控制键位移） -->
      <div :class="$style.volume" ignore-tip @wheel.prevent="adjustVolume">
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
import { computed, onBeforeUnmount, onMounted, ref, watch } from '@common/utils/vueTools'
import { useRoute, useRouter } from '@common/utils/vueRouter'
import ZuneIcon from './ZuneIcon.vue'
import ZuneSpectrum from './ZuneSpectrum.vue'
import {
  isPlay,
  isShowPlayerDetail,
  musicInfo,
  playMusicInfo,
} from '@renderer/store/player/state'
import { playProgress } from '@renderer/store/player/playProgress'
import { setShowPlayerDetail } from '@renderer/store/player/action'
import { appSetting } from '@renderer/store/setting'
import { volume, isMute } from '@renderer/store/player/volume'
import { togglePlay } from '@renderer/core/player'
import { playPrev, playNext } from '@renderer/core/player/action'
import { setCurrentTime } from '@renderer/plugins/player'
import useNextTogglePlay from '@renderer/utils/compositions/useNextTogglePlay'
import useToggleDesktopLyric from '@renderer/utils/compositions/useToggleDesktopLyric'
import { useI18n } from '@renderer/plugins/i18n'
import { addListMusics, getListMusicsFromCache } from '@renderer/store/list/action'
import { listUpdateTimes } from '@renderer/store/list/state'
import { LIST_IDS } from '@common/constants'
import { collectionTab, selectedPlaylistId } from './collectionTabs'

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
const liked = ref(false)
watch(() => [musicInfo.id, listUpdateTimes[LIST_IDS.LOVE]], () => {
  liked.value = !!musicInfo.id && (getListMusicsFromCache(LIST_IDS.LOVE) || []).some(s => s.id === musicInfo.id)
}, { immediate: true })
const likeCurrent = async () => {
  if (!hasTrack.value || liked.value) return
  if (playMusicInfo.musicInfo) {
    try {
      await addListMusics(LIST_IDS.LOVE, [playMusicInfo.musicInfo as unknown as LX.Music.MusicInfo])
    } catch (err) {
      console.warn('[zune] add to love failed', err)
    }
  }
  liked.value = true
}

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
  const target = playMusicInfo.listId || LIST_IDS.DEFAULT
  selectedPlaylistId.value = target === LIST_IDS.TEMP ? LIST_IDS.DEFAULT : target
  collectionTab.value = 'songlist'
  setShowPlayerDetail(false)
  void router.push({ path: '/collection' })
}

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
onMounted(() => {
  startMetaTimer()
  window.addEventListener('pointermove', handleSeekMove)
  window.addEventListener('pointerup', handleSeekUp)
  window.addEventListener('pointermove', handleVolMove)
  window.addEventListener('pointerup', handleVolUp)
})
onBeforeUnmount(() => {
  if (metaTimer) clearInterval(metaTimer)
  cancelCloseModePopup()
  window.removeEventListener('pointermove', handleSeekMove)
  window.removeEventListener('pointerup', handleSeekUp)
  window.removeEventListener('pointermove', handleVolMove)
  window.removeEventListener('pointerup', handleVolUp)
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
  height: clamp(108px, 8.45vw, 204px);
  z-index: 30;
  box-sizing: border-box;
  color: var(--zune-text);
  background: #fff;
  pointer-events: none;
  font-family: 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif;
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
  background: #11090f;
}
.detail {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  width: 100%;
  height: clamp(116px, 9.25vw, 222px);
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
.zune-mode-pop-enter-active, .zune-mode-pop-leave-active { transition: opacity .15s ease, transform .15s ease; }
.zune-mode-pop-enter-from, .zune-mode-pop-leave-to { opacity: 0; transform: translate(-50%, 4px); }
.detail .leftIcons { opacity: 0; pointer-events: none; }

.center {
  position: absolute;
  left: 50%;
  bottom: clamp(30px, 2.5vw, 59px);
  transform: translateX(-50%);
  width: clamp(330px, 22.1vw, 560px);
  max-width: calc(100vw - 420px);
  display: flex;
  align-items: center;
  gap: clamp(8px, .65vw, 16px);
  pointer-events: auto;
}
.detail .center {
  bottom: clamp(27px, 2.25vw, 54px);
  width: clamp(360px, 22.6vw, 545px);
  max-width: calc(100vw - 520px);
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
  flex: none; border: 0; padding: 0 0 0 8px; background: transparent; color: var(--zune-icon); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; transition: color .18s ease, transform .18s ease;
  svg { transition: fill .18s ease; }
  &:hover { color: var(--zune-pink); transform: scale(1.08); }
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
  right: clamp(24px, 2.6vw, 62px);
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
.miniEq {
  display: inline-flex; align-items: flex-end; justify-content: center; gap: clamp(1.5px, .14vw, 3.5px);
  width: clamp(21px, 1.5vw, 37px); height: clamp(19px, 1.35vw, 32px); padding: 0 clamp(1px,.12vw,3px); color: var(--zune-pink);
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
.closeSlot { display: inline-flex; align-items: center; justify-content: center; flex: none; width: clamp(28px, 1.9vw, 46px); height: clamp(28px, 1.9vw, 46px); }
.closeSlot .detailClose { width: 100%; height: 100%; }
.detailClose { opacity: .82; }
.zune-meta-enter-active, .zune-meta-leave-active { transition: opacity .32s ease, transform .32s ease; }
.zune-meta-enter-from { opacity: 0; transform: translateY(4px); }
.zune-meta-leave-to { opacity: 0; transform: translateY(-4px); }

@media (max-width: 1120px) {
  .leftIcons { gap: 8px; left: 18px; }
  .right { right: 18px; }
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
