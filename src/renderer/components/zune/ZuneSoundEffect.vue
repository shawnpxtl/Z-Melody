<!-- eslint-disable -->
<template>
  <button
    type="button"
    ignore-tip
    :class="$style.fxTrigger"
    :style="{ opacity: ready ? 1 : 0, transform: shiftY ? 'translateY(' + shiftY + 'px)' : 'none' }"
    aria-label="音效设置"
    title="音效设置"
    :aria-expanded="open"
    data-control="open-sound-effect"
    @click.stop="openModal"
  >
    <zune-icon name="sliders" :size="triggerIconSize" :stroke-width="1.75" />
  </button>

  <teleport to="#root">
    <transition name="zune-fx-fade">
      <div v-if="open" :class="$style.backdrop" data-overlay="zune-sound-effect" ignore-tip @mousedown.self="closeModal">
        <section :class="$style.card" role="dialog" aria-modal="true" aria-label="音效设置" @mousedown.stop>
          <div :class="$style.topAccent" />
          <header :class="$style.cardHeader">
            <div>
              <h2 :class="$style.cardTitle">音效设置</h2>
              <p :class="$style.cardSub">环境混响 · 均衡器 · 音调升降 · 3D 环绕</p>
            </div>
            <button type="button" ignore-tip :class="$style.closeBtn" aria-label="关闭音效设置" title="关闭" @click="closeModal">
              <zune-icon name="close" :size="18" :stroke-width="1.8" />
            </button>
          </header>
          <div :class="[$style.body, 'scroll']">
            <div :class="$style.col">
              <AudioConvolution />
              <PitchShifter />
              <AudioPanner />
            </div>
            <div :class="$style.col">
              <BiquadFilter />
            </div>
          </div>
          <footer :class="$style.cardFooter">
            <span :class="$style.footerTip">{{ footerTip }}</span>
            <button type="button" ignore-tip :class="$style.doneBtn" data-control="close-sound-effect" @click="closeModal">完成</button>
          </footer>
        </section>
      </div>
    </transition>
  </teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from '@common/utils/vueTools'
import ZuneIcon from './ZuneIcon.vue'
import AudioConvolution from '@renderer/components/common/SoundEffectBtn/AudioConvolution.vue'
import BiquadFilter from '@renderer/components/common/SoundEffectBtn/BiquadFilter.vue'
import PitchShifter from '@renderer/components/common/SoundEffectBtn/PitchShifter.vue'
import AudioPanner from '@renderer/components/common/SoundEffectBtn/AudioPanner.vue'
import { appSetting } from '@renderer/store/setting'
import { isShowPlayerDetail } from '@renderer/store/player/state'

defineProps({
  shiftY: { type: Number, default: 0 },
  ready: { type: Boolean, default: false },
})

// 与旁边的动态歌词入口图标（kineticIconSize）完全一致的字号与描边规格
const triggerIconSize = 'clamp(17px, 1.25vw, 24px)'

const open = ref(false)
const openModal = () => { open.value = true }
const closeModal = () => { open.value = false }

const footerTip = computed(() => {
  if (appSetting['player.mediaDeviceId'] !== 'default') return window.i18n.t('player__sound_effect_features_tip')
  return '实时作用于当前播放音频 · 右键点击自定义预设可删除'
})

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && open.value) {
    e.preventDefault()
    e.stopImmediatePropagation()
    closeModal()
  }
}

watch(open, (v) => {
  if (v) window.addEventListener('keydown', onKeydown, true)
  else window.removeEventListener('keydown', onKeydown, true)
})
watch(isShowPlayerDetail, (show) => { if (!show && open.value) closeModal() })

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true)
})
</script>

<style lang="less" module>
.fxTrigger {
  position: absolute;
  left: calc(clamp(32px, 3.2vw, 72px) + clamp(36px, 2.6vw, 50px) + 12px);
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
  -webkit-app-region: no-drag;
  box-shadow: 0 4px 16px rgba(0, 0, 0, .28);
  transition: background-color .18s ease, border-color .18s ease, color .18s ease, opacity .2s ease;

  &:hover { background: var(--color-primary-alpha-600); border-color: #fff; }
}
.triggerSvg {
  width: clamp(19px, 1.4vw, 27px);
  height: clamp(19px, 1.4vw, 27px);
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
}

.backdrop {
  position: fixed;
  inset: 0;
  z-index: 9000;
  background: rgba(10, 6, 12, .48);
  display: flex;
  align-items: center;
  justify-content: center;
  -webkit-app-region: no-drag;
  user-select: none;
}
.card {
  /* 让内部 LX 控件统一走 Zune 粉色系与白色背景，SliderBar 的填充色亦取该变量 */
  --color-button-font: var(--color-primary);
  --color-button-background: rgba(229, 0, 125, .08);
  --color-button-background-hover: rgba(229, 0, 125, .17);
  --color-button-background-active: rgba(229, 0, 125, .26);
  --color-font-label: rgba(40, 25, 40, .45);
  position: relative;
  width: min(1080px, 92vw);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #262026;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 28px 80px rgba(0, 0, 0, .46), 0 0 0 1px rgba(0, 0, 0, .06);
}
.topAccent {
  flex: none;
  height: 4px;
  background: linear-gradient(90deg, #e5007d 0%, #f04e8c 48%, #ff8a3d 100%);
}
.cardHeader {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px 12px;
  border-bottom: 1px solid rgba(0, 0, 0, .07);
}
.cardTitle {
  margin: 0;
  font-size: 22px;
  font-weight: 400;
  letter-spacing: .03em;
  color: #211921;
}
.cardSub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #968d96;
  letter-spacing: .04em;
}
.closeBtn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #7d737d;
  cursor: pointer;
  transition: background-color .16s ease, color .16s ease;
  &:hover { background: rgba(229, 0, 125, .1); color: #e5007d; }
}

.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  align-items: flex-start;
  gap: 26px;
  padding: 16px 24px 20px;
  color: #2b242b;
}
.col {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
  & + & { border-left: 1px solid rgba(0, 0, 0, .08); padding-left: 26px; }

  /* Zune 化分组标题与控件排版 */
  :global(.player__sound_effect_title) {
    color: #211921;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: .03em;
    margin: 0 0 10px;
    padding-bottom: 8px;
    border-bottom: 2px solid rgba(229, 0, 125, .16);
    position: relative;
    &:after {
      content: '';
      position: absolute;
      left: 0;
      bottom: -2px;
      width: 34px;
      height: 2px;
      background: #e5007d;
    }
    h3 { margin: 0; font-size: 15px; font-weight: 600; }
  }

  :deep(h4) { margin: 14px 0 8px; font-size: 13px; color: #554b55; font-weight: 600; }

  :deep(label) { color: #3b333b; font-size: 13px; }
  :deep(button) { border-radius: 4px; font-family: inherit; }
  :deep(.sliderContent) { opacity: 1; }
  :deep(.slider) { background: rgba(229, 0, 125, .15); }
  :deep(.sliderBar) { background: var(--color-primary); }
  :deep(.label), :deep(.value) { color: #4a414a; }
}

.cardFooter {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 24px;
  background: #fbf9fb;
  border-top: 1px solid rgba(0, 0, 0, .07);
}
.footerTip { font-size: 12px; color: #8c838c; }
.doneBtn {
  flex: none;
  border: 0;
  border-radius: 999px;
  padding: 7px 22px;
  background: #e5007d;
  color: #fff;
  font-size: 13px;
  cursor: pointer;
  transition: background-color .16s ease, transform .16s ease;
  &:hover { background: #c9006e; transform: translateY(-1px); }
}

.zune-fx-fade-enter-active, .zune-fx-fade-leave-active { transition: opacity .2s ease; }
.zune-fx-fade-enter-from, .zune-fx-fade-leave-to { opacity: 0; }

@media (max-width: 1100px) {
  .fxTrigger { left: calc(28px + clamp(36px, 2.6vw, 50px) + 12px); }
}
@media (max-width: 760px) {
  .fxTrigger { left: calc(20px + clamp(36px, 2.6vw, 50px) + 12px); }
  .body { flex-direction: column; }
  .col { width: 100%; flex: none; }
  .col + .col { border-left: 0; padding-left: 0; border-top: 1px solid rgba(0, 0, 0, .08); padding-top: 14px; }
}
</style>
