<!-- eslint-disable -->
<template>
  <div :class="$style.mini" aria-label="Mini Player" ignore-tip>
    <div :class="$style.flavourBar" aria-hidden="true" />

    <div :class="$style.windowControls">
      <button type="button" ignore-tip :class="$style.winBtn" aria-label="退出 Mini Player" title="返回完整模式" @click="leaveMini">
        <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.7">
          <rect x="8" y="3.5" width="12.5" height="10.5" />
          <path d="M16 14v6.5H3.5V8H8" fill="#000" />
        </svg>
      </button>
      <button type="button" ignore-tip :class="$style.winBtn" aria-label="最小化" title="最小化" @click="minWindow">
        <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12.5h14" /></svg>
      </button>
      <button type="button" ignore-tip :class="$style.winBtn" aria-label="关闭" title="关闭" @click="closeWindow">
        <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>

    <div :class="$style.body">
      <div :class="$style.artist" :title="musicInfo.singer">{{ artistText }}</div>
      <div :class="$style.album" :title="musicInfo.album">{{ albumText }}</div>

      <div :class="$style.coverWrap">
        <img v-if="musicInfo.pic" :src="musicInfo.pic" :alt="musicInfo.name || 'cover'" draggable="false" />
        <div v-else :class="$style.coverFallback"><zune-icon name="disc" :size="44" :stroke-width="1.4" /></div>
      </div>

      <div :class="$style.seekHit" role="slider" tabindex="0" :aria-valuenow="Math.round(nowPlayTime)" :aria-valuemax="Math.round(maxPlayTime)" @pointerdown="handleSeek" @keydown="handleSeekKey">
        <div :class="$style.seekTrack"><div :class="$style.seekPlayed" :style="{ width: playedPercent + '%' }" /></div>
      </div>
      <div :class="$style.times">
        <span :class="$style.elapsed">{{ currentLabel }}</span>
        <span :class="$style.remaining">{{ remainingLabel }}</span>
      </div>

      <div :class="$style.songTitle" :title="songTitleText">{{ songTitleText }}</div>
      <div :class="$style.lyricBox">
        <div
          v-for="(row, idx) in lyricRows"
          :key="idx"
          :class="[$style.lyricLine, idx === 0 ? $style.lyricCurrent : $style.lyricNext]"
          :title="row.text"
          @click="seekToLine(row.time)"
        >{{ row.text }}</div>
      </div>

      <div :class="$style.controls">
        <button type="button" ignore-tip :class="[$style.orb, $style.orbSmall]" aria-label="上一首" title="上一首" @click="playPrev()">
          <svg viewBox="0 0 24 24" :width="iconInnerSmall" :height="iconInnerSmall" fill="currentColor" aria-hidden="true">
            <path d="M6 6h2.4v12H6zM18.5 6v12L9.5 12z" />
          </svg>
        </button>
        <button type="button" ignore-tip :class="[$style.orb, $style.orbLarge]" :aria-label="isPlay ? '暂停' : '播放'" :title="isPlay ? '暂停' : '播放'" @click="togglePlay()">
          <zune-icon :name="isPlay ? 'pause' : 'play'" :size="iconInnerLarge" />
        </button>
        <button type="button" ignore-tip :class="[$style.orb, $style.orbSmall]" aria-label="下一首" title="下一首" @click="playNext()">
          <svg viewBox="0 0 24 24" :width="iconInnerSmall" :height="iconInnerSmall" fill="currentColor" aria-hidden="true">
            <path d="M15.6 6H18v12h-2.4zM5.5 6v12l9-6z" />
          </svg>
        </button>
        <button type="button" ignore-tip :class="$style.volBtn" :aria-label="muted ? '取消静音' : '静音'" :title="muted ? '取消静音' : '静音'" @click="toggleMute">
          <svg viewBox="0 0 28 24" :width="volIconSize" :height="volIconSize" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 9.5v5h4l5 4.5V5l-5 4.5H3z" fill="currentColor" fill-opacity=".88" />
            <path v-if="!muted" d="M15.5 8.5a5 5 0 0 1 0 7M19 5.8a9 9 0 0 1 0 12.4" />
            <path v-else d="M16 9l6 6M22 9l-6 6" />
          </svg>
        </button>
        <button type="button" ignore-tip :class="[$style.heartBtn, { [$style.heartOn]: liked }]" aria-label="喜欢" title="喜欢" @click="likeCurrent">
          <zune-icon name="heart" :size="heartIconSize" :stroke-width="1.8" />
        </button>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, ref, watch } from '@common/utils/vueTools'
import ZuneIcon from './ZuneIcon.vue'
import { isPlay, musicInfo, playMusicInfo } from '@renderer/store/player/state'
import { playProgress } from '@renderer/store/player/playProgress'
import { lyric } from '@renderer/store/player/lyric'
import { isMute } from '@renderer/store/player/volume'
import { getListMusicsFromCache } from '@renderer/store/list/action'
import { togglePlay } from '@renderer/core/player'
import { playPrev, playNext } from '@renderer/core/player/action'
import { setCurrentTime } from '@renderer/plugins/player'
import { addListMusics } from '@renderer/store/list/action'
import { LIST_IDS } from '@common/constants'
import { closeWindow, minWindow } from '@renderer/utils/ipc'
import { setMiniPlayerMode } from './miniPlayer'

const artistText = computed(() => (musicInfo.singer || '未知艺术家').replaceAll('、', ';'))
const albumText = computed(() => musicInfo.album || musicInfo.name || '未在播放')
const songTitleText = computed(() => musicInfo.name || '选择一首音乐')

const nowPlayTime = computed(() => Number(playProgress.nowPlayTime) || 0)
const maxPlayTime = computed(() => Number(playProgress.maxPlayTime) || 0)
const playedPercent = computed(() => maxPlayTime.value ? Math.min(100, Math.max(0, nowPlayTime.value / maxPlayTime.value * 100)) : 0)
const fmt = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds || 0))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}
const currentLabel = computed(() => fmt(nowPlayTime.value))
const remainingLabel = computed(() => maxPlayTime.value ? `-${fmt(maxPlayTime.value - nowPlayTime.value)}` : '-0:00')

const iconInnerSmall = '46%'
const iconInnerLarge = '44%'
const volIconSize = '6.4vw'
const heartIconSize = '7.2vw'

// 灰色歌词区：当前行 + 后续行（原版灰色文字区域替换为歌词）
const lyricRows = computed<Array<{ text: string, time: number }>>(() => {
  const lines = lyric.lines || []
  if (!lines.length) return [{ text: lyric.text || '暂无歌词', time: NaN }]
  const active = Math.max(0, Math.min(lines.length - 1, lyric.line ?? 0))
  const out: Array<{ text: string, time: number }> = []
  for (let i = active; i < Math.min(lines.length, active + 2); i++) {
    const t = (lines[i].text || '').trim()
    out.push({ text: t || ' ', time: lines[i].time })
  }
  while (out.length < 2) out.push({ text: '', time: NaN })
  return out
})
const seekToLine = (time: number) => {
  if (!Number.isFinite(time)) return
  setCurrentTime(Math.max(0, (time - lyric.offset - lyric.tempOffset) / 1000), true)
}
const handleSeek = (e: PointerEvent) => {
  if (!maxPlayTime.value) return
  const track = (e.currentTarget as HTMLElement).querySelector('div') as HTMLElement | null
  const rect = (track || e.currentTarget as HTMLElement).getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)))
  setCurrentTime(maxPlayTime.value * ratio, true)
}
const handleSeekKey = (e: KeyboardEvent) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  setCurrentTime(Math.max(0, Math.min(maxPlayTime.value, nowPlayTime.value + (e.key === 'ArrowRight' ? 5 : -5))), true)
}

const muted = computed(() => !!isMute.value)
const toggleMute = () => {
  window.app_event.setVolumeIsMute(!muted.value)
}

const liked = ref(false)
watch(() => musicInfo.id, id => {
  liked.value = !!id && (getListMusicsFromCache(LIST_IDS.LOVE) || []).some(s => s.id === id)
}, { immediate: true })
const likeCurrent = async() => {
  if (!musicInfo.id || liked.value) return
  if (playMusicInfo.musicInfo) {
    try { await addListMusics(LIST_IDS.LOVE, [playMusicInfo.musicInfo as unknown as LX.Music.MusicInfo]) } catch (_) {}
  }
  liked.value = true
}
const leaveMini = () => { void setMiniPlayerMode(false) }
</script>

<style module lang="less">
.mini {
  position: fixed;
  inset: 0;
  z-index: 12000;
  box-sizing: border-box;
  background: #000;
  color: #d8d8d8;
  overflow: hidden;
  user-select: none;
  -webkit-app-region: drag;
  -webkit-user-select: none;
  font-family: 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif;
  &, * { box-sizing: border-box; }
  button { font: inherit; -webkit-app-region: no-drag; cursor: pointer; padding: 0; }
  button:focus-visible { outline: 1px solid #888; outline-offset: 1px; }
}
.flavourBar {
  position: absolute;
  top: 0; left: 0;
  width: 36px;
  height: 9px;
  background: linear-gradient(90deg, #ff7c28 0%, #ff5298 45%, var(--color-primary) 100%);
  -webkit-app-region: drag;
  pointer-events: auto;
}
.windowControls {
  position: absolute;
  top: 2.6vh; right: 5vw;
  display: flex; align-items: center; gap: 3.2vw;
  z-index: 3;
}
.winBtn {
  width: 4.2vw; height: 4.2vw;
  padding: 0;
  border: 0; background: transparent; color: #b8b8b8;
  display: inline-flex; align-items: center; justify-content: center;
  transition: color .15s ease;
  &:hover { color: #fff; }
}
.body {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  padding: 9vh 8.8vw 2.4vh;
}
.artist {
  flex: none;
  color: #8c8c8c;
  font-size: 7.4vw;
  font-weight: 700;
  line-height: 1.12;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.album {
  flex: none;
  margin-top: 0.5vh;
  color: #fff;
  font-size: 6.4vw;
  font-weight: 400;
  line-height: 1.14;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.coverWrap {
  flex: none;
  width: 50.5vw;
  max-width: 100%;
  aspect-ratio: 1 / 1;
  margin: 0.8vh 0 0 0;
  border: 1px solid #7a7a7a;
  box-shadow: 0 0 0 1.5px rgba(255, 255, 255, .08);
  overflow: hidden;
  background: #141414;
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
}
.coverFallback {
  width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  color: #777; background: linear-gradient(135deg, #262626, #0d0d0d);
}
.seekHit {
  flex: none;
  width: 50.5vw;
  max-width: 100%;
  margin: 0.5vh 0 0 0;
  height: 2.2vh;
  display: flex; align-items: center;
  cursor: pointer;
  -webkit-app-region: no-drag;
}
.seekTrack { width: 100%; height: 1.8px; background: #565656; position: relative; }
.seekPlayed { position: absolute; left: 0; top: 0; bottom: 0; background: #f2f2f2; }
.times {
  flex: none;
  width: 50.5vw;
  max-width: 100%;
  margin: 0.3vh 0 0 0;
  display: flex; align-items: center; justify-content: space-between;
  font-size: 3.8vw;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.elapsed { color: #fff; font-weight: 600; }
.remaining { color: #dcdcdc; font-weight: 400; }
.songTitle {
  flex: none;
  margin-top: 3.8vh;
  color: #fff;
  font-size: 6.4vw;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lyricBox {
  flex: none;
  margin-top: 2.4vh;
  display: flex;
  flex-direction: column;
  gap: 1px;
  height: calc(5.2vw * 2.5 + 1px);
  overflow: hidden;
}
.lyricLine {
  font-size: 5.2vw;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  -webkit-app-region: no-drag;
  padding-left: 3vw;
}
.lyricCurrent { color: #9e9e9e; }
.lyricNext { color: #666; }

.controls {
  flex: none;
  margin-top: auto;
  display: flex; align-items: center;
  justify-content: flex-start;
  gap: 4.6vw;
  width: calc(100% + 1.5vw);
  margin-left: -1vw;
}
.orb {
  flex: none;
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  background: transparent;
  color: #e8e8e8;
  padding: 0;
  transition: border-color .16s ease, color .16s ease, transform .16s ease;
  &:hover { border-color: #fff; color: #fff; }
}
.orbSmall { width: 13.2vw; height: 13.2vw; border: 1.3px solid #8c8c8c; }
.orbLarge { width: 17.6vw; height: 17.6vw; border: 1.8px solid #b6b6b6; }
.volBtn {
  border: 0; background: transparent; color: #dcdcdc; padding: 0;
  display: inline-flex; align-items: center; justify-content: center;
  margin-left: 0.6vw;
  &:hover { color: #fff; }
}
.heartBtn {
  border: 0; background: transparent; color: #8a8a8a; padding: 0;
  display: inline-flex; align-items: center; justify-content: center;
  margin-left: auto;
  &:hover { color: var(--color-primary); }
}
.heartOn { color: var(--color-primary); }
</style>
