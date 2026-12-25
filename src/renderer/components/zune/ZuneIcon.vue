<!-- eslint-disable -->
<template>
  <svg
    class="zune-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    :fill="isSolid ? 'currentColor' : 'none'"
    :stroke="isSolid ? 'none' : 'currentColor'"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="name === 'back'"><path d="M20 12H4M10.5 5.5 4 12l6.5 6.5" /></template>
    <template v-else-if="name === 'arrow-right'"><path d="M4 12h16M13.5 5.5 20 12l-6.5 6.5" /></template>
    <template v-else-if="name === 'search'"><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 4.6 4.6" /></template>
    <template v-else-if="name === 'heart'"><path d="M20.7 5.7a5 5 0 0 0-7.1 0L12 7.3l-1.6-1.6a5 5 0 0 0-7.1 7.1L12 21l8.7-8.2a5 5 0 0 0 0-7.1Z" /></template>
    <template v-else-if="name === 'phone'"><rect x="6.2" y="2.5" width="11.6" height="19" rx="1.2" /><path d="M10 5.2h4" /></template>
    <template v-else-if="name === 'disc'"><circle cx="12" cy="12" r="8.6" /><circle cx="12" cy="12" r="3.4" /><circle cx="14.8" cy="9.5" r=".4" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'playlist'"><path d="M7.5 4.5h13v16.5h-13zM10.5 8.5h7M10.5 12h7M10.5 15.5h4.2" /><circle cx="3.5" cy="8.5" r=".8" fill="currentColor" stroke="none" /><circle cx="3.5" cy="12" r=".8" fill="currentColor" stroke="none" /><circle cx="3.5" cy="15.5" r=".8" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'repeat'"><path d="m17 2.5 3.7 3.7-3.7 3.8" /><path d="M3.6 11.4V9.5a3.3 3.3 0 0 1 3.3-3.3h13.3" /><path d="m7 21.5-3.7-3.7 3.7-3.8" /><path d="M20.4 12.6v1.9a3.3 3.3 0 0 1-3.3 3.3H3.8" /></template>
    <template v-else-if="name === 'shuffle'"><path d="M3 7h3.2c4.6 0 7.1 10 11.6 10H21M3 17h3.2c1.5 0 2.8-1.1 4-2.5M21 7h-3.2c-1.6 0-3 1.3-4.2 2.8" /><path d="m18 4 3 3-3 3M18 14l3 3-3 3" /></template>
    <template v-else-if="name === 'prev'"><path d="M20 4.8 9.6 12 20 19.2ZM12.5 4.8 2.1 12l10.4 7.2Z" /></template>
    <template v-else-if="name === 'next'"><path d="M4 4.8 14.4 12 4 19.2ZM11.5 4.8 21.9 12 11.5 19.2Z" /></template>
    <template v-else-if="name === 'pause'"><rect x="6.2" y="4" width="4.2" height="16" rx=".5" /><rect x="13.6" y="4" width="4.2" height="16" rx=".5" /></template>
    <template v-else-if="name === 'play'"><path d="M7.2 4.2a.8.8 0 0 1 1.2-.7l11.4 7.8a.8.8 0 0 1 0 1.4L8.4 20.5a.8.8 0 0 1-1.2-.7Z" /></template>
    <template v-else-if="name === 'list-bars'"><rect x="2.5" y="5" width="2.4" height="2.2" rx=".4" /><rect x="2.5" y="10.9" width="2.4" height="2.2" rx=".4" /><rect x="2.5" y="16.8" width="2.4" height="2.2" rx=".4" /><rect x="7" y="5" width="14.5" height="2.2" rx=".3" /><rect x="7" y="10.9" width="14.5" height="2.2" rx=".3" /><rect x="7" y="16.8" width="14.5" height="2.2" rx=".3" /></template>
    <template v-else-if="name === 'maximize'"><rect x="5" y="5" width="14" height="14" rx=".5" /></template>
    <template v-else-if="name === 'restore'"><path d="M8 8h11v11H8zM5 16V5h11" /></template>
    <template v-else-if="name === 'minimize'"><path d="M5 12h14" /></template>
    <template v-else-if="name === 'close'"><path d="m5 5 14 14M19 5 5 19" /></template>
    <template v-else-if="name === 'platform'"><rect x="3.2" y="4.5" width="17.6" height="11.2" rx="1.4" /><path d="M8 19.2h8M12 15.7v3.5" /></template>
    <template v-else-if="name === 'headphones'"><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="13" width="4" height="7" rx="1.6" /><rect x="17" y="13" width="4" height="7" rx="1.6" /></template>
    <template v-else-if="name === 'lyrics'"><path d="M5 6.5h14M5 11.5h10M5 16.5h7" /></template>
    <template v-else-if="name === 'sliders'"><path d="M4 6.5h8.7M17.3 6.5H20M4 12h1.7M10.3 12H20M4 17.5h7.7M16.3 17.5H20" /><circle cx="15" cy="6.5" r="2.3" /><circle cx="8" cy="12" r="2.3" /><circle cx="14" cy="17.5" r="2.3" /></template>
    <template v-else-if="name === 'dots'"><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></template>
    <template v-else-if="name === 'spark'"><path d="M12 2.5 14 9l6.5 2-6.5 2-2 6.5-2-6.5-6.5-2L10 9Z" /></template>
    <template v-else><circle cx="12" cy="12" r="8" /></template>
  </svg>
</template>

<script setup>
/* eslint-disable */
import { computed } from '@common/utils/vueTools'

const props = defineProps({
  name: { type: String, default: '' },
  size: { type: [Number, String], default: 24 },
  strokeWidth: { type: [Number, String], default: 1.8 },
})

const solidIcons = new Set(['prev', 'next', 'pause', 'play', 'list-bars'])
const isSolid = computed(() => solidIcons.has(props.name) || (props.name === 'heart' && Number(props.strokeWidth) === 0))
</script>

<style scoped>
.zune-icon { display: block; flex: none; overflow: visible; }
</style>
