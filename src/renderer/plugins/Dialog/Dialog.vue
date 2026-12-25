<template>
  <Modal :show="visible" :close-btn="false" :teleport="teleport" @close="handleCancel" @after-leave="afterLeave">
    <!-- 🌟 html 模式：渲染消息中的 HTML 标签（仅用于软件内部写死的可信文案，如加粗警示） -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <main v-if="html" class="scroll" :class="[$style.main, { 'select': selection }]" v-html="message" />
    <main v-else class="scroll" :class="[$style.main, { 'select': selection }]">{{ message }}</main>
    <footer :class="$style.footer">
      <Btn v-if="showCancel" :class="[$style.btn, $style.cancelBtn]" @click="handleCancel">{{ cancelBtnText }}</Btn>
      <Btn :class="[$style.btn, $style.confirmBtn]" @click="handleComfirm">{{ confirmBtnText }}</Btn>
    </footer>
  </Modal>
</template>

<script>
import Modal from '@renderer/components/material/Modal.vue'
import Btn from '@renderer/components/base/Btn.vue'
import { useI18n } from '@renderer/plugins/i18n'
import { computed } from '@common/utils/vueTools'
export default {
  components: {
    Modal,
    Btn,
  },
  props: {
    afterLeave: {
      type: Function,
      default: () => {},
    },
  },
  setup() {
    const t = useI18n()

    const defaultBtnTexts = computed(() => {
      return {
        confirm: t('confirm_button_text'),
        cancel: t('cancel_button_text'),
      }
    })

    return {
      defaultBtnTexts,
    }
  },
  data() {
    return {
      visible: false,
      message: '',
      showCancel: false,
      cancelButtonText: '',
      confirmButtonText: '',
      teleport: '#root',
      selection: false,
      html: false,
    }
  },
  computed: {
    cancelBtnText() {
      return this.cancelButtonText || this.defaultBtnTexts.cancel
    },
    confirmBtnText() {
      return this.confirmButtonText || this.defaultBtnTexts.confirm
    },
  },
  beforeUnmount() {
    const el = this.$el
    el.parentNode.removeChild(el)
  },
  methods: {
    handleCancel() {
    },
    handleComfirm() {
    },
  },
}
</script>

<style lang="less" module>

.main {
  flex: auto;
  min-height: 40px;
  padding: 24px 26px 0;
  font-size: 14px;
  // max-width: 320px;
  min-width: 260px;
  max-width: 480px;
  line-height: 1.6;
  color: #1c181c;
  white-space: pre-line;
}

.footer {
  flex: none;
  padding: 22px 26px 24px;
  display: flex;
  flex-flow: row nowrap;
  justify-content: flex-end;
  gap: 12px;
}
.btn {
  min-width: 96px;
  height: 36px;
  padding: 0 18px;
  font-size: 14px;
  border-radius: 0;
}
.cancelBtn {
  background-color: #fff;
  color: #4b444c;
  border: 1px solid #d8d1d8;
  &:hover { background-color: #faf7fa; border-color: #c4bcc4; }
}
.confirmBtn {
  background-color: var(--color-primary);
  color: #fff;
  border: 1px solid var(--color-primary);
  &:hover { background-color: var(--color-primary-dark-100); border-color: var(--color-primary-dark-100); }
}
</style>
