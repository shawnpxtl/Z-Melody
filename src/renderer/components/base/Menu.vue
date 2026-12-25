<template>
  <teleport to="#root">
    <ul ref="dom_menu" :class="$style.list" :style="menuStyles" role="toolbar" :aria-hidden="!modelValue">
      <li
        v-for="item in menus"
        v-show="!item.hide && (item.action == 'download' ? appSetting['download.enable'] : true)"
        :key="item.action"
        :class="$style.listItem"
        role="tab"
        tabindex="0"
        :aria-label="item[itemName]"
        ignore-tip
        :disabled="item.disabled ? true : null"
        @click="menuClick(item)"
      >
        {{ item[itemName] }}
      </li>
    </ul>
  </teleport>
</template>

<script>
import { computed, watch, onBeforeUnmount } from '@common/utils/vueTools'
import useMenuLocation from '@renderer/utils/compositions/useMenuLocation'
import { appSetting } from '@renderer/store/setting'

// 全局单例：保证同一时间只存在一个打开的右键/下拉菜单
let activeMenuToken = null
let activeMenuClose = null


export default {
  name: 'MenuToolBar',
  props: {
    modelValue: {
      type: Boolean,
      required: true,
    },
    xy: {
      type: Object,
      required: true,
    },
    menus: {
      type: Array,
      default() {
        return []
      },
    },
    itemName: {
      type: String,
      default: 'name',
    },
  },
  emits: ['update:modelValue', 'menu-click'],
  setup(props, { emit }) {
    const visible = computed(() => props.modelValue)
    const location = computed(() => props.xy)

    const onHide = () => {
      emit('update:modelValue', false)
      menuClick(null)
    }

    const { dom_menu, menuStyles } = useMenuLocation({
      visible,
      location,
      onHide,
    })

    const menuClick = (item) => {
      if (item?.disabled) return
      if (item) emit('update:modelValue', false)
      emit('menu-click', item)
    }

    const menuToken = {}
    const closeSelf = () => emit('update:modelValue', false)
    watch(() => props.modelValue, (val) => {
      if (val) {
        const prevClose = activeMenuToken !== menuToken ? activeMenuClose : null
        activeMenuToken = menuToken
        activeMenuClose = closeSelf
        if (prevClose) prevClose()
      } else if (activeMenuToken === menuToken) {
        activeMenuToken = null
        activeMenuClose = null
      }
    }, { immediate: true })

    onBeforeUnmount(() => {
      if (activeMenuToken === menuToken) {
        activeMenuToken = null
        activeMenuClose = null
      }
    })

    return {
      dom_menu,
      menuStyles,
      menuClick,
      appSetting,
    }
  },
}
</script>


<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.list {
  font-family: 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif;
  font-size: 13px;
  position: absolute;
  opacity: 0;
  transform: scale(0);
  transform-origin: 0 0 0;
  transition: .14s ease;
  transition-property: transform, opacity;
  border-radius: 0;
  padding: 6px 0;
  min-width: 164px;
  background-color: #fff;
  border: 1px solid #ebe4eb;
  box-shadow: 0 18px 48px rgba(40, 12, 34, .18), 0 2px 8px rgba(40, 12, 34, .06);
  z-index: 30000;
  overflow: hidden;
  color: #1c181c;
  -webkit-app-region: no-drag;
}
.listItem {
  cursor: pointer;
  min-width: 164px;
  line-height: 34px;
  color: #1c181c;
  padding: 0 18px;
  text-align: left;
  letter-spacing: .02em;
  border-left: 3px solid transparent;
  outline: none;
  transition: background-color .14s ease, color .14s ease, border-color .14s ease;
  box-sizing: border-box;
  user-select: none;
  .mixin-ellipsis-1();

  &:hover {
    background-color: var(--color-primary-alpha-900);
    color: var(--color-primary);
    border-left-color: var(--color-primary);
  }
  &:active {
    background-color: var(--color-primary-alpha-800);
  }

  &[disabled] {
    cursor: default;
    opacity: .38;
    color: #6f6970;
    &:hover {
      background-color: transparent !important;
      border-left-color: transparent !important;
      color: #6f6970;
    }
  }
}

</style>
