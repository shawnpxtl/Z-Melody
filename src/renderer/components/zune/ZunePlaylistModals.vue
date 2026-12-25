<!-- eslint-disable -->
<template>
  <playlist-sync-modal
    :visible="playlistModal === 'sync'"
    teleport="#root"
    @update:visible="handleSyncVisible"
  />
  <list-update-modal
    :visible="playlistModal === 'update'"
    teleport="#root"
    @update:visible="handleUpdateVisible"
  />

  <teleport to="body">
    <div v-if="playlistModal === 'new' || playlistModal === 'rename'" class="zune-nl-mask" @mousedown.self="cancelNew">
      <div class="zune-nl-card" role="dialog" aria-modal="true" :aria-label="playlistModal === 'rename' ? '重命名列表' : '新建列表'">
        <div class="zune-nl-head">
          <h3>{{ playlistModal === 'rename' ? '重命名列表' : '新建列表' }}</h3>
          <button type="button" class="zune-nl-x" ignore-tip aria-label="关闭" title="关闭" @click="cancelNew">×</button>
        </div>

        <template v-if="playlistModal === 'new'">
          <label class="zune-nl-label" for="zune-new-list-name">歌单名称</label>
          <input
            id="zune-new-list-name"
            ref="nameInput"
            v-model="name"
            type="text"
            class="zune-nl-input"
            maxlength="60"
            placeholder="输入歌单名称"
            autocomplete="off"
            @keydown.enter="confirmNew"
            @keydown.esc="cancelNew"
          >

          <div class="zune-nl-label">歌单封面图</div>
          <div class="zune-nl-coverRow">
            <img :src="coverPreview || DEFAULT_LIST_COVER" class="zune-nl-cover" alt="封面预览" draggable="false">
            <div class="zune-nl-coverBtns">
              <button type="button" ignore-tip class="zune-nl-secondary" @click="triggerPick">选择图片</button>
              <button v-if="coverDataUrl" type="button" ignore-tip class="zune-nl-textBtn" @click="clearCover">恢复默认</button>
              <small>支持 JPG / PNG / WebP，留空则使用缺省封面</small>
            </div>
          </div>
          <input ref="fileInput" type="file" accept="image/*" style="display: none" @change="handleFileChange">
        </template>

        <template v-else>
          <label class="zune-nl-label" for="zune-rename-list-name">歌单名称</label>
          <input
            id="zune-rename-list-name"
            ref="nameInput"
            v-model="name"
            type="text"
            class="zune-nl-input"
            maxlength="60"
            placeholder="输入新的歌单名称"
            autocomplete="off"
            @keydown.enter="confirmRename"
            @keydown.esc="cancelNew"
          >
        </template>

        <p v-if="errorMsg" class="zune-nl-error">{{ errorMsg }}</p>

        <div class="zune-nl-footer">
          <button type="button" ignore-tip class="zune-nl-cancel" :disabled="submitting" @click="cancelNew">取消</button>
          <button
            type="button"
            ignore-tip
            class="zune-nl-ok"
            :disabled="submitting || !name.trim()"
            @click="playlistModal === 'rename' ? confirmRename() : confirmNew()"
          >
            {{ submitting ? '提交中…' : (playlistModal === 'rename' ? '确认修改' : '确认添加') }}
          </button>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
/* eslint-disable */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from '@common/utils/vueTools'
import PlaylistSyncModal from '@renderer/views/List/MyList/components/PlaylistSyncModal.vue'
import ListUpdateModal from '@renderer/views/List/MyList/components/ListUpdateModal.vue'
import { userLists } from '@renderer/store/list/state'
import { createUserList, updateUserList } from '@renderer/store/list/action'
import {
  playlistModal,
  selectedPlaylistId,
  renameTargetList,
  setCustomListCover,
  DEFAULT_LIST_COVER,
} from './collectionTabs'

const name = ref('')
const coverDataUrl = ref('')
const coverPreview = ref('')
const errorMsg = ref('')
const submitting = ref(false)
const nameInput = ref<HTMLInputElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

watch(playlistModal, async kind => {
  if (kind !== 'new' && kind !== 'rename') return
  name.value = kind === 'rename' ? (renameTargetList.value?.name || '') : ''
  coverDataUrl.value = ''
  coverPreview.value = ''
  errorMsg.value = ''
  submitting.value = false
  await nextTick()
  nameInput.value?.focus()
  if (kind === 'rename') nameInput.value?.select()
}, { immediate: true })

const handleSyncVisible = (v: boolean) => { if (!v && playlistModal.value === 'sync') playlistModal.value = null }
const handleUpdateVisible = (v: boolean) => { if (!v && playlistModal.value === 'update') playlistModal.value = null }

const cancelNew = () => {
  if (submitting.value) return
  playlistModal.value = null
}

const handleGlobalKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && (playlistModal.value === 'new' || playlistModal.value === 'rename')) cancelNew()
}
onMounted(() => window.addEventListener('keydown', handleGlobalKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleGlobalKeydown))

const triggerPick = () => { fileInput.value?.click() }
const clearCover = () => { coverDataUrl.value = ''; coverPreview.value = ''; if (fileInput.value) fileInput.value.value = '' }

const handleFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    const src = String(reader.result || '')
    const img = new Image()
    img.onload = () => {
      const maxSize = 320
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
      const w = Math.max(1, Math.round(img.width * scale))
      const h = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, 0, 0, w, h)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.86)
      coverDataUrl.value = dataUrl
      coverPreview.value = dataUrl
    }
    img.src = src
  }
  reader.readAsDataURL(file)
}

const confirmNew = async () => {
  if (submitting.value) return
  const trimmed = name.value.trim()
  if (!trimmed) { errorMsg.value = '请输入歌单名称'; return }
  if (userLists.some(l => l.name === trimmed)) { errorMsg.value = '已存在同名歌单，请换一个名称'; return }
  submitting.value = true
  errorMsg.value = ''
  try {
    const id = `userlist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    await createUserList({ name: trimmed, id })
    if (coverDataUrl.value) setCustomListCover(id, coverDataUrl.value)
    selectedPlaylistId.value = id
    playlistModal.value = null
  } catch (err: any) {
    console.error('[zune] create list failed', err)
    errorMsg.value = err?.message ? `创建失败：${err.message}` : '创建歌单失败，请稍后重试'
    submitting.value = false
  }
}

const confirmRename = async () => {
  if (submitting.value) return
  const target = renameTargetList.value
  const trimmed = name.value.trim()
  if (!target) { playlistModal.value = null; return }
  if (!trimmed) { errorMsg.value = '请输入歌单名称'; return }
  if (userLists.some(l => l.id !== target.id && l.name === trimmed)) { errorMsg.value = '已存在同名歌单，请换一个名称'; return }
  submitting.value = true
  errorMsg.value = ''
  try {
    await updateUserList([{ ...target, name: trimmed }])
    playlistModal.value = null
  } catch (err: any) {
    console.error('[zune] rename list failed', err)
    errorMsg.value = err?.message ? `重命名失败：${err.message}` : '重命名失败，请稍后重试'
    submitting.value = false
  }
}
</script>

<style>
.zune-nl-mask {
  position: fixed;
  inset: 0;
  z-index: 20000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(26, 16, 25, .34);
  -webkit-app-region: no-drag;
  font-family: 'Segoe UI', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif;
}
.zune-nl-card {
  width: min(440px, 90vw);
  box-sizing: border-box;
  padding: 26px 30px 24px;
  background: #fff;
  border: 1px solid #eee6ec;
  box-shadow: 0 24px 70px rgba(40, 12, 34, .24);
  color: #1c181c;
  -webkit-app-region: no-drag;
  user-select: text;
  *, *::before, *::after { box-sizing: border-box; }
}
.zune-nl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
  h3 { margin: 0; font-size: 24px; font-weight: 300; letter-spacing: .04em; color: #1c181c; }
}
.zune-nl-x {
  width: 30px; height: 30px; padding: 0; border: 0; background: transparent;
  color: #969296; font-size: 24px; line-height: 1; cursor: pointer;
  -webkit-app-region: no-drag; pointer-events: auto;
  &:hover { color: var(--color-primary); }
}
.zune-nl-label {
  display: block;
  margin: 14px 0 7px;
  font-size: 13px;
  color: #6f6970;
  letter-spacing: .04em;
}
.zune-nl-input {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  border: 1px solid #cfc9ce;
  outline: 0;
  background: #fff;
  color: #1c181c;
  font: inherit;
  font-size: 14px;
  &:focus { border-color: var(--color-primary); box-shadow: 0 0 0 2px var(--color-primary-alpha-900); }
}
.zune-nl-coverRow { display: flex; align-items: center; gap: 16px; }
.zune-nl-cover {
  flex: none; width: 82px; height: 82px; object-fit: cover; display: block;
  border: 1px solid #eee7ee; background: #fdeef6;
}
.zune-nl-coverBtns {
  display: flex; flex-direction: column; align-items: flex-start; gap: 7px;
  small { color: #a29ca2; font-size: 12px; }
}
.zune-nl-secondary {
  padding: 6px 16px; border: 1px solid #d8d1d8; background: #fff; color: #4b444c;
  font: inherit; font-size: 13px; cursor: pointer;
  &:hover { border-color: var(--color-primary); color: var(--color-primary); }
}
.zune-nl-textBtn {
  padding: 0; border: 0; background: transparent; color: var(--color-primary); font-size: 12px; cursor: pointer;
  &:hover { text-decoration: underline; }
}
.zune-nl-error { margin: 12px 0 0; color: var(--color-primary); font-size: 12px; }
.zune-nl-footer {
  display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px;
}
.zune-nl-cancel, .zune-nl-ok {
  min-width: 96px; height: 36px; padding: 0 18px; font: inherit; font-size: 14px; cursor: pointer;
  -webkit-app-region: no-drag;
  &:disabled { opacity: .5; cursor: not-allowed; }
}
.zune-nl-cancel { border: 1px solid #d8d1d8; background: #fff; color: #4b444c; &:hover:not(:disabled) { color: #1c181c; } }
.zune-nl-ok { border: 1px solid var(--color-primary); background: var(--color-primary); color: #fff; &:hover:not(:disabled) { background: var(--color-primary-dark-100); } }
</style>
