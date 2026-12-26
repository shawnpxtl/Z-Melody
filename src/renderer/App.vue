<template>
  <div id="container" class="view-container zune-app" :class="{ 'zune-detail-open': isShowPlayerDetail, 'zune-mini-open': isMiniPlayer }">
    <zune-mini-player v-if="isMiniPlayer" />
    <div v-show="!isMiniPlayer" class="main-window animated zune-window">
      <zune-header class="zune-header" />
      <div id="right" class="zune-right">
        <layout-view id="view" class="zune-view" />
        <ZunePlayBar class="zune-playerbar" />
      </div>
    </div>
    <layout-icons />
    <zune-playlist-modals />
    <zune-smart-dj />
    <zune-kinetic-player />
    <!-- 保留 LX Music 的全局能力：点歌申请、更新日志、协议、同步与播放详情 -->
    <layout-song-request-overlay />
    <layout-change-log-modal />
    <layout-update-modal />
    <layout-pact-modal />
    <layout-sync-mode-modal />
    <layout-sync-auth-code-modal />
    <layout-play-detail />
    <zune-window-resize />
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, watch } from '@common/utils/vueTools'
import { useRoute, useRouter } from '@common/utils/vueRouter'
import useApp from '@renderer/core/useApp'
import { isShowPlayerDetail } from '@renderer/store/player/state'
import { appSetting } from '@renderer/store/setting'
import ZuneMiniPlayer from './components/zune/ZuneMiniPlayer.vue'
import ZuneWindowResize from './components/zune/ZuneWindowResize.vue'
import { isMiniPlayer } from './components/zune/miniPlayer'
import ZuneHeader from './components/zune/ZuneHeader.vue'
import ZunePlayBar from './components/zune/ZunePlayBar.vue'
import ZunePlaylistModals from './components/zune/ZunePlaylistModals.vue'
import ZuneSmartDj from './components/zune/ZuneSmartDj.vue'
import ZuneKineticPlayer from './components/zune/ZuneKineticPlayer.vue'
import { collectionTab, isValidCollectionPivot } from './components/zune/collectionTabs'

useApp()
const route = useRoute()
const router = useRouter()
const LAST_VIEW_KEY = 'z-melody-last-view'
const LEGACY_LAST_VIEW_KEY = 'lx-zune-last-view'
const startupViewPaths = { quickplay: '/songList/list', collection: '/collection', market: '/songList/square', live: '/blive' }
const resolveAllowedView = (fullPath) => {
  const p = fullPath.split('?')[0].split('#')[0]
  if (p === '/download' || p.startsWith('/download/')) {
    return appSetting['download.enable'] ? fullPath : '/songList/square'
  }
  if (p === '/blive' || p.startsWith('/blive/')) {
    return appSetting['blive.enable'] ? fullPath : '/songList/list'
  }
  return fullPath
}
const readLastView = () => {
  try { return JSON.parse(localStorage.getItem(LAST_VIEW_KEY) ?? localStorage.getItem(LEGACY_LAST_VIEW_KEY) ?? 'null') } catch (_) { return null }
}
const getStartupTarget = () => {
  if (appSetting['common.startupView'] === 'last') {
    const last = readLastView()
    if (last && typeof last.fullPath === 'string' && last.fullPath.startsWith('/') && router.resolve(last.fullPath).matched.length) {
      const fullPath = resolveAllowedView(last.fullPath)
      return { fullPath, path: fullPath.split('?')[0].split('#')[0], collectionTab: last.collectionTab }
    }
  }
  const fullPath = resolveAllowedView(startupViewPaths[appSetting['common.startupView']] || '/songList/list')
  return { fullPath, path: fullPath }
}
// 开关在运行中被关闭时（含同步/外部修改设置），若当前正处于对应页面则立即离开
watch(() => [appSetting['download.enable'], appSetting['blive.enable']], () => {
  const next = resolveAllowedView(route.fullPath)
  if (next !== route.fullPath) void router.replace(next).catch(() => {})
})
const saveLastView = () => {
  if (awaitingStartupRoute || !route.fullPath || !route.fullPath.startsWith('/')) return
  try { localStorage.setItem(LAST_VIEW_KEY, JSON.stringify({ fullPath: route.fullPath, collectionTab: collectionTab.value })) } catch (_) {}
}
let awaitingStartupRoute = true
let startupTimer = null
let stopStartupWatch = null
const finishStartupRouting = () => {
  awaitingStartupRoute = false
  if (startupTimer) clearTimeout(startupTimer)
  startupTimer = null
  stopStartupWatch?.()
  stopStartupWatch = null
}
const releaseStartupRouting = () => { finishStartupRouting() }

onMounted(() => {
  document.getElementById('root').style.display = 'block'
  document.documentElement.classList.add('zune-root')
  // A previous LX session is restored asynchronously by useApp(). If it was
  // left on download/settings/etc, bring the user to the redesigned collection.
  // Any real pointer/keyboard interaction hands routing back immediately.
  window.addEventListener('pointerdown', releaseStartupRouting, { capture: true, once: true })
  window.addEventListener('keydown', releaseStartupRouting, { capture: true, once: true })
  stopStartupWatch = watch(() => [route.name, route.path], () => {
    if (!awaitingStartupRoute) return
    const target = getStartupTarget()
    if (target.collectionTab && isValidCollectionPivot(target.collectionTab) && collectionTab.value !== target.collectionTab) collectionTab.value = target.collectionTab
    if (route.path !== target.path) void router.replace(target.fullPath).catch(() => {})
  }, { immediate: true })
  void router.isReady().then(() => {
    if (!awaitingStartupRoute) return
    const target = getStartupTarget()
    if (target.collectionTab && isValidCollectionPivot(target.collectionTab)) collectionTab.value = target.collectionTab
    if (route.path !== target.path) void router.replace(target.fullPath).catch(() => {})
  })
  startupTimer = setTimeout(releaseStartupRouting, 5000)
  watch(() => route.fullPath, () => { saveLastView() })
  window.addEventListener('beforeunload', saveLastView)
})
onBeforeUnmount(() => {
  finishStartupRouting()
  window.removeEventListener('pointerdown', releaseStartupRouting, { capture: true })
  window.removeEventListener('keydown', releaseStartupRouting, { capture: true })
  window.removeEventListener('beforeunload', saveLastView)
})
</script>

<style lang="less">
// Restore the upstream global stylesheet (reset, variables, animations and
// shared helpers such as .scroll/.select/.hover). The Zune shell still owns
// the layout, but inherited LX components (modals, toasts, settings pages)
// rely on these base rules; dropping them made the pact modal transparent,
// unscrollable and pushed its action buttons out of view.
@import './assets/styles/index.less';
@import './assets/styles/zune.less';

html { height: 100vh; }
html, body { box-sizing: border-box; height: 100%; }
body { user-select: none; margin: 0; overflow: hidden; }
#root {
  height: 100%;
  position: relative;
  overflow: hidden;
  color: #1a171a;
  background: #11090f;
  box-sizing: border-box;
}
#root.zune-transparent { background: #11090f; }
#container.zune-app { position: relative; width: 100%; height: 100%; overflow: hidden; background: #fff; }
.zune-window { position: relative; width: 100%; height: 100%; overflow: hidden; }
#right.zune-right { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden; background: transparent; border-radius: 0; box-shadow: none; }
#view.zune-view { position: absolute; inset: 0; z-index: 1; overflow: hidden; }
#view.zune-view > .view-container { position: absolute !important; inset: 0; width: 100%; height: 100%; }
.zune-detail-open .zune-header,
.zune-detail-open .zune-playerbar { visibility: hidden; pointer-events: none; }
.disableAnimation * { transition: none !important; animation: none !important; }

/* LX dialogs and toast cards follow the Zune palette while keeping upstream logic. */
.zune-app .base-popup,
.zune-app .popup,
.zune-app .modal { font-family: var(--app-font-family); }
</style>
