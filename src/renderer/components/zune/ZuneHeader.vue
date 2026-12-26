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

    <form v-if="isCollectionPage || isOnlineSearchScope" ref="searchFormRef" :class="$style.searchForm" role="search" @submit.prevent="submitSearch">
      <input
        ref="inputRef"
        v-model="inputModel"
        type="search"
        ignore-tip
        name="q"
        autocomplete="off"
        spellcheck="false"
        :placeholder="isCollectionPage ? '搜索歌单内歌曲...' : 'Search for something...'"
        :aria-label="isCollectionPage ? '搜索歌单内歌曲' : '搜索音乐'"
        @focus="onInputFocus"
        @keydown="onInputKeydown"
        @blur="onInputBlur"
      >
      <button type="submit" ignore-tip :class="$style.searchGo" aria-label="搜索" title="搜索">
        <zune-icon name="search" :size="searchIcon" :stroke-width="1.8" />
      </button>
      <transition name="zune-suggest">
        <div v-if="suggestOpen && isOnlineSearchScope" :class="$style.suggestPanel" role="listbox" aria-label="搜索建议" @mousedown.prevent>
          <div :class="$style.suggestBar">
            <span :class="$style.suggestBarTitle">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2 4h12M2 8h8M2 12h10" /></svg>
              {{ keyword.trim() ? '搜索建议' : '热门搜索' }}
            </span>
            <div :class="$style.suggestBarActions">
              <button type="button" ignore-tip :class="$style.suggestIconBtn" aria-label="清空搜索词" title="清空" @click.stop="clearSuggestKeyword">
                <zune-icon name="close" :size="13" :stroke-width="2" />
              </button>
              <button type="button" ignore-tip :class="$style.suggestIconBtn" aria-label="执行搜索" title="搜索" @click.stop="submitSearch">
                <zune-icon name="search" :size="14" :stroke-width="1.8" />
              </button>
            </div>
          </div>
          <div :class="$style.suggestList" class="scroll">
            <button
              v-for="(item, idx) in suggestions"
              :key="item + ':' + idx"
              type="button"
              role="option"
              ignore-tip
              :aria-selected="idx === activeSuggestIdx"
              :class="[$style.suggestItem, { [$style.suggestItemActive]: idx === activeSuggestIdx }]"
              @mouseenter="activeSuggestIdx = idx"
              @click.stop="chooseSuggestion(item)"
            >{{ item }}</button>
            <div v-if="!suggestions.length" :class="$style.suggestEmpty">{{ suggestLoading ? '正在获取建议…' : '按 Enter 直接搜索' }}</div>
          </div>
        </div>
      </transition>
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
          <h2>Z Melody</h2>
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
import { collectionPivots, collectionTab, playlistModal, collectionPlaylistFilter, type CollectionPivotId, type PlaylistModalKind } from './collectionTabs'
import { searchText, historyList } from '@renderer/store/search/state'
import { setSearchText, getHistoryList } from '@renderer/store/search/action'
import { getList as getHotSearchList } from '@renderer/store/hotSearch'
import music from '@renderer/utils/musicSdk'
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
const isCollectionScope = computed(() => isCollectionPage.value)
// 搜索结果页归属「卖场」：顶栏高亮卖场，副导航仍由 isSearchPage 分支展示源标签与搜索类型
const isMarket = computed(() => isSearchPage.value || route.path === '/songList/square' || route.path === '/download' || route.path === '/leaderboard' || route.path.startsWith('/songList/detail'))
// 在线音乐搜索移到卖场页（及搜索结果页保留以便继续检索）；收藏页搜索框改为当前打开歌单的本地过滤
const isOnlineSearchScope = computed(() => isMarket.value || isSearchPage.value)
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
const backIcon = 'clamp(9px, .62vw, 12px)'
const searchIcon = 'clamp(13px, .95vw, 18px)'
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

// 卖场/搜索结果页在线搜索（原收藏页在线搜索逻辑原封不动移入）：回车立即提交，联想下拉建议
// 收藏页仅做当前打开歌单的本地索引过滤，不写入 searchText、不跳转搜索页。
const keyword = ref(searchText.value || '')
const inputModel = computed<string>({
  get: () => isCollectionPage.value ? collectionPlaylistFilter.value : keyword.value,
  set: (v) => {
    if (isCollectionPage.value) {
      collectionPlaylistFilter.value = v
      if (v.trim() && collectionTab.value !== 'songlist') collectionTab.value = 'songlist'
    } else {
      keyword.value = v
      onOnlineKeywordChanged()
    }
  },
})
let inputTimer: ReturnType<typeof setTimeout> | null = null
const performSearch = () => {
  const value = keyword.value.trim()
  if (!value) return
  setSearchText(value)
  closeSuggest()
  if (route.path === '/search') {
    const query = { ...route.query, text: value, page: 1 }
    if ((route.query.text ?? '') !== value || route.query.page != null) void router.replace({ path: '/search', query })
  } else {
    void router.push({ path: '/search', query: { text: value } })
  }
}
const submitSearch = () => {
  if (inputTimer) clearTimeout(inputTimer)
  if (isCollectionPage.value) {
    // 收藏页本地过滤已在输入时实时生效，回车仅收起焦点
    inputRef.value?.blur()
    return
  }
  if (suggestOpen.value && activeSuggestIdx.value >= 0 && suggestions.value[activeSuggestIdx.value]) {
    chooseSuggestion(suggestions.value[activeSuggestIdx.value])
    return
  }
  performSearch()
  inputRef.value?.blur()
}
watch(searchText, value => { if (!isCollectionPage.value && value !== keyword.value) keyword.value = value ?? '' })
watch(() => route.query.text, value => {
  if (isCollectionPage.value) return
  const next = typeof value === 'string' ? value : ''
  if (next !== keyword.value) keyword.value = next
})

// ── 搜索联想建议（酷我 tipSearch 在线联想 + 本地搜索历史 + 热搜兜底），Zune 白底方角面板 ──
const searchFormRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const suggestOpen = ref(false)
const suggestions = ref<string[]>([])
const suggestLoading = ref(false)
const activeSuggestIdx = ref(-1)
let suggestSeq = 0
let suggestTimer: ReturnType<typeof setTimeout> | null = null
const hotWords = ref<string[]>([])
let hotLoaded = false

const ensureSuggestBaseData = () => {
  if (!hotLoaded) {
    hotLoaded = true
    void getHotSearchList('kw').then(list => { if (Array.isArray(list) && list.length) hotWords.value = list }).catch(() => {})
    void getHistoryList().catch(() => {})
  }
}

const loadSuggestions = async() => {
  const text = keyword.value.trim()
  const seq = ++suggestSeq
  suggestLoading.value = true
  const lower = text.toLowerCase()
  const historyHits = historyList.filter(w => w && (text ? w.toLowerCase().includes(lower) : true))
  const hotHits = (hotWords.value.length ? hotWords.value : []).filter(w => w && (text ? w.toLowerCase().includes(lower) : true))
  if (!text) {
    if (seq === suggestSeq) {
      const merged = [...historyHits.slice(0, 5), ...hotHits].filter((w, i, arr) => arr.indexOf(w) === i).slice(0, 10)
      suggestions.value = merged
      suggestLoading.value = false
      activeSuggestIdx.value = -1
    }
    return
  }
  let onlineTips: string[] = []
  try {
    const tipApi = (music as any)?.kw?.tipSearch
    if (tipApi && typeof tipApi.search === 'function') {
      const res = await tipApi.search(text)
      if (Array.isArray(res)) onlineTips = res.map(w => String(w || '').trim()).filter(Boolean)
    }
  } catch (_) {
    onlineTips = []
  }
  if (seq !== suggestSeq) return
  const merged = [...historyHits.slice(0, 4), ...onlineTips, ...hotHits].filter((w, i, arr) => arr.indexOf(w) === i).slice(0, 10)
  suggestions.value = merged
  suggestLoading.value = false
  activeSuggestIdx.value = -1
  if (suggestions.value.length) suggestOpen.value = true
}

const scheduleSuggestions = (delay = 220) => {
  if (!isOnlineSearchScope.value) return
  ensureSuggestBaseData()
  suggestOpen.value = true
  if (suggestTimer) clearTimeout(suggestTimer)
  suggestTimer = setTimeout(() => { void loadSuggestions() }, delay)
}
const onOnlineKeywordChanged = () => {
  activeSuggestIdx.value = -1
  scheduleSuggestions(240)
}
const onInputFocus = () => {
  if (!isOnlineSearchScope.value) return
  scheduleSuggestions(60)
}
const onInputBlur = () => {
  // 面板按钮使用了 mousedown.prevent，点击面板内部不会触发 blur；延迟收起兜底下拉框外失焦
  setTimeout(() => {
    if (!searchFormRef.value?.contains(document.activeElement)) closeSuggest()
  }, 160)
}
const closeSuggest = () => {
  suggestOpen.value = false
  activeSuggestIdx.value = -1
  if (suggestTimer) { clearTimeout(suggestTimer); suggestTimer = null }
}
const chooseSuggestion = (word: string) => {
  keyword.value = word
  closeSuggest()
  performSearch()
  inputRef.value?.blur()
}
const clearSuggestKeyword = () => {
  if (keyword.value) {
    keyword.value = ''
    inputRef.value?.focus()
    scheduleSuggestions(0)
  } else {
    closeSuggest()
    inputRef.value?.blur()
  }
}
const moveSuggest = (delta: number) => {
  if (!suggestOpen.value || !suggestions.value.length) {
    scheduleSuggestions(0)
    return
  }
  const n = suggestions.value.length
  activeSuggestIdx.value = ((activeSuggestIdx.value + delta) % n + n) % n
}
const onInputKeydown = (e: KeyboardEvent) => {
  if (!isOnlineSearchScope.value) {
    if (e.key === 'Escape') inputRef.value?.blur()
    return
  }
  if (e.key === 'ArrowDown') { e.preventDefault(); moveSuggest(1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveSuggest(-1) }
  else if (e.key === 'Escape') { e.stopPropagation(); closeSuggest() }
}
const onDocClickSuggest = (e: MouseEvent) => {
  if (!suggestOpen.value) return
  if (searchFormRef.value && e.target instanceof Node && searchFormRef.value.contains(e.target)) return
  closeSuggest()
}

watch(() => route.path, () => { showHelp.value = false; closeSuggest() })
watch(() => isCollectionPage.value, (isCol) => {
  if (isCol) collectionPlaylistFilter.value = ''
  closeSuggest()
})
const onKeydown = (e: KeyboardEvent) => { if (e.key === 'Escape') showHelp.value = false }
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  document.addEventListener('click', onDocClickSuggest)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('click', onDocClickSuggest)
  if (suggestTimer) clearTimeout(suggestTimer)
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<style module lang="less">
.header {
  --zh-strong: #1a171a;
  --zh-muted: #969296;
  --zh-faint: #b3b0b4;
  --zh-line: #9d9a9e;
  --zh-brand: #bfbfbf;
  --zh-brand-active: #3d3d3d;
  --zh-sub: #83878a;
  --zh-sub-active: #000000;
  --zh-sub-hover: #1a1a1a;
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: var(--zune-header-height, clamp(146px, 12.15vw, 292px));
  z-index: 35;
  color: var(--zh-muted);
  font-family: var(--app-font-family);
  pointer-events: none;
  -webkit-app-region: no-drag;
  user-select: none;
  transition: color .4s ease;
  &, * { box-sizing: border-box; }
  /* 只统一按钮字体族，不能用 font: inherit 覆盖各按钮 class 自己的字号与字重 */
  button { font-family: inherit; }
  input { font: inherit; }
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
  --zh-muted: #b8b0b8;
  --zh-faint: #8e858f;
  --zh-line: #8f888f;
  --zh-brand: #b9b2ba;
  --zh-brand-active: #ffffff;
  --zh-sub: #b8b0b8;
  --zh-sub-active: #ffffff;
  --zh-sub-hover: #ffffff;
}
.flavour {
  position: absolute;
  /* Zune 原版布局：窄粉橙竖条位于最左，纵跨返回箭头行到主导航文字基线处 */
  top: clamp(26px, 2.86vw, 54px);
  left: 0;
  width: clamp(9px, 1.04vw, 20px);
  height: clamp(24px, 2.6vw, 50px);
  /* Non-pink themes use analogous theme shades so there is no mismatched orange tail. */
  background: linear-gradient(180deg, var(--color-primary) 0%, var(--color-primary-light-100) 62%, var(--color-primary-light-200) 100%);
  pointer-events: none;
}
.flavour.flavourWarmTail {
  background: linear-gradient(180deg, #f10ea0 0%, #ef2568 48%, #ec3c40 100%);
}
.back {
  position: absolute;
  /* 返回圆圈左边缘与下方主导航、副导航文字左边缘严格对齐 */
  left: clamp(32px, 3.45vw, 68px);
  top: clamp(24px, 2.6vw, 50px);
  width: clamp(16px, 1.3vw, 26px);
  height: clamp(16px, 1.3vw, 26px);
  padding: 0;
  border-radius: 50%;
  border: clamp(1.1px, .09vw, 1.7px) solid #6e6e6e;
  background: transparent;
  color: #555;
  display: flex; align-items: center; justify-content: center;
  pointer-events: auto;
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: color .18s ease, border-color .18s ease, transform .18s ease, background-color .18s ease;
  &:hover { color: var(--color-primary); border-color: var(--color-primary); background: var(--color-primary-alpha-900); transform: scale(1.06); }
}
.wordmark {
  position: absolute;
  /* 第二排主导航：位于返回箭头下方、副导航上方 */
  left: clamp(32px, 3.45vw, 68px);
  top: clamp(40px, 4.1vw, 78px);
  display: flex;
  align-items: baseline;
  gap: clamp(12px, 1.0vw, 20px);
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
  color: var(--zh-brand);
  font-weight: 400;
  transition: color .22s ease;
  &:hover { color: var(--color-primary); }
}
.quickplay {
  font-family: var(--app-font-family);
  font-size: clamp(18px, 1.55vw, 30px);
  font-weight: 400;
  letter-spacing: .01em;
}
.collectionBrand {
  font-family: var(--app-font-family);
  font-size: clamp(18px, 1.55vw, 30px);
  font-weight: 400;
  letter-spacing: .01em;
}
.activeBrand, .collectionBrand.activeBrand { color: var(--zh-brand-active); font-weight: 400; }
.subnav {
  position: absolute;
  /* 第三排副导航：紧贴主导航下方，左侧对齐 */
  top: clamp(58px, 6.35vw, 122px);
  left: clamp(32px, 3.45vw, 68px);
  right: auto;
  display: flex;
  align-items: flex-start;
  gap: clamp(10px, 1.05vw, 20px);
  font-size: clamp(13px, .95vw, 17px);
  line-height: 1;
}
.marketNav {
  top: clamp(58px, 6.35vw, 122px);
  left: clamp(32px, 3.5vw, 68px);
  right: clamp(28px, 3.77vw, 72px);
}
.searchTypeNav {
  position: absolute;
  /* 搜索页右侧类型标签与左侧源标签严格同一行，右边缘与页面内容右边缘齐平 */
  top: clamp(58px, 6.35vw, 122px);
  right: clamp(28px, 3.77vw, 72px);
  display: flex;
  align-items: flex-start;
  gap: clamp(10px, 1.05vw, 20px);
  line-height: 1;
}
.subTab {
  border: 0; background: transparent; padding: 0; cursor: pointer; color: var(--zh-sub);
  font-family: var(--app-font-family);
  font-size: clamp(13px, .95vw, 17px);
  font-weight: 400;
  letter-spacing: .04em;
  pointer-events: auto; -webkit-app-region: no-drag;
  white-space: nowrap;
  transition: color .18s ease;
  &:hover { color: var(--zh-sub-hover); }
}
.subTab.activeSub, .subTab.activeSub:hover { color: var(--zh-sub-active); font-weight: 700; }
.listToolsBar {
  position: absolute;
  /* 与左侧副导航严格同一行，右边缘与搜索框及页面内容右边缘对齐 */
  top: clamp(58px, 6.35vw, 122px);
  right: clamp(28px, 3.77vw, 72px);
  height: clamp(16px, 1.15vw, 22px);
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
  /* 右上角「设置 | 帮助」：横向恢复原版/详情页位置（26.9vw），纵向与最小化/最大化按钮同行居中 */
  top: clamp(7px, .85vw, 16px);
  height: clamp(20px, 1.25vw, 26px);
  line-height: 1;
  right: clamp(110px, 26.9vw, 648px);
  display: flex;
  align-items: center;
  gap: clamp(5px, .42vw, 8px);
  font-family: var(--app-font-family);
  font-size: clamp(11px, .8vw, 14px);
  font-weight: 400;
  color: #777;
  letter-spacing: .03em;
  white-space: nowrap;
  button {
    pointer-events: auto; -webkit-app-region: no-drag; cursor: pointer; border: 0; padding: 0; background: transparent; color: inherit;
    font-size: inherit; font-weight: inherit;
    transition: color .18s ease;
    &:hover { color: var(--color-primary); }
  }
  span { opacity: .72; font-weight: 300; }
}
.searchForm {
  position: absolute;
  /* 搜索框上移位于「设置 | 帮助」正下方、副导航行上方，不与任何副导航标签重叠 */
  top: clamp(34px, 3.8vw, 72px);
  right: clamp(28px, 3.77vw, 72px);
  width: clamp(176px, 16.15vw, 310px);
  height: clamp(22px, 1.7vw, 32px);
  border: 1px solid #c9c9c9;
  background: #fff;
  display: flex;
  align-items: center;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  transition: border-color .2s ease, box-shadow .2s ease;
  input {
    flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; padding: 0 clamp(6px, .5vw, 10px) 0 clamp(8px, .65vw, 13px);
    color: #555; font-family: var(--app-font-family); font-size: clamp(11px, .78vw, 14px); font-weight: 400;
    letter-spacing: .03em;
    appearance: none;
    &::-webkit-search-cancel-button { display: none; }
    &::placeholder { color: #9a9a9a; opacity: 1; }
    &::selection { color: #20161b; background: rgba(255, 65, 145, .22); }
  }
  &:focus-within { border-color: var(--color-primary); box-shadow: 0 0 0 2px var(--color-primary-alpha-900); }
}
.suggestPanel {
  position: absolute;
  top: calc(100% + 6px);
  left: -1px;
  right: -1px;
  z-index: 600;
  background: #fff;
  border: 1px solid #d8d4d8;
  box-shadow: 0 12px 30px rgba(20, 10, 20, .16), 0 2px 6px rgba(0, 0, 0, .06);
  display: flex;
  flex-direction: column;
  max-height: min(380px, 54vh);
  font-family: var(--app-font-family);
  color: #2b262b;
  text-align: left;
  pointer-events: auto;
}
.suggestBar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 8px 7px 12px;
  border-bottom: 1px solid rgba(0, 0, 0, .07);
  background: #fbfafb;
  box-shadow: inset 3px 0 0 var(--color-primary);
}
.suggestBarTitle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: clamp(11px, .78vw, 13px);
  color: #6e686e;
  letter-spacing: .03em;
  svg { color: var(--color-primary); }
}
.suggestBarActions { display: flex; align-items: center; gap: 4px; }
.suggestIconBtn {
  width: 26px;
  height: 24px;
  padding: 0;
  border: 0;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #7d777d;
  cursor: pointer;
  transition: color .15s ease, background-color .15s ease;
  &:hover { color: var(--color-primary); background: rgba(229, 0, 125, .07); }
}
.suggestList { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 0; }
.suggestItem {
  width: 100%;
  display: block;
  padding: 8px 14px 8px 16px;
  border: 0;
  background: transparent;
  color: #2d282d;
  font-family: inherit;
  font-size: clamp(12px, .86vw, 14px);
  font-weight: 400;
  line-height: 1.3;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: background-color .12s ease, color .12s ease, box-shadow .12s ease;
  &:hover { background: rgba(0, 0, 0, .04); color: #141014; }
}
.suggestItemActive, .suggestItemActive:hover {
  background: rgba(229, 0, 125, .08);
  color: var(--color-primary);
  box-shadow: inset 3px 0 0 var(--color-primary);
}
.suggestEmpty { padding: 14px 14px; font-size: 12px; color: #9a949a; }
.zune-suggest-enter-active, .zune-suggest-leave-active { transition: opacity .14s ease, transform .14s ease; }
.zune-suggest-enter-from, .zune-suggest-leave-to { opacity: 0; transform: translateY(-4px); }
.searchGo {
  flex: none; width: clamp(24px, 1.55vw, 30px); height: 100%; display: flex; align-items: center; justify-content: center; border: 0; padding: 0; background: transparent; cursor: pointer; color: #8e8e8e;
  transition: color .18s ease;
  &:hover { color: var(--color-primary); }
}
.windowControls {
  position: absolute;
  top: clamp(7px, .85vw, 16px);
  right: clamp(7px, .6vw, 12px);
  display: flex;
  align-items: center;
  gap: clamp(1px, .08vw, 2px);
  color: #666;
  button {
    -webkit-app-region: no-drag; pointer-events: auto; width: clamp(24px, 1.35vw, 28px); height: clamp(20px, 1.25vw, 26px);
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
