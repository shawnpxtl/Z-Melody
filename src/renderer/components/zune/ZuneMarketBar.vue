<!-- eslint-disable -->
<template>
  <div :class="$style.bar">
    <div :class="$style.sections">
      <button
        v-for="tab in marketTabs"
        :key="tab.id"
        type="button"
        :class="[$style.subTab, { [$style.activeSub]: tab.active }]"
        @click="go(tab.path)"
      >{{ tab.label }}</button>
    </div>

    <!-- 左侧「歌单/下载/排行榜」与右侧筛选标签之间的浅灰细分隔线（右边无筛选内容的页面不显示） -->
    <div v-if="isPlaylist || isDownload" :class="$style.filterDivider" aria-hidden="true" />

    <!-- 歌单广场：标签/最新最热/来源/打开歌单，与「音乐 视频 图片 播客」同一行同一样式 -->
    <template v-if="isPlaylist">
      <div :class="$style.playlistFilters">
        <div :class="$style.tagFilter">
          <button type="button" :class="[$style.subTab, { [$style.activeSub]: tagPopupVisible }]" :aria-expanded="tagPopupVisible" @click.stop="tagPopupVisible = !tagPopupVisible">
            {{ tagName }}<span :class="[$style.caret, { [$style.caretUp]: tagPopupVisible }]">▾</span>
          </button>
          <div v-if="tagPopupVisible" :class="$style.tagPopup" @click.stop>
            <button type="button" :class="[$style.tagItem, { [$style.tagItemActive]: !tagId }]" @click="selectTag('')">{{ $t('default') }}</button>
            <div v-for="group in tagGroups" :key="group.name" :class="$style.tagGroup">
              <div :class="$style.tagGroupTitle">{{ group.name }}</div>
              <button
                v-for="tag in group.list"
                :key="tag.id"
                type="button"
                :class="[$style.tagItem, { [$style.tagItemActive]: String(tag.id) === String(tagId) }]"
                @click="selectTag(String(tag.id))"
              >{{ tag.name }}</button>
            </div>
          </div>
        </div>
        <button
          v-for="item in currentSortList"
          :key="item.id"
          type="button"
          :class="[$style.subTab, { [$style.activeSub]: String(item.id) === String(sortId) }]"
          :aria-pressed="String(item.id) === String(sortId)"
          @click="handleSortChange(String(item.id))"
        >{{ item.name }}</button>
      </div>
      <div :class="$style.playlistActions">
        <button type="button" :class="$style.subTab" @click.stop="visibleOpenSongListModal = true">{{ $t('songlist__import_input_show_btn') }}</button>
        <div :class="$style.sourceFilter">
          <button
            type="button"
            :class="[$style.subTab, { [$style.activeSub]: sourcePopupVisible }]"
            :aria-expanded="sourcePopupVisible"
            @click.stop="toggleSourcePopup"
          >{{ currentSourceName }}<span :class="[$style.caret, { [$style.caretUp]: sourcePopupVisible }]">▾</span></button>
          <div v-if="sourcePopupVisible" :class="$style.sourcePopup">
            <button
              v-for="item in sourceList"
              :key="item.id"
              type="button"
              :class="[$style.sourceItem, { [$style.sourceItemActive]: String(item.id) === String(source) }]"
              @click.stop="selectSourceOption(String(item.id))"
            >{{ item.name }}</button>
          </div>
        </div>
      </div>
    </template>

    <!-- 下载页：任务筛选标签（与副导航同一行同一样式） -->
    <div v-else-if="isDownload" :class="$style.downloadTabs">
      <button
        v-for="tab in downloadTabs"
        :key="tab.id"
        type="button"
        :class="[$style.subTab, { [$style.activeSub]: tab.id === downloadActiveTab }]"
        :aria-pressed="tab.id === downloadActiveTab"
        @click="downloadActiveTab = tab.id"
      >{{ tab.label }}</button>
    </div>

    <open-list-modal v-model="visibleOpenSongListModal" :source-list="sourceList" />
  </div>
</template>

<script setup lang="ts">
/* eslint-disable */
import { computed, ref, watch, onMounted, onBeforeUnmount } from '@common/utils/vueTools'
import { useRoute, useRouter } from '@common/utils/vueRouter'
import { useI18n } from '@renderer/plugins/i18n'
import OpenListModal from '@renderer/views/songList/List/components/OpenListModal.vue'
import useDownloadTab from '@renderer/views/Download/useTab'
import { sources, sortList, tags as songListTags } from '@renderer/store/songList/state'
import { getTags, setTags } from '@renderer/store/songList/action'
import { sourceNames } from '@renderer/store'
import { appSetting } from '@renderer/store/setting'
import { bliveState } from '@renderer/store/blive'

const route = useRoute()
const router = useRouter()
const t = useI18n()
const visibleOpenSongListModal = ref(false)

const isPlaylist = computed(() => route.path === '/songList/square')
const isDownload = computed(() => route.path === '/download')

const marketTabs = computed(() => [
  {
    id: 'playlist',
    label: '歌单',
    path: '/songList/square',
    active: route.path.startsWith('/songList/square') || route.path.startsWith('/songList/detail'),
  },
  { id: 'download', label: '下载', path: '/download', active: route.path === '/download' },
  { id: 'leaderboard', label: '排行榜', path: '/leaderboard', active: route.path === '/leaderboard' },
].filter(tab => tab.id !== 'download' || appSetting['download.enable']))
const go = (path: string) => {
  if (route.path === path) return
  void router.push(path)
}

const source = computed<LX.OnlineSource>(() => (typeof route.query.source === 'string' && route.query.source ? route.query.source : 'kw') as LX.OnlineSource)
const tagId = computed(() => (typeof route.query.tagId === 'string' ? route.query.tagId : ''))
const sortId = computed(() => (typeof route.query.sortId === 'string' ? route.query.sortId : ''))

// 下载页共用的任务筛选状态
const { tabs: downloadTabs, activeTab: downloadActiveTab } = useDownloadTab()

// 歌单标签下拉（逻辑与原 TagList.vue 一致，UI 直接用 .subTab 保证同层级同样式）
const tagPopupVisible = ref(false)
watch(() => source.value, async(src) => {
  tagPopupVisible.value = false
  if (!src) return
  let tagInfo = songListTags[src]
  if (tagInfo == null) {
    try {
      tagInfo = await getTags(src)
      setTags(tagInfo, src)
    } catch (err) {
      console.warn('get songList tags failed', err)
      return
    }
  }
}, { immediate: true })

const tagGroups = computed(() => {
  const info = songListTags[source.value]
  if (!info) return []
  return [{ name: t('songlist__tag_info_hot_tag'), list: [...info.hotTag] }, ...info.tags]
})
const tagName = computed(() => {
  if (!tagId.value) return t('default')
  for (const group of tagGroups.value) {
    const tag = group.list.find(item => String(item.id) === String(tagId.value))
    if (tag) return tag.name
  }
  return tagId.value
})
const selectTag = (id: string) => {
  tagPopupVisible.value = false
  if (id === tagId.value) return
  void router.replace({
    path: route.path,
    query: {
      ...route.query,
      source: source.value,
      tagId: id,
      sortId: sortId.value,
      page: undefined,
    },
  })
}

// 来源下拉：即时开合（不依赖 Selection 组件的延迟定时器），点击任意选项立即收起
const sourcePopupVisible = ref(false)
const currentSourceName = computed(() => sourceList.value.find(item => String(item.id) === String(source.value))?.name || source.value)
const toggleSourcePopup = () => {
  tagPopupVisible.value = false
  sourcePopupVisible.value = !sourcePopupVisible.value
}
const selectSourceOption = (id: string) => {
  sourcePopupVisible.value = false
  tagPopupVisible.value = false
  handleToggleSource(id as LX.OnlineSource)
}
const handleHidePopup = () => {
  tagPopupVisible.value = false
  sourcePopupVisible.value = false
}
onMounted(() => { document.addEventListener('click', handleHidePopup) })
onBeforeUnmount(() => { document.removeEventListener('click', handleHidePopup) })

// 排序标签：直接用 .subTab 渲染，不再使用带粉色下划线的 base-tab
const currentSortList = computed<Array<{ id: string | number, name: string }>>(() => sortList[source.value] ?? [])
const handleSortChange = (id: string) => {
  if (id === sortId.value) return
  void router.replace({
    path: route.path,
    query: {
      ...route.query,
      source: source.value,
      tagId: tagId.value,
      sortId: id,
      page: undefined,
    },
  })
}
watch([() => route.path, source, currentSortList, sortId], ([path, , list, sid]) => {
  if (path !== '/songList/square' || sid || !list.length) return
  const first = String(list[0].id)
  void router.replace({
    path: '/songList/square',
    query: { ...route.query, source: source.value, tagId: tagId.value, sortId: first },
  })
}, { immediate: true })

const sourceList = computed(() => {
  const mode = appSetting['blive.mode']
  const mfList = bliveState.mfPlugins.length && mode != 'lx'
    ? bliveState.mfPlugins.filter(p => !p.supports || p.supports.songList).map(p => ({ id: `mf__${p.platform}`, name: p.platform }))
    : []
  const lxList = sources.map(s => ({ id: s, name: sourceNames.value[s] }))
  if (mode == 'mf' && mfList.length) return mfList
  return mode == 'dual' ? [...lxList, ...mfList] : lxList
})
const handleToggleSource = (id: LX.OnlineSource) => {
  if (id == source.value) return
  void router.replace({
    path: route.path,
    query: {
      source: id,
      tagId: '',
    },
  })
}
</script>

<style module lang="less">
.bar {
  display: flex;
  align-items: flex-start;
  width: 100%;
  min-width: 0;
  line-height: 1;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  &, * { box-sizing: border-box; }
}
.sections {
  flex: none;
  display: flex;
  align-items: center;
  gap: clamp(10px, 1.05vw, 20px);
  line-height: 1;
}
.subTab {
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  color: var(--zh-sub, #83878a);
  font-family: var(--app-font-family);
  font-size: clamp(13px, .95vw, 17px);
  font-weight: 400;
  letter-spacing: .04em;
  white-space: nowrap;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  transition: color .18s ease;
  &:hover { color: var(--zh-sub-hover, #1a1a1a); }
}
.subTab.activeSub, .activeSub, .subTab.activeSub:hover {
  color: var(--zh-sub-active, #000);
  font-weight: 700;
}
.filterDivider {
  flex: none;
  width: 1px;
  height: 1em;
  font-size: clamp(13px, .95vw, 17px);
  margin-top: 2.7px;
  margin-left: clamp(9px, .7vw, 14px);
  background: #d8d3d8;
}
.playlistFilters {
  flex: none;
  display: flex;
  align-items: center;
  gap: clamp(10px, 1.05vw, 20px);
  margin-left: clamp(9px, .7vw, 14px);
  line-height: 1;
  pointer-events: auto;
  -webkit-app-region: no-drag;
}
.tagFilter {
  position: relative;
  pointer-events: auto;
  -webkit-app-region: no-drag;
}
.caret {
  display: inline-block;
  margin-left: 5px;
  font-size: .85em;
  transition: transform .18s ease;
}
.caretUp {
  transform: rotate(180deg);
}
.tagPopup {
  position: absolute;
  top: calc(100% + 12px);
  left: -10px;
  width: min(640px, 82vw);
  max-height: 320px;
  overflow-y: auto;
  padding: 12px 14px;
  background: #fff;
  border: 1px solid #ece6eb;
  box-shadow: 0 12px 36px rgba(0, 0, 0, .14);
  z-index: 220;
  pointer-events: auto;
}
.tagGroup {
  margin-top: 4px;
}
.tagGroupTitle {
  padding: 6px 6px 4px;
  color: var(--zh-faint, #999);
  font-size: 12px;
}
.tagItem {
  display: inline-block;
  margin: 3px 4px;
  padding: 6px 10px;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #4f4a4f;
  font-family: var(--app-font-family);
  font-size: 13px;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;
  &:hover { background: var(--color-primary-alpha-900); color: var(--color-primary); }
}
.tagItemActive {
  color: var(--color-primary);
  font-weight: 600;
  background: var(--color-primary-alpha-900);
}
.playlistActions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: clamp(14px, 1.4vw, 32px);
  flex: none;
  line-height: 1;
  pointer-events: auto;
  -webkit-app-region: no-drag;
}
.sourceFilter {
  position: relative;
  flex: none;
  pointer-events: auto;
  -webkit-app-region: no-drag;
}
.sourcePopup {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: max-content;
  min-width: 136px;
  padding: 6px 0;
  background: #fff;
  border: 1px solid #ece6eb;
  box-shadow: 0 10px 30px rgba(0, 0, 0, .12);
  z-index: 500;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  line-height: 1.3;
}
.sourceItem {
  display: block;
  width: 100%;
  padding: 8px 16px;
  border: 0;
  background: transparent;
  color: #4f4a4f;
  text-align: left;
  font-family: var(--app-font-family);
  font-size: 13px;
  font-weight: 400;
  cursor: pointer;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  white-space: nowrap;
  transition: background-color .14s ease, color .14s ease;
  &:hover { background: var(--color-primary-alpha-900); color: var(--color-primary); }
}
.sourceItemActive {
  color: var(--color-primary) !important;
  font-weight: 600;
  background: var(--color-primary-alpha-900) !important;
}
.downloadTabs {
  flex: none;
  display: flex;
  align-items: center;
  gap: clamp(12px, 1.05vw, 26px);
  margin-left: clamp(9px, .7vw, 14px);
  line-height: 1;
  pointer-events: auto;
  -webkit-app-region: no-drag;
}
</style>
