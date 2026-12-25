import { computed, ref } from '@common/utils/vueTools'

// 顶栏卖场子导航与下载页共用同一个任务筛选状态
const activeTab = ref('all')

export default () => {
  const tabs = computed(() => {
    return [
      {
        label: window.i18n.t('download__all'),
        id: 'all',
      },
      {
        label: window.i18n.t('download__running'),
        id: 'runing',
      },
      {
        label: window.i18n.t('download__paused'),
        id: 'paused',
      },
      {
        label: window.i18n.t('download__error'),
        id: 'error',
      },
      {
        label: window.i18n.t('download__finished'),
        id: 'finished',
      },
    ]
  })
  // const setActiveTab = (tab) => {
  //   activeTab.value = tab
  // }

  return {
    tabs,
    activeTab,
    // setActiveTab,
  }
}
