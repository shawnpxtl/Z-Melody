import { ref } from '@common/utils/vueTools'
import { rendererInvoke, rendererOn } from '@common/rendererIpc'
import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'

export interface WinStatePayload {
  maximized: boolean
  fullScreen: boolean
  mini: boolean
  bounds: { x: number, y: number, width: number, height: number } | null
}

export const isWindowMaximized = ref(false)
export const isWindowFullScreen = ref(false)

rendererOn<boolean>(WIN_MAIN_RENDERER_EVENT_NAME.window_max_state, ({ params }) => {
  isWindowMaximized.value = !!params
})

rendererOn<WinStatePayload>(WIN_MAIN_RENDERER_EVENT_NAME.win_state, ({ params }) => {
  if (!params) return
  isWindowMaximized.value = !!params.maximized
  isWindowFullScreen.value = !!params.fullScreen
})

export const syncWindowMaximized = async(): Promise<void> => {
  try {
    const state = await rendererInvoke<Record<string, never>, WinStatePayload>(WIN_MAIN_RENDERER_EVENT_NAME.get_win_state, {})
    if (state) {
      isWindowMaximized.value = !!state.maximized
      isWindowFullScreen.value = !!state.fullScreen
      return
    }
  } catch (_) {}
  try {
    isWindowMaximized.value = !!(await rendererInvoke<Record<string, never>, boolean>(WIN_MAIN_RENDERER_EVENT_NAME.get_max_state, {}))
  } catch (_) {}
}
