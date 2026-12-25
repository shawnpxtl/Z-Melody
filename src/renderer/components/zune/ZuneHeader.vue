<!-- eslint-disable -->
<template>
  <header :class="[$style.header, { [$style.dark]: isDark, [$style.collection]: isCollectionScope }]">
    <div :class="$style.dragStrip" aria-hidden="true" @pointerdown="onDragStripDown" @dblclick="onDragStripDblClick" />
    <div :class="[$style.flavour, { [$style.flavourWarmTail]: isZunePinkTheme }]" aria-hidden="true" />
    <button type="button" ignore-tip :class="$style.back" aria-label="返回" title="返回" @click="goBack">
      <zune-icon name="back" :size="backIcon" :stroke-width="2.3" />
    </button>

    <nav :class="$style.wordmark">
      <button type="button" :class="[$style.brand, $style.quickplay, { [$style.activeBrand]: isQuickplay }]" @click="go('/songList/list')">quickplay</button>
      <button type="button" :class="[$style.brand, $style.collectionBrand, { [$style.activeBrand]: isCollectionScope }]" @click="go('/collection')">收藏</button>
      <button type="button" :class="[$style.brand, $style.collectionBrand, { [$style.activeBrand]: isMarket }]" @click="go('/songList/square')">卖场</button>
      <button v-if="appSetting['blive.enable']" type="button" :class="[$style.brand, $style.collectionBrand, { [$style.activeBrand]: isLive }]" @click="go('/blive')">Live</button>
    </nav>

    <!-- 收藏页：分类标签放在左侧副导航（与「音乐」一行对齐），不放最右 -->
    <template v-if="isCollectionPage">
      <nav :class="$style.subnav">
        <button
          v-for="tab in collectionPivots"
          :key="tab.id"
          type="button"
          :class="[$style.subTab, { [$style.activeSub]: tab.id === collectionTab }]"
          :aria-pressed="tab.id === collectionTab"
          @click="handleCollectionPivot(tab.id)"
        >{{ tab.label }}</button>
      </nav>
      <!-- 歌单页：三个列表管理按钮放在右侧列表头上方的空白处，与左侧「艺术家…」副导航严格水平平齐 -->
      <div v-if="collectionTab === 'songlist'" :class="$style.listToolsBar">
        <button
          v-for="tool in listTools" :key="tool.key" type="button"
          ignore-tip
          :class="[$style.listToolBtn]" :title="tool.label" :aria-label="tool.label"
          @click="openListTool(tool.key)"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" :class="$style.listToolSvg" aria-hidden="true">
            <path v-for="(d, i) in tool.paths" :key="i" :d="d" />
          </svg>
        </button>
      </div>
    </template>
    <!-- 搜索页：左侧源标签（小蜗音乐…），最右侧同排同字号放「歌曲 歌单 专辑 歌手」 -->
    <template v-else-if="isSearchPage">
      <nav :class="$style.subnav">
        <button
          v-for="tab in sourceTabs"
          :key="tab.id"
          type="button"
          :class="[$style.subTab, { [$style.activeSub]: tab.id === activeSource }]"
          :aria-pressed="tab.id === activeSource"
          @click="selectSource(tab.id)"
        >{{ tab.label }}</button>
      </nav>
      <nav :class="$style.searchTypeNav" aria-label="搜索类型">
        <button
          v-for="tab in searchTypeTabs"
          :key="tab.id"
          type="button"
          :class="[$style.subTab, { [$style.activeSub]: tab.id === activeSearchType }]"
          :aria-pressed="tab.id === activeSearchType"
          @click="handleTypeChange(tab.id)"
        >{{ tab.label }}</button>
      </nav>
    </template>
    <nav v-else-if="isMarket" :class="[$style.subnav, $style.marketNav]">
      <zune-market-bar />
    </nav>

    <div :class="$style.utilities">
      <button type="button" @click="go('/setting')">设置</button>
      <span aria-hidden="true">|</span>
      <button type="button" @click="showHelp = true">帮助</button>
    </div>

    <form v-if="isCollectionScope" :class="$style.searchForm" role="search" @submit.prevent="submitSearch">
      <input
        ref="inputRef"
        v-model="keyword"
        type="search"
        name="q"
        autocomplete="off"
        spellcheck="false"
        placeholder="搜索"
        aria-label="搜索音乐"
        @input="handleInput"
      >
      <button type="submit" ignore-tip :class="$style.searchGo" aria-label="搜索" title="搜索">
        <zune-icon name="search" :size="searchIcon" :stroke-width="1.8" />
      </button>
    </form>

    <div :class="$style.windowControls">
      <button type="button" ignore-tip :class="$style.miniTrigger" aria-label="Mini Player" @click="enterMiniPlayer">
        <svg viewBox="0 0 24 24" :width="miniWinIcon" :height="miniWinIcon" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
          <rect x="3" y="4.5" width="11.5" height="9.5" fill="none" />
          <path d="M8 17.5H18.5V8" />
        </svg>
      </button>
      <button type="button" ignore-tip aria-label="最小化" title="最小化" @click="minimize"><zune-icon name="minimize" :size="windowIcon" :stroke-width="1.6" /></button>
      <button type="button" ignore-tip :aria-label="isWindowMaximized ? '还原' : '最大化'" :title="isWindowMaximized ? '还原' : '最大化'" @click="maximize"><zune-icon :name="isWindowMaximized ? 'restore' : 'maximize'" :size="windowIcon" :stroke-width="1.55" /></button>
      <button type="button" ignore-tip :class="$style.windowClose" aria-label="关闭" title="关闭" @click="close"><zune-icon name="close" :size="windowIcon" :stroke-width="1.55" /></button>
    </div>

    <transition name="zune-help">
      <div v-if="showHelp" :class="$style.helpPanel" role="dialog" aria-label="帮助">
        <div :class="$style.helpOrb"><zune-icon name="spark" :size="34" :stroke-width="1.4" /></div>
        <div>
          <h2>Zune</h2>
          <p>音乐来自 LX Music。输入关键词即可搜索；单击歌曲播放，双击专辑卡片开始播放整张专辑。底部光带会跟随正在播放的音乐实时起伏。</p>
          <p :class="$style.helpHint"><kbd>空格</kbd> 播放 / 暂停　<kbd>←</kbd> <kbd>→</kbd> 跳转进度　<kbd>Esc</kbd> 返回</p>
        </div>
        <button type="button" ignore-tip :class="$style.helpClose" aria-label="关闭帮助" @click="showHelp = false"><zune-icon name="close" :size="18" :stroke-width="1.8" /></button>
      </div>
    </transition>
    <transition name="zune-toast">
      <div v-if="toast" :class="$style.toast" role="status">{{ toast }}</div>
    </transition>
  </header>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, onBeforeUnmount, onMounted, ref, watch } from '@common/utils/vueTools'
import { useRoute, useRouter } from '@common/utils/vueRouter'
import ZuneIcon from './ZuneIcon.vue'
import ZuneMarketBar from './ZuneMarketBar.vue'
import { collectionPivots, collectionTab, playlistModal, type CollectionPivotId, type PlaylistModalKind } from './collectionTabs'
import { searchText } from '@renderer/store/search/state'
import { setSearchText } from '@renderer/store/search/action'
import { sources as searchSources } from '@renderer/store/search/music'
import { sourceNames } from '@renderer/store'
import { appSetting } from '@renderer/store/setting'
import { bliveState } from '@renderer/store/blive/state'
import { minWindow, maxWindow, closeWindow } from '@renderer/utils/ipc'
import { rendererSend } from '@common/rendererIpc'
import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'
import { setMiniPlayerMode } from './miniPlayer'
import { isWindowMaximized, syncWindowMaximized } from './windowState'

const route = useRoute()
const router = useRouter()
const showHelp = ref(false)
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | null = null

const isQuickplay = computed(() => route.path === '/songList/list')
const isCollectionPage = computed(() => route.path === '/collection')
const isSearchPage = computed(() => route.path === '/search')
const isCollectionScope = computed(() => isCollectionPage.value || isSearchPage.value)
const isMarket = computed(() => route.path === '/songList/square' || route.path === '/download' || route.path === '/leaderboard' || route.path.startsWith('/songList/detail'))
const isLive = computed(() => route.path === '/blive')
const isDark = computed(() => isQuickplay.value)
const isZunePinkTheme = computed(() => (appSetting['theme.id'] || 'zune_pink') === 'zune_pink')
const subTabs = ['音乐', '视频', '图片', '播客']

// 收藏页分类标签：「播放列表」切换为内置歌单页，不再跳转 Quickplay
const handleCollectionPivot = (id: CollectionPivotId) => {
  collectionTab.value = id
}

// 统一 24x24 画布与 1.8 描边宽度，三个图标外接框均约 17px，视觉大小严格一致
const listTools: Array<{ key: PlaylistModalKind, label: string, paths: string[] }> = [
  {
    key: 'sync',
    label: '歌单同步',
    paths: ['M12 3.5v11.5', 'm7.8 11 4.2 4.2 4.2-4.2', 'M4 15.5v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3'],
  },
  {
    key: 'new',
    label: '新建列表',
    paths: ['M3.5 5.5h12', 'M3.5 12h8', 'M3.5 18.5h7', 'M18 14.5v6', 'M15 17.5h6'],
  },
  {
    key: 'update',
    label: '列表更新管理',
    paths: [
      'M20.2 11.2a8.2 8.2 0 0 0-14.4-4.8L4 8.2', 'M4 4.5v3.7h3.7',
      'M3.8 12.8a8.2 8.2 0 0 0 14.4 4.8L20 15.8', 'M20 19.5v-3.7h-3.7',
    ],
  },
]
const openListTool = (key: PlaylistModalKind) => { playlistModal.value = key }

// 搜索页：左侧源标签 + 最右侧类型标签（与源标签同一行同一样式）
const activeSource = computed(() => (typeof route.query.source === 'string' && route.query.source) || 'wy')
const isMfMode = computed(() => appSetting['blive.mode'] == 'mf' && bliveState.mfPlugins.length > 0)
const mfSourceList = computed(() => bliveState.mfPlugins
  .filter(p => !p.supports || p.supports.search)
  .map(p => ({ id: `mf__${p.platform}`, label: p.platform })))
const sourceTabs = computed(() => {
  if (isMfMode.value) return mfSourceList.value
  return searchSources.map(id => ({ id, label: sourceNames.value[id] }))
})
const isMfSourceActive = computed(() => isMfMode.value || activeSource.value.startsWith('mf__'))
const activeSearchType = computed(() => {
  const t = typeof route.query.type === 'string' ? route.query.type : 'music'
  if (isMfSourceActive.value && t === 'songlist') return 'music'
  return t
})
const searchTypeTabs = computed(() => {
  const list = [{ id: 'music', label: window.i18n.t('search__type_music') }]
  if (!isMfSourceActive.value) list.push({ id: 'songlist', label: window.i18n.t('search__type_songlist') })
  list.push({ id: 'album', label: window.i18n.t('search__type_album') }, { id: 'artist', label: window.i18n.t('search__type_artist') })
  return list
})
const handleTypeChange = (type: string) => {
  if (type === activeSearchType.value) return
  void router.replace({
    path: '/search',
    query: {
      ...route.query,
      lookup: undefined,
      albumId: undefined,
      type,
      page: 1,
    },
  })
}
const selectSource = (id: string) => {
  if (id === activeSource.value) return
  void router.replace({
    path: '/search',
    query: {
      ...route.query,
      lookup: undefined,
      albumId: undefined,
      source: id,
      page: 1,
    },
  })
}
const backIcon = 'clamp(15px, 1.04vw, 25px)'
const searchIcon = 'clamp(17px, 1.12vw, 27px)'
const windowIcon = 'clamp(12px, .78vw, 19px)'
const miniWinIcon = 'clamp(15px, 1.05vw, 25px)'
const enterMiniPlayer = () => { void setMiniPlayerMode(true) }

const go = (path: string) => {
  showHelp.value = false
  if (route.path !== path) void router.push(path)
}
const goBack = () => {
  showHelp.value = false
  if (window.history.length > 1) router.back()
  else void router.push('/search')
}
const minimize = () => { void minWindow() }
const maximize = () => { void maxWindow() }
const close = () => { closeWindow() }
const showToast = (text: string) => {
  toast.value = text
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 2600)
}
const notifyUnavailable = (name: string) => {
  showToast(`${name}频道在 Zune 原版中可用，LX Music 仅保留音乐收藏`)
}
const onGlobalToast = (e: Event) => {
  const msg = (e as CustomEvent<string>).detail
  if (msg) showToast(String(msg))
}
let stripDrag: { id: number, startX: number, startY: number, lastX: number, lastY: number, winX: number, winY: number, ready: boolean, raf: boolean, moved: boolean, el: HTMLElement } | null = null
const stripMoveApply = () => {
  if (!stripDrag) return
  stripDrag.raf = false
  if (!stripDrag.ready || !stripDrag.moved) return
  const nx = Math.round(stripDrag.winX + (stripDrag.lastX - stripDrag.startX))
  const ny = Math.round(stripDrag.winY + (stripDrag.lastY - stripDrag.startY))
  rendererSend(WIN_MAIN_RENDERER_EVENT_NAME.set_window_size, { x: nx, y: ny })
}
const onStripMove = (e: PointerEvent) => {
  if (!stripDrag || e.pointerId !== stripDrag.id) return
  stripDrag.lastX = e.screenX
  stripDrag.lastY = e.screenY
  if (!stripDrag.moved && Math.hypot(e.screenX - stripDrag.startX, e.screenY - stripDrag.startY) > 3) {
    stripDrag.moved = true
    if (isWindowMaximized.value) {
      maxWindow()
      setTimeout(() => {
        if (!stripDrag) return
        stripDrag.winX = window.screenX
        stripDrag.winY = window.screenY
        stripDrag.startX = stripDrag.lastX
        stripDrag.startY = stripDrag.lastY
        stripDrag.ready = true
      }, 160)
    }
  }
  if (!stripDrag.raf) {
    stripDrag.raf = true
    requestAnimationFrame(stripMoveApply)
  }
}
const endStripDrag = () => {
  if (!stripDrag) return
  try { stripDrag.el?.releasePointerCapture(stripDrag.id) } catch (_) {}
  stripDrag = null
  window.removeEventListener('pointermove', onStripMove, true)
  window.removeEventListener('pointerup', endStripDrag, true)
  window.removeEventListener('pointercancel', endStripDrag, true)
  window.removeEventListener('blur', endStripDrag)
}
const onDragStripDown = (e: PointerEvent) => {
  if (e.button !== 0) return
  if (e.target && (e.target as HTMLElement).closest('button, a, input')) return
  e.preventDefault()
  const el = e.currentTarget as HTMLElement
  stripDrag = { id: e.pointerId, startX: e.screenX, startY: e.screenY, lastX: e.screenX, lastY: e.screenY, winX: window.screenX, winY: window.screenY, ready: !isWindowMaximized.value, raf: false, moved: false, el }
  try { el.setPointerCapture(e.pointerId) } catch (_) {}
  window.addEventListener('pointermove', onStripMove, true)
  window.addEventListener('pointerup', endStripDrag, true)
  window.addEventListener('pointercancel', endStripDrag, true)
  window.addEventListener('blur', endStripDrag)
}
const onDragStripDblClick = (e: MouseEvent) => {
  if (e.target && (e.target as HTMLElement).closest('button, a, input')) return
  e.preventDefault()
  maxWindow()
}
onMounted(() => {
  void syncWindowMaximized()
  window.addEventListener('zune-toast', onGlobalToast)
})
onBeforeUnmount(() => {
  endStripDrag()
  window.removeEventListener('zune-toast', onGlobalToast)
  if (toastTimer) clearTimeout(toastTimer)
})

// Search is live (debounced) for the Zune collection feel, while Enter submits
// immediately. The LX search store stays authoritative so keyboard shortcuts
// and the rest of LX continue to work.
const keyword = ref(searchText.value || '')
let inputTimer: ReturnType<typeof setTimeout> | null = null
const performSearch = () => {
  const value = keyword.value.trim()
  setSearchText(value)
  if (route.path === '/search') {
    const query = { ...route.query, text: value, page: 1 }
    if ((route.query.text ?? '') !== value || route.query.page != null) void router.replace({ path: '/search', query })
  } else {
    void router.push({ path: '/search', query: { text: value } })
  }
}
const handleInput = () => {
  if (inputTimer) clearTimeout(inputTimer)
  inputTimer = setTimeout(performSearch, 360)
}
const submitSearch = () => {
  if (inputTimer) clearTimeout(inputTimer)
  performSearch()
  const input = document.querySelector<HTMLInputElement>('header input[type="search"]')
  input?.blur()
}
watch(searchText, value => { if (value !== keyword.value) keyword.value = value ?? '' })
watch(() => route.query.text, value => {
  const next = typeof value === 'string' ? value : ''
  if (next !== keyword.value) keyword.value = next
})
watch(() => route.path, () => { showHelp.value = false })
const onKeydown = (e: KeyboardEvent) => { if (e.key === 'Escape') showHelp.value = false }
onMounted(() => { window.addEventListener('keydown', onKeydown) })
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (inputTimer) clearTimeout(inputTimer)
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<style module lang="less">
.header {
  --zh-strong: #1a171a;
  --zh-muted: #969296;
  --zh-faint: #b3b0b4;
  --zh-line: #9d9a9e;
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: var(--zune-header-height, clamp(146px, 12.15vw, 292px));
  z-index: 35;
  color: var(--zh-muted);
  font-family: 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif;
  pointer-events: none;
  -webkit-app-region: no-drag;
  user-select: none;
  transition: color .4s ease;
  &, * { box-sizing: border-box; }
  button, input { font: inherit; }
}
.dragStrip {
  position: absolute;
  top: 0; left: 0; right: clamp(160px, 11.5vw, 250px);
  height: clamp(42px, 2.8vw, 60px);
  -webkit-app-region: no-drag;
  pointer-events: auto;
  cursor: default;
}
.dark {
  --zh-strong: #f4f1f4;
  --zh-muted: #968e96;
  --zh-faint: #6e666f;
  --zh-line: #8f888f;
}
.flavour {
  position: absolute;
  /* Top aligns with the back arrow's top; bottom stops above both the settings
     sidebar's first item (top: clamp(90px, 7vw, 130px)) and sub-nav (102px+),
     so it never overlaps the active pink band below. */
  top: clamp(23px, 1.84vw, 45px);
  left: 0;
  width: clamp(22px, 1.28vw, 31px);
  height: calc(clamp(90px, 7vw, 130px) - clamp(23px, 1.84vw, 45px) - 6px);
  /* Non-pink themes use analogous theme shades so there is no mismatched orange tail. */
  background: linear-gradient(180deg, var(--color-primary) 0%, var(--color-primary-light-100) 62%, var(--color-primary-light-200) 100%);
  pointer-events: none;
}
.flavour.flavourWarmTail {
  background: linear-gradient(180deg, var(--color-primary) 0%, var(--color-primary) 32%, var(--color-primary-light-100) 64%, #ff7c28 100%);
}
.back {
  position: absolute;
  left: clamp(45px, 3.02vw, 74px);
  top: clamp(23px, 1.84vw, 45px);
  width: clamp(31px, 2.02vw, 48px);
  height: clamp(31px, 2.02vw, 48px);
  padding: 0;
  border-radius: 50%;
  border: clamp(1.3px, .1vw, 2px) solid var(--zh-muted);
  background: transparent;
  color: var(--zh-muted);
  display: flex; align-items: center; justify-content: center;
  pointer-events: auto;
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: color .18s ease, border-color .18s ease, transform .18s ease, background-color .18s ease;
  &:hover { color: var(--color-primary); border-color: var(--color-primary); background: var(--color-primary-alpha-900); transform: scale(1.04); }
}
.wordmark {
  position: absolute;
  left: clamp(50px, 3.2vw, 77px);
  top: clamp(51px, 3.68vw, 89px);
  display: flex;
  align-items: baseline;
  gap: clamp(13px, 1.26vw, 30px);
  white-space: nowrap;
  line-height: 1;
}
.brand {
  pointer-events: auto;
  cursor: pointer;
  -webkit-app-region: no-drag;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--zh-faint);
  transition: color .22s ease;
  &:hover { color: var(--color-primary); }
}
.quickplay {
  font-family: 'Segoe UI Variable Display', 'Segoe UI', 'Microsoft YaHei UI', sans-serif;
  font-size: clamp(25px, 1.9vw, 46px);
  font-weight: 300;
  letter-spacing: .012em;
}
.collectionBrand {
  font-family: 'Microsoft YaHei UI', 'Microsoft YaHei', 'Segoe UI', sans-serif;
  font-size: clamp(25px, 1.84vw, 45px);
  font-weight: 300;
  letter-spacing: .035em;
}
.activeBrand { color: var(--color-primary); }
.collectionBrand.activeBrand { font-weight: 650; }
.subnav {
  position: absolute;
  top: clamp(102px, 7.03vw, 170px);
  left: clamp(52px, 3.34vw, 81px);
  display: flex;
  align-items: flex-start;
  gap: clamp(12px, 1.05vw, 26px);
  font-size: 16px;
  line-height: 1;
}
.marketNav {
  top: clamp(102px, 7.03vw, 170px);
  right: clamp(39px, 3.35vw, 80px);
}
.searchTypeNav {
  position: absolute;
  top: clamp(102px, 7.03vw, 170px);
  right: clamp(39px, 3.35vw, 80px);
  display: flex;
  align-items: flex-start;
  gap: clamp(12px, 1.05vw, 26px);
  line-height: 1;
}
.subTab {
  border: 0; background: transparent; padding: 0; cursor: pointer; color: var(--zh-muted);
  font-family: 'Microsoft YaHei UI', 'Microsoft YaHei', 'Segoe UI', sans-serif;
  font-size: clamp(12px, .8vw, 19px);
  font-weight: 400;
  letter-spacing: .06em;
  pointer-events: auto; -webkit-app-region: no-drag;
  white-space: nowrap;
  transition: color .18s ease;
  &:hover { color: var(--color-primary); }
}
.subTab.activeSub, .subTab.activeSub:hover { color: #1a1a1a; font-weight: 700; }
.listToolsBar {
  position: absolute;
  top: clamp(102px, 7.03vw, 170px);
  right: clamp(34px, 3.1vw, 74px);
  height: clamp(12px, .8vw, 19px);
  display: flex;
  align-items: center;
  gap: clamp(10px, .85vw, 20px);
  pointer-events: auto;
  -webkit-app-region: no-drag;
  z-index: 10;
}
.listToolBtn {
  width: clamp(20px, 1.35vw, 28px);
  height: clamp(20px, 1.35vw, 28px);
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--zh-muted, #969296);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  transition: color .18s ease, transform .18s ease;
  &:hover { color: var(--zh-strong, #1a171a); transform: translateY(-1px); }
  &:active { color: var(--color-primary); }
}
.listToolSvg {
  width: 100%;
  height: 100%;
  display: block;
}
.utilities {
  position: absolute;
  top: clamp(10px, .78vw, 19px);
  right: clamp(110px, 26.9vw, 648px);
  display: flex;
  align-items: center;
  gap: clamp(5px, .48vw, 12px);
  font-family: 'Microsoft YaHei UI', 'Microsoft YaHei', 'Segoe UI', sans-serif;
  font-size: clamp(12px, .78vw, 19px);
  font-weight: 400;
  color: var(--zh-muted);
  letter-spacing: .035em;
  white-space: nowrap;
  button {
    pointer-events: auto; -webkit-app-region: no-drag; cursor: pointer; border: 0; padding: 0; background: transparent; color: inherit;
    transition: color .18s ease;
    &:hover { color: var(--color-primary); }
  }
  span { opacity: .72; font-weight: 300; }
}
.searchForm {
  position: absolute;
  top: clamp(55px, 4.68vw, 112px);
  right: clamp(39px, 3.35vw, 80px);
  width: clamp(215px, 18.42vw, 441px);
  height: clamp(28px, 1.72vw, 42px);
  border: 1px solid #a9a7a9;
  background: rgba(255, 255, 255, .45);
  display: flex;
  align-items: center;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  transition: border-color .2s ease, box-shadow .2s ease;
  input {
    flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; padding: 0 clamp(8px, .65vw, 16px) 0 clamp(10px, .78vw, 19px);
    color: #626064; font-family: 'Microsoft YaHei UI', 'Microsoft YaHei', 'Segoe UI', sans-serif; font-size: clamp(13px, .82vw, 20px); font-weight: 300;
    letter-spacing: .03em;
    appearance: none;
    &::-webkit-search-cancel-button { display: none; }
    &::placeholder { color: #8f8d90; opacity: 1; }
    &::selection { color: #20161b; background: rgba(255, 65, 145, .22); }
  }
  &:focus-within { border-color: var(--color-primary); box-shadow: 0 0 0 2px var(--color-primary-alpha-900); }
}
.searchGo {
  flex: none; width: clamp(30px, 2vw, 46px); height: 100%; display: flex; align-items: center; justify-content: center; border: 0; padding: 0; background: transparent; cursor: pointer; color: var(--color-primary);
  transition: color .18s ease;
  &:hover { color: var(--color-primary); }
}
.windowControls {
  position: absolute;
  top: clamp(7px, .55vw, 13px);
  right: clamp(7px, .5vw, 12px);
  display: flex;
  align-items: center;
  gap: clamp(1px, .08vw, 2px);
  color: var(--zh-muted);
  button {
    -webkit-app-region: no-drag; pointer-events: auto; width: clamp(23px, 1.64vw, 40px); height: clamp(20px, 1.35vw, 33px);
    display: flex; align-items: center; justify-content: center; border: 0; padding: 0; background: transparent; color: inherit; cursor: pointer;
    transition: color .16s ease, background-color .16s ease;
    &:hover { color: var(--zh-strong); background: rgba(128, 128, 128, .12); }
  }
  .windowClose:hover { color: #fff; background: var(--color-primary); }
}
.helpPanel {
  position: absolute; top: clamp(36px, 2.55vw, 62px); right: clamp(18px, 1.6vw, 38px); width: min(490px, 72vw);
  z-index: 120;
  padding: clamp(18px, 1.3vw, 30px) clamp(20px, 1.5vw, 36px);
  background: rgba(25, 12, 23, .97); border: 1px solid rgba(255, 255, 255, .12);
  box-shadow: 0 20px 60px rgba(0, 0, 0, .38), 0 0 0 1px rgba(255, 45, 138, .18) inset;
  color: #eee9ed; pointer-events: auto; -webkit-app-region: no-drag; display: flex; gap: 18px; align-items: flex-start;
  h2 { margin: 0 0 9px; font-size: 22px; font-weight: 300; letter-spacing: .03em; color: #fff; }
  p { margin: 0 0 10px; font-size: 14px; line-height: 1.8; color: #c7bec5; font-weight: 300; }
  .helpHint { margin: 14px 0 0; color: #9b929a; font-size: 12px; }
  kbd { font: inherit; border: 1px solid #554954; border-radius: 3px; padding: 1px 6px; color: #e1d7df; background: rgba(255, 255, 255, .04); }
}
.helpOrb { flex: none; width: 54px; height: 54px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #ff328f; background: radial-gradient(circle at 35% 30%, #5d2445, #261323); box-shadow: 0 0 22px rgba(255, 38, 139, .22); }
.helpClose { flex: none; position: relative; z-index: 2; margin-left: auto; border: 0; padding: 3px; background: transparent; color: #a69ba4; cursor: pointer; pointer-events: auto; -webkit-app-region: no-drag; &:hover { color: #fff; } }
.toast {
  position: absolute; left: 50%; bottom: clamp(-84px, -3vw, -28px); transform: translateX(-50%); white-space: nowrap;
  z-index: 50000;
  background: rgba(24, 12, 23, .94); color: #f1e9ef; font-size: 13px; padding: 10px 20px; border: 1px solid rgba(255, 255, 255, .11); border-left: 3px solid var(--color-primary); box-shadow: 0 8px 30px rgba(0, 0, 0, .25); pointer-events: none;
}
.zune-help-enter-active, .zune-help-leave-active, .zune-toast-enter-active, .zune-toast-leave-active { transition: opacity .2s ease, transform .2s ease; }
.zune-help-enter-from, .zune-help-leave-to { opacity: 0; transform: translateY(-6px); }
.zune-toast-enter-from, .zune-toast-leave-to { opacity: 0; transform: translate(-50%, 6px); }

@media (max-width: 920px) {
  .utilities { right: 98px; }
  .searchForm { right: 16px; }
  .toast { white-space: normal; width: 76vw; text-align: center; }
}
@media (prefers-reduced-motion: reduce) {
  .zune-help-enter-active, .zune-help-leave-active, .zune-toast-enter-active, .zune-toast-leave-active { transition: none; }
}
</style>
