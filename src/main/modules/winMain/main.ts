import { app, BrowserWindow, dialog, screen, session } from 'electron'
import path from 'node:path'
import { createTaskBarButtons, getWindowSizeInfo } from './utils'
import { getOSVersion, getPlatform, isLinux, isMac, isWin } from '@common/utils'
import { getProxy, openDevTools as handleOpenDevTools } from '@main/utils'
import { mainSend } from '@common/mainIpc'
import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'
import { sendFocus, sendTaskbarButtonClick } from './rendererEvent'
import { encodePath } from '@common/utils/electron'

let browserWindow: Electron.BrowserWindow | null = null
let isMiniPlayerMode = false
let savedNormalBounds: Electron.Rectangle | null = null
let savedMaximized = false
let saveSizeTimer: ReturnType<typeof setTimeout> | null = null

// 记忆普通（非最大化/非全屏/非 Mini Player）窗口的内容尺寸，落盘到配置并同步渲染层
const persistNormalWindowSize = () => {
  if (!browserWindow || isMiniPlayerMode) return
  if (browserWindow.isMaximized() || browserWindow.isFullScreen()) return
  const b = browserWindow.getBounds()
  const width = Math.max(1248, Math.round(b.width))
  const height = Math.max(786, Math.round(b.height))
  if (global.lx.appSetting['common.lastWindowWidth'] === width && global.lx.appSetting['common.lastWindowHeight'] === height) return
  global.lx.event_app.update_config({ 'common.lastWindowWidth': width, 'common.lastWindowHeight': height })
}

const winEvent = () => {
  if (!browserWindow) return

  browserWindow.on('close', event => {
    if (saveSizeTimer) {
      clearTimeout(saveSizeTimer)
      saveSizeTimer = null
    }
    persistNormalWindowSize()

    if (global.lx.isSkipTrayQuit || !global.lx.appSetting['tray.enable']) {
      browserWindow!.setProgressBar(-1)
      // global.lx.mainWindowClosed = true
      global.lx.event_app.main_window_close()
      return
    }

    event.preventDefault()
    browserWindow!.hide()
  })

  browserWindow.on('closed', () => {
    // global.lx.mainWindowClosed = true
    if (saveSizeTimer) {
      clearTimeout(saveSizeTimer)
      saveSizeTimer = null
    }
    browserWindow = null
  })

  // browserWindow.on('restore', () => {
  //   browserWindow.webContents.send('restore')
  // })
  browserWindow.on('focus', () => {
    sendFocus()
    global.lx.event_app.main_window_focus()
  })

  browserWindow.on('blur', () => {
    global.lx.event_app.main_window_blur()
  })
  browserWindow.on('enter-full-screen', () => {
    global.lx.event_app.main_window_fullscreen(true)
  })
  browserWindow.on('leave-full-screen', () => {
    global.lx.event_app.main_window_fullscreen(false)
    if (browserWindow && !isMiniPlayerMode) browserWindow.setResizable(true)
  })

  const sendMaxState = () => {
    if (!browserWindow) return
    mainSend(browserWindow, WIN_MAIN_RENDERER_EVENT_NAME.window_max_state, browserWindow.isMaximized())
    mainSend(browserWindow, WIN_MAIN_RENDERER_EVENT_NAME.win_state, getWinState())
  }
  browserWindow.on('maximize', sendMaxState)
  browserWindow.on('unmaximize', sendMaxState)
  browserWindow.on('restore', sendMaxState)
  browserWindow.on('resize', sendMaxState)
  browserWindow.on('resize', () => {
    if (saveSizeTimer) clearTimeout(saveSizeTimer)
    saveSizeTimer = setTimeout(() => {
      saveSizeTimer = null
      persistNormalWindowSize()
    }, 300)
  })
  browserWindow.on('enter-full-screen', sendMaxState)
  browserWindow.on('leave-full-screen', () => setTimeout(sendMaxState, 120))

  // https://github.com/electron/electron/issues/48859
  let isWindowShown = false
  const win = browserWindow
  const showWindowHandle = () => {
    if (isWindowShown || browserWindow !== win) return
    isWindowShown = true
    if (!global.envParams.cmdParams.hidden) {
      showWindow()
      setThumbarButtons()
    }
    global.lx.event_app.main_window_ready_to_show()
  }
  browserWindow.once('ready-to-show', showWindowHandle)
  if (process.platform == 'linux' && app.commandLine.getSwitchValue('ozone-platform') == 'wayland') {
    browserWindow.webContents.once('did-finish-load', showWindowHandle)
  }

  browserWindow.on('show', () => {
    global.lx.event_app.main_window_show()

    // 修复隐藏窗口后再显示时任务栏按钮丢失的问题
    setThumbarButtons()
  })
  browserWindow.on('hide', () => {
    global.lx.event_app.main_window_hide()
  })
}


export const createWindow = () => {
  closeWindow()
  isMiniPlayerMode = false
  savedNormalBounds = null
  savedMaximized = false
  const windowSizeInfo = getWindowSizeInfo(global.lx.appSetting['common.windowSizeId'])
  // 优先恢复上次关闭前的普通窗口尺寸（最大化关闭不恢复最大化，只取上次保存的普通尺寸）
  let initWidth = windowSizeInfo.width
  let initHeight = windowSizeInfo.height
  let hasLastWinSize = false
  const lastW = global.lx.appSetting['common.lastWindowWidth']
  const lastH = global.lx.appSetting['common.lastWindowHeight']
  if (lastW > 0 && lastH > 0) {
    hasLastWinSize = true
    const workArea = screen.getPrimaryDisplay().workAreaSize
    initWidth = Math.min(Math.max(1248, Math.round(lastW)), Math.max(1248, workArea.width))
    initHeight = Math.min(Math.max(786, Math.round(lastH)), Math.max(786, workArea.height))
  }

  const { shouldUseDarkColors, theme } = global.lx.theme
  const ses = session.fromPartition('persist:win-main')
  const proxy = getProxy()
  setSesProxy(ses, proxy?.host, proxy?.port)

  /**
   * Initial window options
   */
  const options: Electron.BrowserWindowConstructorOptions = {
    height: initHeight,
    useContentSize: true,
    width: initWidth,
    frame: false,
    thickFrame: true,
    transparent: false,
    hasShadow: true,
    // enableRemoteModule: false,
    // icon: join(global.__static, isWin ? 'icons/256x256.ico' : 'icons/512x512.png'),
    resizable: true,
    maximizable: true,
    fullscreenable: true,
    roundedCorners: true,
    show: false,
    webPreferences: {
      session: ses,
      nodeIntegrationInWorker: true,
      contextIsolation: false,
      webSecurity: false,
      nodeIntegration: true,
      sandbox: false,
      enableWebSQL: false,
      webgl: false,
      spellcheck: false, // 禁用拼写检查器
      webviewTag: true, // 直播间页内嵌哔哩哔哩网页
    },
  }
  options.backgroundColor = theme.colors['--color-primary-light-1000'] || '#171017'
  options.icon = path.join(global.staticPath, isWin ? 'icon.ico' : 'icon.png')
  if (global.lx.appSetting['common.startInFullscreen']) {
    options.fullscreen = true
    if (isLinux) options.resizable = true
  }
  browserWindow = new BrowserWindow(options)
  browserWindow.setMinimumSize(1248, 786)
  if (hasLastWinSize) browserWindow.setBounds({ x: browserWindow.getBounds().x, y: browserWindow.getBounds().y, width: initWidth, height: initHeight })

  const winURL = process.env.NODE_ENV !== 'production' ? 'http://localhost:9080' : `file://${path.join(encodePath(__dirname), 'index.html')}`
  void browserWindow.loadURL(winURL + `?os=${getPlatform()}&osver=${encodeURIComponent(getOSVersion())}&dt=${global.envParams.cmdParams.dt}&dark=${shouldUseDarkColors}&theme=${encodeURIComponent(JSON.stringify(theme))}`)

  winEvent()

  if (global.envParams.cmdParams.odt) handleOpenDevTools(browserWindow.webContents)

  // global.lx.mainWindowClosed = false
  // browserWindow.webContents.openDevTools()
  global.lx.event_app.main_window_created(browserWindow)
}

export const isExistWindow = (): boolean => !!browserWindow
export const isShowWindow = (): boolean => {
  if (!browserWindow) return false
  return browserWindow.isVisible() && (isWin ? true : browserWindow.isFocused())
}

export const closeWindow = () => {
  if (!browserWindow) return
  browserWindow.close()
}

const setSesProxy = (ses: Electron.Session, host?: string, port?: string | number) => {
  if (host) {
    void ses.setProxy({
      mode: 'fixed_servers',
      proxyRules: `http://${host}:${port}`,
    })
  } else {
    void ses.setProxy({
      mode: 'direct',
    })
  }
}
export const setProxy = () => {
  if (!browserWindow) return
  const proxy = getProxy()
  setSesProxy(browserWindow.webContents.session, proxy?.host, proxy?.port)
}


export const sendEvent = <T = any>(name: string, params?: T) => {
  if (!browserWindow) return
  mainSend(browserWindow, name, params)
}

export const showSelectDialog = async(options: Electron.OpenDialogOptions) => {
  if (!browserWindow) throw new Error('main window is undefined')
  return dialog.showOpenDialog(browserWindow, options)
}
export const showDialog = ({ type, message, detail }: Electron.MessageBoxSyncOptions) => {
  if (!browserWindow) return
  dialog.showMessageBoxSync(browserWindow, {
    type,
    message,
    detail,
  })
}
export const showSaveDialog = async(options: Electron.SaveDialogOptions) => {
  if (!browserWindow) throw new Error('main window is undefined')
  return dialog.showSaveDialog(browserWindow, options)
}
export const minimize = () => {
  if (!browserWindow) return
  browserWindow.minimize()
}
export const maximize = () => {
  if (!browserWindow || isMiniPlayerMode) return
  if (browserWindow.isMaximized()) browserWindow.unmaximize()
  else browserWindow.maximize()
}
export const unmaximize = () => {
  if (!browserWindow || isMiniPlayerMode) return
  browserWindow.unmaximize()
}
export const isMaximized = (): boolean => !!browserWindow?.isMaximized()
export interface WinStateInfo {
  maximized: boolean
  fullScreen: boolean
  mini: boolean
  bounds: Electron.Rectangle | null
}
export const getWinState = (): WinStateInfo => ({
  maximized: !!browserWindow?.isMaximized(),
  fullScreen: !!browserWindow?.isFullScreen(),
  mini: isMiniPlayerMode,
  bounds: browserWindow?.getBounds() || null,
})
export const toggleHide = () => {
  if (!browserWindow) return
  browserWindow.isVisible()
    ? browserWindow.hide()
    : browserWindow.show()
}
export const toggleMinimize = () => {
  if (!browserWindow) return
  if (browserWindow.isVisible()) {
    if (browserWindow.isMinimized()) browserWindow.restore()
    else browserWindow.minimize()
  } else browserWindow.show()
}
export const showWindow = () => {
  if (!browserWindow) return
  if (browserWindow.isVisible()) {
    if (browserWindow.isMinimized()) browserWindow.restore()
    else browserWindow.focus()
  } else browserWindow.show()
}
export const hideWindow = () => {
  if (!browserWindow) return
  browserWindow.hide()
}
export const setMiniPlayerWindow = (enable: boolean, alwaysOnTop: boolean): boolean => {
  if (!browserWindow) return false
  if (enable) {
    if (isMiniPlayerMode) {
      browserWindow.setAlwaysOnTop(!!alwaysOnTop, 'screen-saver')
      return true
    }
    if (browserWindow.isFullScreen()) browserWindow.setFullScreen(false)
    savedMaximized = browserWindow.isMaximized()
    savedNormalBounds = browserWindow.getNormalBounds()
    isMiniPlayerMode = true
    if (savedMaximized) browserWindow.unmaximize()
    // Mini Player 固定 170x250 逻辑像素（原版 340x500 @200% DPI），不可拖动更改大小
    const width = 170
    const height = 250
    browserWindow.setMaximizable(false)
    browserWindow.setResizable(false)
    // 固定内容区（渲染视口）精确为 170x250；setResizable(false) 已禁止用户缩放，最小尺寸仅作极小兜底避免边框余量放大窗口
    browserWindow.setMinimumSize(80, 100)
    const area = screen.getDisplayMatching(savedNormalBounds).workArea
    const x = Math.round(area.x + area.width - width - 36)
    const y = Math.round(area.y + 36)
    browserWindow.setPosition(x, y)
    browserWindow.setContentSize(width, height)
    browserWindow.show()
    browserWindow.focus()
    browserWindow.setAlwaysOnTop(!!alwaysOnTop, 'screen-saver')
    const [cw, ch] = browserWindow.getContentSize()
    if (cw !== width || ch !== height) browserWindow.setContentSize(width, height)
    browserWindow.setPosition(x, y)
  } else {
    if (!isMiniPlayerMode) return false
    const restoreBounds = savedNormalBounds ? { ...savedNormalBounds, width: Math.max(1248, savedNormalBounds.width), height: Math.max(786, savedNormalBounds.height) } : null
    const restoreMaximized = savedMaximized
    isMiniPlayerMode = false
    savedNormalBounds = null
    savedMaximized = false

    browserWindow.setAlwaysOnTop(false)
    browserWindow.setResizable(true)
    browserWindow.setMaximizable(true)
    browserWindow.setMinimumSize(1248, 786)
    if (restoreMaximized) {
      if (restoreBounds && !browserWindow.isMaximized()) browserWindow.setBounds(restoreBounds)
      browserWindow.maximize()
    } else {
      if (browserWindow.isMaximized()) browserWindow.unmaximize()
      if (restoreBounds) browserWindow.setBounds(restoreBounds)
    }
  }
  return isMiniPlayerMode
}

export const setWindowBounds = (options: Partial<Electron.Rectangle>) => {
  // Mini Player 固定尺寸；最大化/全屏下不允许通过边缘拖拽改变外框
  if (!browserWindow || isMiniPlayerMode || browserWindow.isMaximized() || browserWindow.isFullScreen()) return
  const next: Partial<Electron.Rectangle> = {}
  if (options.x != null) next.x = Math.round(options.x)
  if (options.y != null) next.y = Math.round(options.y)
  if (options.width != null) next.width = Math.max(1248, Math.round(options.width))
  if (options.height != null) next.height = Math.max(786, Math.round(options.height))
  browserWindow.setBounds(next, false)
}
export const setProgressBar = (progress: number, options?: Electron.ProgressBarOptions) => {
  if (!browserWindow) return
  browserWindow.setProgressBar(progress, options)
}
export const setIgnoreMouseEvents = (ignore: boolean, options?: Electron.IgnoreMouseEventsOptions) => {
  if (!browserWindow) return
  browserWindow.setIgnoreMouseEvents(ignore, options)
}
export const toggleDevTools = () => {
  if (!browserWindow) return
  if (browserWindow.webContents.isDevToolsOpened()) {
    browserWindow.webContents.closeDevTools()
  } else {
    handleOpenDevTools(browserWindow.webContents)
  }
}

export const setFullScreen = (isFullscreen: boolean): boolean => {
  if (!browserWindow) return false
  // https://github.com/any-listen/any-listen/issues/190
  // in electron ^41.2.0, windows -dt mode need to set resizable to true before setting full screen
  if (!!global.envParams.cmdParams.dt || isLinux) {
    // linux 需要先设置为可调整窗口大小才能全屏
    if (isFullscreen) {
      browserWindow.setResizable(true)
      browserWindow.setFullScreen(isFullscreen)
    } else {
      browserWindow.setFullScreen(isFullscreen)
      if (!isMac && !isMiniPlayerMode) browserWindow.setResizable(true)
    }
  } else {
    browserWindow.setFullScreen(isFullscreen)
    if (!isFullscreen && !isMiniPlayerMode) browserWindow.setResizable(true)
  }
  return isFullscreen
}

const taskBarButtonFlags: LX.TaskBarButtonFlags = {
  empty: true,
  collect: false,
  play: false,
  next: true,
  prev: true,
}
export const setThumbarButtons = ({ empty, collect, play, next, prev }: LX.TaskBarButtonFlags = taskBarButtonFlags) => {
  if (!isWin || !browserWindow) return
  taskBarButtonFlags.empty = empty
  taskBarButtonFlags.collect = collect
  taskBarButtonFlags.play = play
  taskBarButtonFlags.next = next
  taskBarButtonFlags.prev = prev
  browserWindow.setThumbarButtons(createTaskBarButtons(taskBarButtonFlags, action => {
    sendTaskbarButtonClick(action)
  }))
}

export const setThumbnailClip = (region: Electron.Rectangle) => {
  if (!browserWindow) return
  browserWindow.setThumbnailClip(region)
}


export const clearCache = async() => {
  if (!browserWindow) throw new Error('main window is undefined')
  // 缓存后端异常时（net::ERR_FAILED）忽略错误，避免设置页报错
  await browserWindow.webContents.session.clearCache().catch((err: Error) => {
    console.error('clear cache failed:', err.message)
  })
}

export const getCacheSize = async() => {
  if (!browserWindow) throw new Error('main window is undefined')
  // 缓存后端异常时（net::ERR_FAILED）返回 0，避免设置页报错
  return browserWindow.webContents.session.getCacheSize().catch((err: Error) => {
    console.error('get cache size failed:', err.message)
    return 0
  })
}

export const getWebContents = (): Electron.WebContents => {
  if (!browserWindow) throw new Error('main window is undefined')
  return browserWindow.webContents
}
