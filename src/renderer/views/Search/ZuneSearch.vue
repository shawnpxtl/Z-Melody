<template>
  <div :class="$style.container">
    <!-- 原版 LX 搜索逻辑：歌单 / 专辑 / 歌手 / 歌曲列表与空关键词热搜历史 -->
    <div :class="$style.main">
      <song-list-list v-if="searchType == 'songlist'" v-show="searchText" :page="page" :source-id="source" />
      <catalog-list v-else-if="searchType === 'artist' || searchType === 'album'" :type="searchType" :source="source" :text="searchText" :page="page" />
      <music-list v-else v-show="searchText" :page="page" :source-id="source" />
      <blank-view :visible="!searchText" :source="source" />
    </div>
  </div>
</template>

<script>
import { useRoute, useRouter } from '@common/utils/vueRouter'
import { searchText } from '@renderer/store/search/state'
import { getSearchSetting, setSearchSetting } from '@renderer/utils/data'
import { sources as _sources } from '@renderer/store/search/music'

import CatalogList from './CatalogList.vue'
import MusicList from './MusicList/index.vue'
import SongListList from './SongListList/index.vue'
import BlankView from './components/BlankView.vue'
import { computed, ref, watch } from '@common/utils/vueTools'
import { sourceNames } from '@renderer/store'
import { appSetting } from '@renderer/store/setting'
import { bliveState } from '@renderer/store/blive/state'

const source = ref('kw')
const searchType = ref('music')
const page = ref(1)

// 与原版 LX views/Search/index.vue 完全一致的路由参数校验与搜索偏好持久化逻辑
const verifyQueryParams = async(to, from, next) => {
  let _source = to.query.source
  let _type = to.query.type
  const _page = to.query.page

  if (_source == null || _type == null) {
    const setting = await getSearchSetting()
    _source ??= setting.source
    _type ??= setting.type

    next({
      path: to.path,
      query: { ...to.query, source: _source, type: _type, page: _page },
    })
    return
  }
  source.value = _source
  searchType.value = _type

  if (_page) page.value = parseInt(_page)

  if (to.query.text != null) {
    searchText.value = to.query.text
    if (!_page) page.value = 1
  }
  next()
  if (!to.query.lookup) void setSearchSetting({ source: _source, type: _type })
}

export default {
  name: 'ZuneSearch',
  components: {
    CatalogList,
    MusicList,
    SongListList,
    BlankView,
  },
  beforeRouteEnter: verifyQueryParams,
  beforeRouteUpdate: verifyQueryParams,
  setup() {
    const route = useRoute()
    const router = useRouter()

    const isMfMode = computed(() => appSetting['blive.mode'] == 'mf' && bliveState.mfPlugins.length > 0)
    const sources = computed(() => {
      if (isMfMode.value) return bliveState.mfPlugins.filter(p => !p.supports || p.supports.search).map(p => ({ id: `mf__${p.platform}`, label: p.platform }))
      return _sources.map(id => ({ id, label: sourceNames.value[id] }))
    })
    const allSourceIds = computed(() => sources.value.map(s => s.id))
    const handleSourceChange = (id) => {
      void router.replace({
        path: route.path,
        query: {
          ...route.query,
          lookup: undefined,
          albumId: undefined,
          source: id,
          page: 1,
        },
      })
    }
    // 当前源不在可用范围（如 MF 模式切换）时自动跳到第一个可用源
    watch(allSourceIds, (ids) => {
      if (!route.query.lookup && ids.length && !ids.includes(source.value)) handleSourceChange(ids[0])
    }, { immediate: true })

    // MF 源不支持歌单搜索时回退到歌曲（与原版一致）
    const isMfSourceActive = computed(() => isMfMode.value || (source.value ?? '').startsWith('mf__'))
    const handleTypeChange = (type) => {
      void router.replace({
        path: route.path,
        query: { ...route.query, lookup: undefined, albumId: undefined, type, page: 1 },
      })
    }
    watch(isMfSourceActive, (mf) => {
      if (mf && searchType.value == 'songlist') handleTypeChange('music')
    }, { immediate: true })

    return {
      source,
      searchType,
      page,
      searchText,
    }
  },
}
</script>

<style lang="less" module>
.container {
  position: absolute;
  inset: 0;
  display: flex;
  flex-flow: column nowrap;
  padding: var(--zune-header-height) var(--zune-page-right) var(--zune-player-height) var(--zune-page-left);
  background: #fff;
  box-sizing: border-box;
}

.main {
  position: relative;
  flex: auto;
  min-height: 0;
}
</style>
