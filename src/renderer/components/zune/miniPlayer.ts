import { ref } from '@common/utils/vueTools'
import { appSetting } from '@renderer/store/setting'
import { setShowPlayerDetail } from '@renderer/store/player/action'
import { setMiniPlayerWindow } from '@renderer/utils/ipc'

export const isMiniPlayer = ref(false)

export const setMiniPlayerMode = async(enable: boolean): Promise<boolean> => {
  if (enable) setShowPlayerDetail(false)
  const result = await setMiniPlayerWindow(enable, !!appSetting['miniPlayer.alwaysOnTop']).catch(() => enable)
  isMiniPlayer.value = !!result
  return isMiniPlayer.value
}

