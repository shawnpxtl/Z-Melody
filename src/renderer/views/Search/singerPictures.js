import { httpFetch } from '@renderer/utils/request'
import { searchCatalog } from './catalog'

const cache = new Map()
const pending = new Map()

const validSources = ['kw', 'wy', 'kg', 'tx', 'mg']
const normalizeName = value => String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, '')

const normalizeImg = img => {
  if (typeof img !== 'string' || !/^https?:\/\//i.test(img)) return ''
  return img.replace(/^http:/i, 'https:').replace('{size}', '240')
}

const fetchPictureById = async(source, id) => {
  const url = source === 'kg'
    ? 'https://mobiles.kugou.com/api/v3/singer/info?format=json&singerid=' + id
    : 'https://c.musicapp.migu.cn/MIGUM2.0/v1.0/content/resourceinfo.do?resourceType=2002&resourceId=' + id
  const { body } = await httpFetch(url, { timeout: 4500 }).promise
  let img
  if (source === 'kg') {
    if (body?.status != 1 || (body.data?.singerid != null && String(body.data.singerid) !== id)) return ''
    img = body.data?.imgurl
  } else {
    const singer = body?.resource?.find(item => String(item.singerId) === id)
    img = singer?.imgs?.find(item => item.img)?.img || singer?.miguSingerPicItems?.find(item => item.img)?.img
  }
  return normalizeImg(img)
}

const fetchPictureBySearch = async(source, name, rawId) => {
  const order = validSources.includes(source)
    ? [source, ...validSources.filter(s => s !== source)]
    : validSources
  // 优先当前音源搜索，失败时回退其它主流音源补图
  const primary = await searchCatalog(order[0], 'artist', name, 1).catch(() => null)
  const matchIn = (list) => {
    if (!Array.isArray(list) || !list.length) return ''
    const target = normalizeName(name)
    const pick = list.find(item => rawId && String(item.rawId) === String(rawId) && normalizeImg(item.img)) ||
      list.find(item => normalizeName(item.name) === target && normalizeImg(item.img)) ||
      list.find(item => item.name && target && normalizeName(item.name).includes(target) && normalizeImg(item.img))
    return pick ? normalizeImg(pick.img) : ''
  }
  const fromPrimary = matchIn(primary?.list)
  if (fromPrimary) return fromPrimary
  for (const fallbackSource of order.slice(1)) {
    try {
      const res = await searchCatalog(fallbackSource, 'artist', name, 1)
      const found = matchIn(res.list)
      if (found) return found
    } catch {
      // 尝试下一个音源
    }
  }
  return ''
}

export const getCachedSingerPicture = (source, name, rawId) => {
  if (rawId && cache.has('id:' + source + ':' + rawId)) return cache.get('id:' + source + ':' + rawId)
  if (name && cache.has('name:' + source + ':' + normalizeName(name))) return cache.get('name:' + source + ':' + normalizeName(name))
  return ''
}

// 按歌手名（优先匹配歌手 ID）获取头像，支持全部音源并带缓存与并发去重
export const getSingerPicture = (source, name, rawId) => {
  const cleanSource = validSources.includes(source) ? source : 'kw'
  const cleanName = String(name || '').trim()
  const key = cleanName ? 'name:' + cleanSource + ':' + normalizeName(cleanName) : 'id:' + cleanSource + ':' + rawId
  if (!cleanName && !rawId) return Promise.resolve('')
  if (cache.has(key)) return Promise.resolve(cache.get(key))
  if (pending.has(key)) return pending.get(key)
  const request = (async() => {
    let img = ''
    if (rawId && (cleanSource === 'kg' || cleanSource === 'mg') && /^\d+$/.test(String(rawId))) {
      img = await fetchPictureById(cleanSource, String(rawId)).catch(() => '')
    }
    if (!img && cleanName) img = await fetchPictureBySearch(cleanSource, cleanName, rawId).catch(() => '')
    if (img) {
      if (cache.size >= 400) cache.delete(cache.keys().next().value)
      cache.set(key, img)
      if (cleanName) cache.set('name:' + cleanSource + ':' + normalizeName(cleanName), img)
      if (rawId) cache.set('id:' + cleanSource + ':' + rawId, img)
    }
    return img
  })().finally(() => pending.delete(key))
  pending.set(key, request)
  return request
}

// 补齐搜索/歌手候选列表未返回的头像（所有音源），不阻塞列表打开
export const fillSingerPictures = async(list, isCurrent) => {
  const queue = list.filter(item => !item.img && item.source !== 'all' && !String(item.source || '').startsWith('mf__') && item.name)
  const worker = async() => {
    while (queue.length && isCurrent()) {
      const item = queue.shift()
      try {
        const img = await getSingerPicture(item.source, item.name, item.rawId)
        if (isCurrent() && img && !item.img) item.img = img
      } catch {
        // 歌手资料接口暂时不可用时保持占位图，避免裂图
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(queue.length, 4) }, worker))
}
