<template>
  <div :class="$style.container">
    <div v-show="!props.listInfo.noItemLabel" ref="dom_list_ref" :class="[$style.listContent, props.catalog ? $style.catalogCards : '']" class="scroll">
      <ul>
        <li v-for="item in props.listInfo.list" :key="item.id" :class="$style.item" @click="toDetail(item)" @contextmenu="openCardMenu($event, item)">
          <div :class="$style.image">
            <img v-if="item.img && !brokenImgs.has(item.img)" :class="$style.img" loading="lazy" decoding="async" :src="item.img" @error="markImgBroken(item.img)">
            <div v-else :class="[$style.img, $style.imgFallback]" aria-hidden="true"><span>{{ (item.name || '♪').slice(0, 1) }}</span></div>
          </div>
          <div :class="$style.desc">
            <h4>{{ item.name }}</h4>
            <div>
              <p v-if="item.author" :class="$style.author">{{ item.author }}</p>
              <p v-if="item.time" :class="$style.time">{{ item.time }}</p>
              <div :class="$style.songlist_info">
                <span v-if="item.total != null"><svg-icon name="music" />{{ item.total }}</span>
                <span v-if="item.play_count != null"><svg-icon name="headphones" />{{ item.play_count }}</span>
                <span v-if="visibleSource">{{ item.source }}</span>
              </div>
            </div>
          </div>
        </li>
        <li v-for="(i, index) in 6" :key="index" :class="$style.item" style="margin-bottom: 0;height: 0;" />
      </ul>
      <div :class="$style.pagination">
        <material-pagination :count="props.listInfo.total" :limit="props.listInfo.limit" :page="props.listInfo.page" @btn-click="togglePage" />
      </div>
    </div>
    <transition enter-active-class="animated fadeIn" leave-active-class="animated fadeOut">
      <div v-show="props.listInfo.noItemLabel" :class="$style.noitem">
        <p v-text="props.listInfo.noItemLabel" />
      </div>
    </transition>
    <base-menu v-model="cardMenuShow" :menus="cardMenus" :xy="cardMenuLoc" item-name="name" @menu-click="onCardMenuClick" />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from '@common/utils/vueTools'
import type { ListInfo, ListInfoItem } from '@renderer/store/songList/state'
import { useRoute, useRouter } from '@common/utils/vueRouter'
import { pinCatalogAlbumToQuickPlay, pinOnlineListToQuickPlay, PIN_MENU_LABEL } from '@renderer/components/zune/quickPlayPins'


const props = withDefaults(defineProps<{
  listInfo: ListInfo
  catalog?: boolean
  visibleSource?: boolean
  pinKind?: string
}>(), {
  visibleSource: false,
  pinKind: 'playlist',
})

const cardMenuShow = ref(false)
const brokenImgs = reactive(new Set<string>())
const markImgBroken = (src: string) => { if (src) brokenImgs.add(src) }
const cardMenuLoc = reactive({ x: 0, y: 0 })
const cardMenuTarget = ref<ListInfoItem | null>(null)
const cardMenus = computed(() => {
  const items: Array<{ name: string, action: string }> = [
    { name: props.pinKind === 'album' ? '查看专辑' : '打开歌单详情', action: 'open' },
  ]
  if (props.pinKind !== 'none') items.push({ name: PIN_MENU_LABEL, action: 'pinQuickPlay' })
  return items
})
const openCardMenu = (event: MouseEvent, item: ListInfoItem) => {
  event.preventDefault()
  event.stopPropagation()
  cardMenuTarget.value = item
  cardMenuLoc.x = event.pageX
  cardMenuLoc.y = event.pageY
  cardMenuShow.value = true
}
const onCardMenuClick = (menu: { action?: string }) => {
  cardMenuShow.value = false
  const target = cardMenuTarget.value
  if (!menu || !target) return
  if (menu.action === 'open') {
    toDetail(target)
  } else if (menu.action === 'pinQuickPlay') {
    if (props.pinKind === 'album') {
      pinCatalogAlbumToQuickPlay(target as unknown as Record<string, unknown>)
    } else {
      pinOnlineListToQuickPlay({
        id: target.id as string | number,
        source: target.source as string,
        name: target.name,
        img: target.img,
        author: target.author,
      })
    }
  }
}

const router = useRouter()
const route = useRoute()

const dom_list_ref = ref<HTMLElement | null>(null)

const emit = defineEmits(['toggle-page', 'select'])


const togglePage = (page: number) => {
  emit('toggle-page', page)
}

const toDetail = (info: ListInfoItem) => {
  if (props.catalog) {
    emit('select', info)
    return
  }
  void router.push({
    path: '/songList/detail',
    query: {
      source: info.source,
      id: info.id,
      picUrl: info.img,
      fromName: route.name as string,
    },
  })
}

defineExpose({
  scrollTo(top: number) {
    dom_list_ref.value?.scrollTo({
      top,
      // behavior: 'smooth',
    })
  },
  getScrollTop() {
    return dom_list_ref.value?.scrollTop ?? 0
  },
})


</script>


<style lang="less" module>
@import '@renderer/assets/styles/layout.less';
.container {
  overflow: hidden;
  height: 100%;
  display: flex;
  flex-flow: column nowrap;
  position: relative;
}

.listContent {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: column nowrap;
  font-size: 14px;
  box-sizing: border-box;
  padding: 15px calc(var(--zune-page-right) - 8px) 0 var(--zune-page-left);

  &.catalogCards {
    padding: 15px calc(var(--zune-page-right) - 8px) 0 var(--zune-page-left);
  }

  ul {
    display: flex;
    flex-flow: row wrap;
    justify-content: space-between;
  }
}
.item {
  max-width: 360px;
  width: 32%;
  box-sizing: border-box;
  display: flex;
  // flex-flow: column nowrap;
  // padding: 10px;
  margin-bottom: 20px;
  cursor: pointer;
  transition: opacity @transition-normal;
  &:hover {
    opacity: .7;
  }
}
.image {
  flex: none;
  width: 40%;
  display: flex;
  background-position: center;
  background-size: cover;
  border-radius: 4px;
  overflow: hidden;
  opacity: .9;
  aspect-ratio: 1 / 1;

  box-shadow: 0 0 2px 0 rgba(0,0,0,.2);
}
.img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.imgFallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #f3e7ee 0%, #e4d6e0 100%);
  color: #b47b9c;
  span {
    font-size: 38px;
    font-weight: 300;
    line-height: 1;
  }
}

.desc {
  flex: auto;
  padding: 2px 15px 2px 7px;
  overflow: hidden;
  h4 {
    font-size: 14px;
    // height: 2.6em;
    text-align: justify;
    line-height: 1.3;
    .mixin-ellipsis-2();
  }
}
.songlist_info {
  display: flex;
  flex-flow: row nowrap;
  gap: 15px;
  margin-top: 8px;
  font-size: 12px;
  .mixin-ellipsis-1();
  text-align: justify;
  line-height: 1.2;
  // text-indent: 24px;
  color: var(--color-font-label);
  svg {
    margin-right: 2px;
  }
}
.author {
  margin-top: 6px;
  font-size: 12px;
  .mixin-ellipsis-1();
  text-align: justify;
  line-height: 1.3;
  // text-indent: 24px;
  color: var(--color-font-label);
}
.time {
  margin-top: 3px;
  font-size: 12px;
  .mixin-ellipsis-1();
  text-align: justify;
  line-height: 1.3;
  // text-indent: 24px;
  color: var(--color-font-label);
}
.pagination {
  text-align: center;
  padding: 15px 0;
  // left: 50%;
  // transform: translateX(-50%);
}
.noitem {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  width: 100%;
  display: flex;
  flex-flow: column nowrap;
  justify-content: center;
  align-items: center;
  // background-color: var(--color-000);

  p {
    font-size: 24px;
    color: var(--color-font-label);
  }
}

</style>
