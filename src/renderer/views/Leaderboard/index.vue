<template>
  <div :class="$style.leaderboard">
    <div :class="$style.lists">
      <div :class="$style.listsSelect">
        <base-selection :model-value="source" :class="$style.select" :list="sourceList" item-key="id" item-name="name" @update:model-value="handleToggleSource" />
      </div>
      <BoardList ref="boardListRef" :board-id="boardId" :source="source" @show-menu="$refs.musicListRef?.hideMenu()" />
    </div>
    <div :class="$style.list">
      <MusicList ref="musicListRef" :source="source" :board-id="boardId" @show-menu="$refs.boardListRef?.hideMenu()" />
    </div>
  </div>
</template>

<script>
import { computed, ref, watch } from '@common/utils/vueTools'
import { getLeaderboardSetting, setLeaderboardSetting } from '@renderer/utils/data'
import BoardList from './BoardList/index.vue'
import MusicList from './MusicList/index.vue'
import { sources } from '@renderer/store/leaderboard/state'
import { sourceNames } from '@renderer/store'
import { appSetting } from '@renderer/store/setting'
import { bliveState } from '@renderer/store/blive/state'
import { useRoute, useRouter } from '@common/utils/vueRouter'


const source = ref('')
const boardId = ref(null)

const verifyQueryParams = async function(to, from, next) {
  let _source = to.query.source
  let _boardId = to.query.boardId

  if (_source == null) {
    const setting = await getLeaderboardSetting()
    if (_source == null) {
      _source = setting.source
      _boardId = setting.boardId
    }
    next({
      path: to.path,
      query: { ...to.query, source: _source, boardId: _boardId },
    })
    return
  }
  next()
  source.value = _source
  boardId.value = _boardId
  void setLeaderboardSetting({ source: _source, boardId: _boardId })
}


export default {
  components: {
    BoardList,
    MusicList,
  },
  beforeRouteEnter: verifyQueryParams,
  beforeRouteUpdate: verifyQueryParams,
  setup() {
    const musicListRef = ref(null)
    const boardListRef = ref(null)
    // 🌟 MF 框架下隐藏内置 LX 排行榜源，改为按 MF 插件平台选择（id 形如 mf__<platform>）；双框架两者都列出
    const sourceList = computed(() => {
      const mode = appSetting['blive.mode']
      // 🌟 任务2：不支持排行榜的插件不在此显示（旧数据缺 supports 时视为支持）
      const mfList = bliveState.mfPlugins.length && mode != 'lx'
        ? bliveState.mfPlugins.filter(p => !p.supports || p.supports.topList).map(p => ({ id: `mf__${p.platform}`, name: p.platform }))
        : []
      if (mode == 'mf' && mfList.length) return mfList
      const lxList = sources.map(s => ({ id: s, name: sourceNames.value[s] }))
      return mode == 'dual' ? [...lxList, ...mfList] : lxList
    })
    const router = useRouter()
    const route = useRoute()
    const handleToggleSource = (id) => {
      void router.replace({
        path: route.path,
        query: {
          source: id,
        },
      })
    }

    // 当前源不在可用列表内（如切换 LX/MF 模式后）时自动切到第一个源
    watch(sourceList, (list) => {
      if (list.length && !list.some(s => s.id == source.value)) handleToggleSource(list[0].id)
    }, { immediate: true })

    return {
      source,
      boardId,
      sourceList,
      handleToggleSource,
      musicListRef,
      boardListRef,
    }
  },
}
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.leaderboard {
  height: 100%;
  display: flex;
  position: relative;
  box-sizing: border-box;
  padding-top: var(--zune-header-height);
  padding-bottom: var(--zune-player-height);
  /* 右侧与顶栏搜索框右边框对齐 */
  padding-right: var(--zune-page-right);
  background: #fff;
}
.header {
  flex: none;
  width: 100%;
  display: flex;
  flex-flow: row nowrap;

}
.tab {
  flex: auto;
}
.select {
  flex: none;
  width: 80px;
}
.content {
  flex: auto;
  display: flex;
  overflow: hidden;
  flex-flow: column nowrap;
}

.lists {
  flex: 0 0 clamp(158px, 14.5vw, 220px);
  display: flex;
  flex-flow: column nowrap;
  position: relative;
  z-index: 25;
  background: #fff;
  padding: clamp(6px, .6vw, 12px) 8px 0 calc(var(--zune-page-left) - 4px);
  box-sizing: border-box;
}
.listsHeader {
  position: relative;
}
.listsSelect {
  position: relative;
  z-index: 50;
  flex: none;
  margin-bottom: 8px;
  font-size: 13px;
  border-bottom: 0;
  :global(.select) {
    width: auto !important;
    display: inline-block;
  }
  :global(.label-content) {
    display: inline-flex !important;
    align-items: center;
    width: auto !important;
    height: 28px !important;
    line-height: 28px !important;
    padding: 0 4px !important;
    border-radius: 0 !important;
    background-color: transparent !important;
    color: #666066 !important;
    font-size: 13px;
    letter-spacing: .04em;
    box-shadow: none !important;
    &:hover, &:active {
      background-color: transparent !important;
      color: #1a1a1a !important;
    }
  }
  :global(.label) {
    color: inherit !important;
    flex: 0 0 auto !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  :global(.icon) {
    margin-left: 5px !important;
    width: 11px;
    height: 11px;
    display: inline-flex;
    align-items: center;
    opacity: .62 !important;
  }
  :global(.selection-list) {
    top: calc(100% + 4px) !important;
    left: 0 !important;
    width: max-content !important;
    min-width: 168px !important;
    max-height: 420px !important;
    background-color: #fff !important;
    border: 1px solid rgba(0, 0, 0, .06);
    border-radius: 2px !important;
    box-shadow: 0 8px 28px rgba(0, 0, 0, .14) !important;
    padding: 4px 0;
    z-index: 5000 !important;
    li {
      line-height: 38px !important;
      font-size: 13px !important;
      padding: 0 18px !important;
      color: #3d393d !important;
      &:hover {
        background-color: rgba(0, 0, 0, .045) !important;
        color: var(--color-primary) !important;
      }
    }
  }
  :global(.selection-list li.active) {
    color: var(--color-primary) !important;
  }
}

.list {
  position: relative;
  overflow: hidden;
  margin-right: -8px;
  height: 100%;
  flex: auto;
  min-width: 0;
  display: flex;
  flex-flow: column nowrap;
  // .noItem {

  // }
}

</style>
