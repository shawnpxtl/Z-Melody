/* eslint-disable @typescript-eslint/no-var-requires */
// import Vue from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { collectionTab, selectedPlaylistId } from './components/zune/collectionTabs'
import { appSetting } from './store/setting'


const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/collection',
      name: 'Collection',
      component: require('./views/Search/ZuneCollection.vue').default,
      meta: {
        name: 'Collection',
      },
    },
    {
      path: '/search',
      name: 'Search',
      component: require('./views/Search/ZuneSearch.vue').default,
      meta: {
        name: 'Search',
      },
    },
    {
      path: '/songList/list',
      name: 'SongList',
      component: require('./views/songList/List/ZuneQuickPlay.vue').default,
      meta: {
        name: 'SongList',
      },
    },
    // 卖场入口：整合歌单 / 下载 / 排行榜，默认进入歌单
    {
      path: '/market',
      redirect: '/songList/square',
    },
    // 歌单广场：Zune 改版把 /songList/list 用作 Quickplay 后，为原版歌单页保留独立路由
    {
      path: '/songList/square',
      name: 'SongListSquare',
      component: require('./views/songList/List/index.vue').default,
      meta: {
        name: 'SongListSquare',
      },
    },
    {
      path: '/songList/detail',
      name: 'SongListDetail',
      component: require('./views/songList/Detail/index.vue').default,
      meta: {
        name: 'SongList',
      },
    },
    {
      path: '/leaderboard',
      name: 'Leaderboard',
      component: require('./views/Leaderboard/index.vue').default,
      meta: {
        name: 'Leaderboard',
      },
    },
    {
      path: '/list',
      name: 'List',
      redirect: to => {
        const id = typeof to.query.id === 'string' ? to.query.id : ''
        if (id && id !== 'temp') selectedPlaylistId.value = id
        collectionTab.value = 'songlist'
        return { path: '/collection' }
      },
    },
    {
      path: '/download',
      name: 'Download',
      component: require('./views/Download/index.vue').default,
      meta: {
        name: 'Download',
      },
    },
    {
      path: '/blive',
      name: 'Blive',
      component: require('./views/Blive/index.vue').default,
      meta: {
        name: 'Blive',
      },
    },
    {
      path: '/setting',
      name: 'Setting',
      component: require('./views/Setting/index.vue').default,
      meta: {
        name: 'Setting',
      },
    },
    { path: '/:pathMatch(.*)*', redirect: '/collection' },
  ],
  linkActiveClass: 'active-link',
  linkExactActiveClass: 'exact-active-link',
})


// 未启用下载功能 / 点歌模式时，拦截直接输入 hash 或程序内跳转进入对应页面
router.beforeEach((to) => {
  if (!appSetting['download.enable'] && (to.path === '/download' || to.path.startsWith('/download/'))) {
    return { path: '/songList/square', replace: true }
  }
  if (!appSetting['blive.enable'] && (to.path === '/blive' || to.path.startsWith('/blive/'))) {
    return { path: '/songList/list', replace: true }
  }
  return true
})

export default router
