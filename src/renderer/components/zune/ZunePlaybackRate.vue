<!-- eslint-disable -->
<template>
  <span ref="rootRef" :class="$style.root">
    <button
      type="button"
      ignore-tip
      :class="[$style.btn, { [$style.rateActive]: playbackRate !== 1, [$style.btnOpen]: open }]"
      :aria-label="'倍速播放 ' + playbackRate.toFixed(2) + 'x'"
      :title="'倍速播放 ' + playbackRate.toFixed(2) + 'x'"
      :aria-expanded="open"
      aria-haspopup="dialog"
      data-control="playback-rate"
      @click.stop="toggle"
    >
      <svg :class="$style.icon" viewBox="0 0 24 24" aria-hidden="true"><use xlink:href="#icon-plex" /></svg>
      <span v-if="playbackRate !== 1" :class="$style.rateDot" aria-hidden="true" />
    </button>

    <teleport to="#root">
      <transition name="zune-rate-pop">
        <div
          v-if="open"
          ref="popRef"
          :class="$style.pop"
          :style="{ left: pos.left + 'px', bottom: pos.bottom + 'px', width: pos.width + 'px' }"
          role="dialog"
          aria-label="倍速播放"
          data-popup="zune-playback-rate"
          ignore-tip
          @mousedown.stop
          @pointerdown.stop
          @click.stop
        >
          <div :class="$style.popTopBar" />
          <div :class="$style.popInfo">
            <label :class="$style.pitchLabel">
              <input type="checkbox" :checked="appSetting['player.preservesPitch']" aria-label="音调补偿" @change="onPitchChange">
              <span>音调补偿</span>
            </label>
            <div :class="$style.popControls">
              <button type="button" ignore-tip :class="$style.resetBtn" data-control="reset-playback-rate" @click="setRate(100)">重置</button>
            </div>
          </div>
          <input
            type="range"
            :class="$style.range"
            :value="Math.round(playbackRate * 100)"
            min="50"
            max="200"
            step="1"
            :style="{ background: 'linear-gradient(to right, var(--color-primary) ' + ((playbackRate - 0.5) / 1.5 * 100) + '%, rgba(30, 20, 30, .12) ' + ((playbackRate - 0.5) / 1.5 * 100) + '%)' }"
            aria-label="倍速滑块"
            @input="onSliderInput"
          >
          <div :class="$style.presets">
            <button
              v-for="r in presets"
              :key="r"
              type="button"
              ignore-tip
              :class="[$style.presetBtn, { [$style.presetOn]: Math.abs(playbackRate - r) < 0.001 }]"
              :aria-label="'倍速 ' + r + 'x'"
              @click="setRate(r * 100)"
            >{{ r.toFixed(r % 1 === 0 ? 2 : 2) }}x</button>
          </div>
        </div>
      </transition>
    </teleport>
  </span>
</template>

<script setup lang="ts">
import { onBeforeUnmount, reactive, ref, watch } from '@common/utils/vueTools'
import { playbackRate } from '@renderer/store/player/playbackRate'
import { appSetting, updateSetting } from '@renderer/store/setting'

const rootRef = ref<HTMLElement | null>(null)
const popRef = ref<HTMLElement | null>(null)
const open = ref(false)
const presets = [0.5, 0.75, 1, 1.25, 1.5, 2]
const pos = reactive({ left: 0, bottom: 0, width: 340 })

const updatePos = () => {
  const el = rootRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const width = Math.min(340, window.innerWidth - 24)
  const left = Math.min(window.innerWidth - width - 12, Math.max(12, r.right - width))
  pos.width = width
  pos.left = Math.round(left)
  pos.bottom = Math.round(window.innerHeight - r.top + 14)
}

const setOpen = (v: boolean) => {
  open.value = v
  if (v) updatePos()
}
const toggle = () => { setOpen(!open.value) }

const handleUpdatePlaybackRate = (val: number) => {
  window.app_event.setPlaybackRate(Math.round(val) / 100)
}
const setRate = (val: number) => { handleUpdatePlaybackRate(val) }
const onSliderInput = (e: Event) => {
  const v = Number((e.target as HTMLInputElement).value)
  handleUpdatePlaybackRate(v)
}
const onPitchChange = (e: Event) => {
  const enabled = (e.target as HTMLInputElement).checked
  updateSetting({ 'player.preservesPitch': enabled })
}

const onDocPointerDown = (e: PointerEvent) => {
  if (!open.value) return
  const target = e.target as Node | null
  if (!target) return
  const inRoot = rootRef.value ? rootRef.value.contains(target) : false
  const inPop = popRef.value ? popRef.value.contains(target) : false
  if (inRoot || inPop) return
  setOpen(false)
}
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && open.value) {
    e.preventDefault()
    e.stopImmediatePropagation()
    setOpen(false)
  }
}

watch(open, (v) => {
  if (v) {
    document.addEventListener('pointerdown', onDocPointerDown, true)
    window.addEventListener('keydown', onKeydown, true)
    window.addEventListener('resize', updatePos)
  } else {
    document.removeEventListener('pointerdown', onDocPointerDown, true)
    window.removeEventListener('keydown', onKeydown, true)
    window.removeEventListener('resize', updatePos)
  }
}, { immediate: true })

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  window.removeEventListener('keydown', onKeydown, true)
  window.removeEventListener('resize', updatePos)
})
</script>

<style lang="less" module>
.root {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}
.btn {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--color-primary);
  cursor: pointer;
  opacity: .86;
  -webkit-app-region: no-drag;
  transition: opacity .18s ease, transform .18s ease;
  &:hover, &.btnOpen { opacity: 1; transform: scale(1.08); }
}
.rateActive { opacity: 1; }
.icon {
  width: clamp(21px, 1.42vw, 31px);
  height: clamp(21px, 1.42vw, 31px);
  fill: currentColor;
}
.rateDot {
  position: absolute;
  right: 3px;
  bottom: 4px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-primary);
}

.pop {
  position: fixed;
  z-index: 9200;
  background: #fff;
  color: #262026;
  border: 1px solid rgba(0, 0, 0, .08);
  border-radius: 6px;
  box-shadow: 0 16px 42px rgba(20, 8, 18, .24), 0 2px 8px rgba(0, 0, 0, .08);
  padding-bottom: 12px;
  overflow: hidden;
  -webkit-app-region: no-drag;
  user-select: none;
}
.popTopBar {
  height: 3px;
  background: linear-gradient(90deg, #e5007d 0%, #f04e8c 55%, #ff8a3d 100%);
}
.popInfo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 16px 2px;
}
.popControls {
  display: flex;
  align-items: center;
  gap: 12px;
}
.pitchLabel {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: #3d343d;
  cursor: pointer;

  input {
    margin: 0;
    width: 15px;
    height: 15px;
    accent-color: var(--color-primary);
    cursor: pointer;
  }
}
.resetBtn {
  border: 0;
  border-radius: 4px;
  padding: 5px 12px;
  background: rgba(229, 0, 125, .09);
  color: var(--color-primary);
  font-size: 12px;
  cursor: pointer;
  transition: background-color .16s ease;
  &:hover { background: rgba(229, 0, 125, .18); }
}
.range {
  display: block;
  width: calc(100% - 32px);
  margin: 12px 16px 6px;
  height: 4px;
  border-radius: 999px;
  appearance: none;
  -webkit-appearance: none;
  outline: none;
  cursor: pointer;

  &::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 13px;
    height: 13px;
    border-radius: 50%;
    background: #fff;
    border: 2.5px solid var(--color-primary);
    box-shadow: 0 1px 4px rgba(0, 0, 0, .22);
    cursor: pointer;
  }
}
.presets {
  display: flex;
  gap: 6px;
  padding: 8px 16px 0;
}
.presetBtn {
  flex: 1;
  border: 0;
  border-radius: 4px;
  padding: 5px 0;
  background: rgba(229, 0, 125, .07);
  color: #5c515c;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;

  &:hover { background: rgba(229, 0, 125, .15); color: var(--color-primary); }
}
.presetOn, .presetOn:hover {
  background: var(--color-primary);
  color: #fff;
  font-weight: 600;
}

.zune-rate-pop-enter-active, .zune-rate-pop-leave-active { transition: opacity .16s ease, transform .16s ease; }
.zune-rate-pop-enter-from, .zune-rate-pop-leave-to { opacity: 0; transform: translateY(6px); }
</style>
