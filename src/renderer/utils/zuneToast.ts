// 与 QuickPlay 锁定提示完全同款的全局 Zune 黑底粉边提示框（由 ZuneHeader 监听渲染）
export const showZuneToast = (text: string) => {
  try {
    window.dispatchEvent(new CustomEvent('zune-toast', { detail: text }))
  } catch (_) {}
}
