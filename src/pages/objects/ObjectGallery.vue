<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import MdTopBar from '../../components/ui/MdTopBar.vue'
import MdBottomSheet from '../../components/ui/MdBottomSheet.vue'
import {
  defaultCategories,
  galleryCategory,
  galleryWrite,
  makeThumbnail,
  hasNativePhotoFiles,
  saveGalleryPhotos,
} from '../../services/gallery.js'
import { photoCaptureDate } from '../../services/photo-date.js'
import { localTransaction } from '../../services/local-storage.js'
import type { EstimateObject, ObjectPhoto, PhotoAnnotation } from '../../types/domain'

const QUICK_CATEGORIES: [string, string][] = [
  ['boiler', 'Котельная'],
  ['water', 'Водоснабжение'],
  ['heating', 'Отопление'],
  ['floor', 'Тёплый пол'],
  ['sewer', 'Канализация'],
  ['hidden', 'Скрытые'],
  ['inspection', 'Осмотр'],
  ['before', 'До работ'],
  ['installation', 'Монтаж'],
  ['other', 'Прочее'],
]

const STAGES = ['До работ', 'Скрытые', 'Монтаж', 'Готово'] as const

const props = defineProps<{
  db: IDBDatabase
  object: EstimateObject
  icons: Record<string, string>
  changed: () => void
  leave: () => void
  share: (blob: Blob, title?: string) => Promise<void>
  confirmDelete: (action: () => Promise<void>) => void
  onSetCover?: (photoId: string) => Promise<void> | void
}>()

const photos = ref<ObjectPhoto[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')

// Navigation / view state
const viewMode = ref<'feed' | 'stages'>('feed')
const activeFilter = ref<string>('all') // 'all' | 'hidden' | 'stage:<name>' | categoryId
const selectMode = ref(false)
const selectedIds = ref<Set<string>>(new Set())
const fabOpen = ref(false)

// Viewer state
const activePhotoId = ref('')
const originalUrl = ref('')
const zoom = ref(1)
const showAnnotations = ref(true)

// Annotation drawing mode inside viewer
const annotateMode = ref(false)
const draftLine = ref<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
const pendingLine = ref<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
const annotationLabel = ref('')

// Before / After compare state
const compareIds = ref<[string, string] | null>(null)
const compareUrls = ref<[string, string]>(['', ''])
const compareSplit = ref(50)

// Bottom sheets
const activeSheet = ref<'meta' | 'batch' | 'newCategory' | null>(null)
const editTitle = ref('')
const editDescription = ref('')
const editCategoryId = ref('other')
const editStage = ref('')
const customCategories = ref<{ id: string; name: string }[]>([])
const deletedCategoryIds = ref<string[]>([])
const newCategoryName = ref('')
const categoryDeleteMode = ref<string | null>(null)

const files = ref<HTMLInputElement>()
const camera = ref<HTMLInputElement>()
const stageWrap = ref<HTMLElement>()
const chipsStrip = ref<HTMLElement>()
const urls = new Map<string, string>()
const resolvedUrls = new Map<string, string>()
const swipeX = ref(0)
const swipeAnimating = ref(false)
let closed = false
let viewRequest = 0
let coverId = ref(props.object.coverPhotoId || '')

const db = props.db
const objectId = props.object.id

function photoStage(p: ObjectPhoto): string {
  if (p.stage) return p.stage
  if (p.hiddenWork || p.categoryId === 'hidden') return 'Скрытые'
  if (p.categoryId === 'before' || p.categoryId === 'inspection') return 'До работ'
  if (p.categoryId === 'installation') return 'Монтаж'
  return 'Монтаж'
}

const allCategories = computed<[string, string][]>(() => [
  ...QUICK_CATEGORIES,
  ...customCategories.value.map((c): [string, string] => [c.id, c.name]),
])

function categoryLabel(id?: string): string {
  const custom = customCategories.value.find((c) => c.id === id)
  if (custom) return custom.name
  const quick = QUICK_CATEGORIES.find(([key]) => key === id)
  if (quick) return quick[1]
  return defaultCategories.find(([key]) => key === id)?.[1] || 'Прочее'
}

const hiddenCount = computed(() => photos.value.filter((p) => p.hiddenWork).length)

const categoryCounts = computed(() => {
  const map = new Map<string, number>()
  for (const p of photos.value) {
    const id = p.categoryId || 'other'
    map.set(id, (map.get(id) || 0) + 1)
  }
  return map
})

const visibleCategories = computed(() => {
  const baseIds = ['boiler', 'water', 'heating', 'floor', 'sewer', 'other']
  const customIds = new Set(customCategories.value.map((c) => c.id))
  const deleted = new Set(deletedCategoryIds.value)
  return allCategories.value.filter(
    ([id]) =>
      !deleted.has(id) &&
      (baseIds.includes(id) || customIds.has(id) || (categoryCounts.value.get(id) || 0) > 0),
  )
})

const filteredPhotos = computed(() => {
  let list = photos.value
  if (activeFilter.value === 'hidden') {
    list = list.filter((p) => p.hiddenWork)
  } else if (activeFilter.value.startsWith('stage:')) {
    const targetStage = activeFilter.value.slice(6)
    list = list.filter((p) => photoStage(p) === targetStage)
  } else if (activeFilter.value !== 'all') {
    list = list.filter((p) => (p.categoryId || 'other') === activeFilter.value)
  }
  return [...list].sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))
})

function dayLabel(value?: string): string {
  const ts = value ? Date.parse(value) : NaN
  if (!Number.isFinite(ts)) return 'Без даты'
  const target = new Date(ts)
  const today = new Date()
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
  if (key(target) === key(today)) return 'Сегодня'
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (key(target) === key(yesterday)) return 'Вчера'
  return target.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

const groupedByDate = computed(() => {
  const groups: { label: string; items: ObjectPhoto[] }[] = []
  const byDay = new Map<string, { label: string; items: ObjectPhoto[] }>()
  for (const photo of filteredPhotos.value) {
    const label = dayLabel(photo.takenAt || photo.created)
    if (!byDay.has(label)) {
      const group = { label, items: [] }
      byDay.set(label, group)
      groups.push(group)
    }
    byDay.get(label)!.items.push(photo)
  }
  return groups
})

const stageAlbums = computed(() =>
  STAGES.map((stage) => {
    const items = photos.value.filter((p) => photoStage(p) === stage)
    return { stage, count: items.length, cover: items[0] || null }
  }),
)

const activePhoto = computed(() => photos.value.find((p) => p.id === activePhotoId.value) || null)
const currentIndex = computed(() => filteredPhotos.value.findIndex((p) => p.id === activePhotoId.value))

const comparePhotos = computed<[ObjectPhoto, ObjectPhoto] | null>(() => {
  if (!compareIds.value) return null
  const a = photos.value.find((p) => p.id === compareIds.value![0])
  const b = photos.value.find((p) => p.id === compareIds.value![1])
  return a && b ? [a, b] : null
})

function thumb(item?: ObjectPhoto | null): string {
  const blob = item?.thumbnail || item?.image
  if (!blob || !item) return ''
  if (!urls.has(item.id)) urls.set(item.id, URL.createObjectURL(blob))
  return urls.get(item.id) || ''
}

function resetOriginal() {
  viewRequest++
  if (originalUrl.value.startsWith('blob:')) URL.revokeObjectURL(originalUrl.value)
  originalUrl.value = ''
  zoom.value = 1
}

function resetCompareUrls() {
  for (const u of compareUrls.value) {
    if (u.startsWith('blob:')) URL.revokeObjectURL(u)
  }
  compareUrls.value = ['', '']
}

onUnmounted(() => {
  closed = true
  resetOriginal()
  resetCompareUrls()
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
})

async function refresh() {
  const records = await localTransaction<ObjectPhoto[]>(db, 'objectMedia', 'readonly', (store) =>
    store.index('objectId').getAll(objectId),
  )
  const items = records.filter((p) => p.image || p.storageKey)
  if (closed) return
  photos.value = items
    .map((photo) => ({ ...photo, categoryId: galleryCategory(photo) }))
    .sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))

  const migrated: { image: Blob; metadata: ObjectPhoto }[] = []
  for (const item of items.filter((p) => p.image)) {
    let thumbnail: Blob | undefined
    try {
      thumbnail = await makeThumbnail(item.image!)
    } catch {}
    const { image, ...metadata } = item
    migrated.push({
      image: image!,
      metadata: {
        ...metadata,
        storageKey: item.id,
        nativeFile: hasNativePhotoFiles(),
        mime: image!.type,
        thumbnail,
        categoryId: galleryCategory(item),
      },
    })
    if (closed) return
  }
  if (migrated.length) {
    try {
      await saveGalleryPhotos(db, migrated)
      props.changed()
      const migrations = new Map(migrated.map((item) => [item.metadata.id, item.metadata]))
      photos.value = items
        .map((p) => migrations.get(p.id) ?? p)
        .sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))
    } catch {
      error.value = 'Старые снимки доступны, но перенос отложен. Проверьте свободное место.'
    }
  }
}

async function loadCustomCategories() {
  try {
    const [saved, deleted] = await Promise.all([
      localTransaction<{ id: string; name: string }[] | undefined>(
        db,
        'photoCategories',
        'readonly',
        (store) => store.get('custom'),
      ),
      localTransaction<string[] | undefined>(
        db,
        'photoCategories',
        'readonly',
        (store) => store.get('deleted'),
      ),
    ])
    if (Array.isArray(saved)) {
      customCategories.value = saved.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
    }
    if (Array.isArray(deleted)) {
      deletedCategoryIds.value = deleted.filter((id) => typeof id === 'string')
    }
  } catch {}
}

async function addCustomCategory() {
  const name = newCategoryName.value.trim()
  if (!name || busy.value) return
  const existing = allCategories.value.find(([, label]) => label.toLowerCase() === name.toLowerCase())
  if (existing) {
    if (deletedCategoryIds.value.includes(existing[0])) {
      const nextDeleted = deletedCategoryIds.value.filter((id) => id !== existing[0])
      await galleryWrite(db, (_media, _blobs, categories) => {
        categories.put(nextDeleted, 'deleted')
      })
      deletedCategoryIds.value = nextDeleted
    }
    editCategoryId.value = existing[0]
    newCategoryName.value = ''
    if (activeSheet.value === 'newCategory') {
      activeSheet.value = null
      activeFilter.value = existing[0]
    }
    return
  }
  const entry = { id: 'cat_' + crypto.randomUUID().slice(0, 8), name: name.slice(0, 40) }
  const next = [...customCategories.value, entry]
  busy.value = true
  try {
    await galleryWrite(db, (_media, _blobs, categories) => {
      categories.put(next, 'custom')
    })
    customCategories.value = next
    editCategoryId.value = entry.id
    newCategoryName.value = ''
    if (activeSheet.value === 'newCategory') {
      activeSheet.value = null
      activeFilter.value = entry.id
    }
  } catch {
    error.value = 'Не удалось сохранить категорию'
  } finally {
    busy.value = false
  }
}

async function removeCategoryChip(id: string) {
  if (busy.value || id === 'other') return
  categoryDeleteMode.value = null
  busy.value = true
  try {
    const isCustom = customCategories.value.some((c) => c.id === id)
    if (isCustom) {
      const nextCustom = customCategories.value.filter((c) => c.id !== id)
      await galleryWrite(db, (_media, _blobs, categories) => {
        categories.put(nextCustom, 'custom')
      })
      customCategories.value = nextCustom
    } else {
      const nextDeleted = [...new Set([...deletedCategoryIds.value, id])]
      await galleryWrite(db, (_media, _blobs, categories) => {
        categories.put(nextDeleted, 'deleted')
      })
      deletedCategoryIds.value = nextDeleted
    }
    if (activeFilter.value === id) activeFilter.value = 'all'
  } catch {
    error.value = 'Не удалось удалить категорию'
  } finally {
    busy.value = false
  }
}

let chipHoldTimer: ReturnType<typeof setTimeout> | null = null
let chipHoldStart: { x: number; y: number } | null = null
let chipHoldUntil = 0

function stopChipHold() {
  if (chipHoldTimer) {
    clearTimeout(chipHoldTimer)
    chipHoldTimer = null
  }
  chipHoldStart = null
}

function onChipPointerDown(id: string, event: PointerEvent) {
  if (id === 'other') return
  if ((event.target as HTMLElement)?.closest('.section-delete-cross')) return
  chipHoldStart = { x: event.clientX, y: event.clientY }
  chipHoldTimer = setTimeout(() => {
    chipHoldTimer = null
    chipHoldUntil = Date.now() + 400
    categoryDeleteMode.value = id
    if (navigator.vibrate) {
      try {
        navigator.vibrate(15)
      } catch {}
    }
  }, 450)
}

function onChipPointerMove(event: PointerEvent) {
  if (!chipHoldTimer || !chipHoldStart) return
  if (Math.hypot(event.clientX - chipHoldStart.x, event.clientY - chipHoldStart.y) > 8) {
    stopChipHold()
  }
}

function onChipClick(id: string) {
  if (Date.now() < chipHoldUntil) return
  categoryDeleteMode.value = null
  activeFilter.value = activeFilter.value === id ? 'all' : id
}

function onDocPointerDown(event: PointerEvent) {
  if (!categoryDeleteMode.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('.gal-chips-strip .section-delete-cross, .gal-chips-strip .section-chip-wrap')) return
  categoryDeleteMode.value = null
}

onMounted(async () => {
  document.addEventListener('pointerdown', onDocPointerDown, true)
  try {
    await Promise.all([loadCustomCategories(), refresh()])
  } catch {
    error.value = 'Не удалось открыть галерею'
  } finally {
    loading.value = false
  }
})

let chipsAnimFrame = 0

function animateChipsTo(strip: HTMLElement, target: number, duration = 320) {
  if (chipsAnimFrame) cancelAnimationFrame(chipsAnimFrame)
  const start = strip.scrollLeft
  const delta = target - start
  if (Math.abs(delta) < 1) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    strip.scrollLeft = target
    return
  }
  const t0 = performance.now()
  const stop = () => {
    if (chipsAnimFrame) cancelAnimationFrame(chipsAnimFrame)
    chipsAnimFrame = 0
    cleanup()
  }
  const cleanup = () => {
    strip.removeEventListener('pointerdown', stop)
    strip.removeEventListener('touchstart', stop)
    strip.removeEventListener('wheel', stop)
  }
  strip.addEventListener('pointerdown', stop, { passive: true, once: true })
  strip.addEventListener('touchstart', stop, { passive: true, once: true })
  strip.addEventListener('wheel', stop, { passive: true, once: true })
  const step = (now: number) => {
    if (!strip.isConnected) {
      cleanup()
      chipsAnimFrame = 0
      return
    }
    const progress = Math.min(1, (now - t0) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    strip.scrollLeft = start + delta * eased
    if (progress < 1) chipsAnimFrame = requestAnimationFrame(step)
    else {
      cleanup()
      chipsAnimFrame = 0
    }
  }
  chipsAnimFrame = requestAnimationFrame(step)
}

watch(activeFilter, async () => {
  await nextTick()
  const strip = chipsStrip.value
  if (!strip) return
  const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth)
  const activeChip = strip.querySelector('.chip.selected') as HTMLElement | null
  if (!activeChip || maxScroll <= 0) return
  const stripRect = strip.getBoundingClientRect()
  const chipRect = activeChip.getBoundingClientRect()
  const chipLeft = chipRect.left - stripRect.left + strip.scrollLeft
  const hasNext = Boolean(activeChip.closest('.section-chip-wrap')?.nextElementSibling || activeChip.nextElementSibling)
  const rightSpace = hasNext
    ? Math.max((strip.clientWidth - chipRect.width) / 2, Math.min(88, Math.max(0, strip.clientWidth - chipRect.width - 16)))
    : (strip.clientWidth - chipRect.width) / 2
  const target = Math.max(0, Math.min(maxScroll, chipLeft + chipRect.width + rightSpace - strip.clientWidth))
  requestAnimationFrame(() => {
    if (strip.isConnected) animateChipsTo(strip, target, 320)
  })
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  stopChipHold()
  if (chipsAnimFrame) cancelAnimationFrame(chipsAnimFrame)
  for (const url of resolvedUrls.values()) {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url)
  }
  resolvedUrls.clear()
})

async function picked(event: Event) {
  const input = event.target as HTMLInputElement
  const selection = [...(input.files || [])]
  input.value = ''
  fabOpen.value = false
  if (!selection.length || busy.value) return
  error.value = ''
  if (selection.reduce((sum, file) => sum + file.size, 0) > 100 * 1024 * 1024) {
    error.value = 'За один раз можно добавить до 100 МБ'
    return
  }
  const created = new Date().toISOString()
  const isStage = activeFilter.value.startsWith('stage:')
  const categoryId = !['all', 'hidden'].includes(activeFilter.value) && !isStage ? activeFilter.value : 'other'
  const stage = isStage ? activeFilter.value.slice(6) : activeFilter.value === 'hidden' ? 'Скрытые' : 'Монтаж'
  const hiddenWork = activeFilter.value === 'hidden' || stage === 'Скрытые'
  const items: { image: File; metadata: ObjectPhoto }[] = []
  let failed = 0
  busy.value = true
  try {
    for (const file of selection) {
      if (closed) return
      try {
        const id = crypto.randomUUID()
        const thumbnail = await makeThumbnail(file)
        items.push({
          image: file,
          metadata: {
            id,
            objectId,
            storageKey: id,
            nativeFile: hasNativePhotoFiles(),
            mime: file.type,
            thumbnail,
            title: '',
            description: '',
            created,
            updated: created,
            takenAt: await photoCaptureDate(file),
            categoryId,
            stage,
            hiddenWork,
          },
        })
      } catch {
        failed++
      }
    }
    if (closed) return
    if (items.length) {
      await saveGalleryPhotos(db, items)
      props.changed()
      if (closed) return
      await refresh()
    }
    if (failed) error.value = 'Не удалось открыть снимки: ' + failed
  } catch {
    error.value = 'Не удалось сохранить фотографии. Проверьте свободное место.'
  } finally {
    busy.value = false
  }
}

function syncPhotoUrl(photo: ObjectPhoto): string {
  const cached = resolvedUrls.get(photo.id)
  if (cached) return cached
  if (photo.nativeFile && photo.storageKey) {
    const url = '/local-photo/' + photo.storageKey + '?type=' + encodeURIComponent(photo.mime || 'image/jpeg')
    resolvedUrls.set(photo.id, url)
    return url
  }
  return ''
}

async function resolvePhotoUrl(photo: ObjectPhoto): Promise<string> {
  const sync = syncPhotoUrl(photo)
  if (sync) return sync
  const blob =
    photo.image ||
    (photo.storageKey
      ? await localTransaction<Blob | undefined>(db, 'photoFiles', 'readonly', (store) => store.get(photo.storageKey!))
      : undefined)
  const url = blob ? URL.createObjectURL(blob) : thumb(photo)
  if (url && !closed) resolvedUrls.set(photo.id, url)
  return url
}

function preloadNeighbors() {
  const list = filteredPhotos.value
  const idx = currentIndex.value
  for (const neighbor of [list[idx - 1], list[idx + 1]]) {
    if (!neighbor) continue
    void resolvePhotoUrl(neighbor).then((url) => {
      if (url && !closed) {
        const img = new Image()
        img.src = url
      }
    })
  }
}

async function loadOriginal(photo: ObjectPhoto) {
  viewRequest++
  const request = viewRequest
  zoom.value = 1
  const sync = syncPhotoUrl(photo)
  if (sync) {
    originalUrl.value = sync
    preloadNeighbors()
    return
  }
  // Keep thumbnail visible without flashing empty while blob loads
  originalUrl.value = thumb(photo)
  try {
    const url = await resolvePhotoUrl(photo)
    if (closed || request !== viewRequest) return
    originalUrl.value = url
    preloadNeighbors()
  } catch {
    if (request === viewRequest) error.value = 'Не удалось открыть оригинал'
  }
}

function openViewer(photo: ObjectPhoto) {
  fabOpen.value = false
  activePhotoId.value = photo.id
  annotateMode.value = false
  draftLine.value = null
  pendingLine.value = null
  error.value = ''
  void loadOriginal(photo)
}

function closeViewer() {
  activeSheet.value = null
  annotateMode.value = false
  draftLine.value = null
  pendingLine.value = null
  activePhotoId.value = ''
  swipeX.value = 0
  swipeAnimating.value = false
  resetOriginal()
}

function stepPhoto(direction: number) {
  const list = filteredPhotos.value
  const next = list[currentIndex.value + direction]
  if (!next) {
    swipeAnimating.value = true
    swipeX.value = 0
    return
  }
  swipeAnimating.value = false
  swipeX.value = direction > 0 ? 44 : -44
  openViewer(next)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      swipeAnimating.value = true
      swipeX.value = 0
    })
  })
}

// Long press on tile to enter multi-select
let pressTimer: ReturnType<typeof setTimeout> | null = null
let pressStart: { x: number; y: number } | null = null
let longPressTriggered = false

function onTilePointerDown(photo: ObjectPhoto, event: PointerEvent) {
  if (selectMode.value) return
  longPressTriggered = false
  pressStart = { x: event.clientX, y: event.clientY }
  pressTimer = setTimeout(() => {
    longPressTriggered = true
    selectMode.value = true
    selectedIds.value = new Set([photo.id])
    if (navigator.vibrate) {
      try {
        navigator.vibrate(15)
      } catch {}
    }
  }, 380)
}

function onTilePointerMove(event: PointerEvent) {
  if (!pressTimer || !pressStart) return
  if (Math.hypot(event.clientX - pressStart.x, event.clientY - pressStart.y) > 8) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
}

function onTilePointerUp() {
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
  pressStart = null
}

function onTileTap(photo: ObjectPhoto) {
  if (longPressTriggered) {
    longPressTriggered = false
    return
  }
  if (!selectMode.value) {
    openViewer(photo)
    return
  }
  const next = new Set(selectedIds.value)
  if (next.has(photo.id)) next.delete(photo.id)
  else next.add(photo.id)
  selectedIds.value = next
  if (!next.size) selectMode.value = false
}

function clearSelect() {
  selectMode.value = false
  selectedIds.value = new Set()
}

// Viewer gestures (pinch zoom / swipe / annotation drawing)
let gesture: { distance?: number; zoom?: number; x?: number; y?: number } | null = null

function stagePoint(clientX: number, clientY: number) {
  const rect = stageWrap.value?.getBoundingClientRect()
  if (!rect || !rect.width || !rect.height) return { x: 50, y: 50 }
  return {
    x: Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100)),
    y: Math.max(4, Math.min(96, ((clientY - rect.top) / rect.height) * 100)),
  }
}

function touchStart(event: TouchEvent) {
  swipeAnimating.value = false
  const [first, second] = event.touches
  if (second) {
    swipeX.value = 0
    gesture = {
      distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
      zoom: zoom.value,
    }
  } else if (first) {
    gesture = { x: first.clientX, y: first.clientY }
  }
}

function touchMove(event: TouchEvent) {
  const [first, second] = event.touches
  if (gesture?.distance && second) {
    if (event.cancelable) event.preventDefault()
    zoom.value = Math.min(
      4,
      Math.max(
        1,
        (gesture.zoom || 1) *
          (Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY) / gesture.distance),
      ),
    )
  } else if (gesture?.x !== undefined && first && zoom.value === 1) {
    const dx = first.clientX - gesture.x
    const dy = first.clientY - (gesture.y || 0)
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      if (event.cancelable) event.preventDefault()
      const atEdge = (dx > 0 && currentIndex.value === 0) || (dx < 0 && currentIndex.value === filteredPhotos.value.length - 1)
      swipeX.value = atEdge ? dx * 0.25 : dx * 0.85
    }
  }
}

function touchEnd(event: TouchEvent) {
  const point = event.changedTouches[0]
  if (gesture?.x !== undefined && point && zoom.value === 1) {
    const delta = point.clientX - gesture.x
    if (Math.abs(delta) > 46 && Math.abs(delta) > Math.abs(point.clientY - (gesture.y || 0))) {
      stepPhoto(delta < 0 ? 1 : -1)
    } else if (swipeX.value !== 0) {
      swipeAnimating.value = true
      swipeX.value = 0
    }
  }
  gesture = null
}

function onStageMouseDown() {}
function onStageMouseMove() {}
function onStageMouseUp() {}

function openMetaSheet() {
  const photo = activePhoto.value
  if (!photo) return
  editTitle.value = photo.title || ''
  editDescription.value = photo.description || ''
  editCategoryId.value = photo.categoryId || 'other'
  editStage.value = photoStage(photo)
  activeSheet.value = 'meta'
}

async function updatePhoto(photo: ObjectPhoto, patch: Partial<ObjectPhoto>) {
  if (busy.value) return
  busy.value = true
  try {
    const updated: ObjectPhoto = {
      ...photo,
      ...patch,
      updated: new Date().toISOString(),
    }
    await galleryWrite(db, (media) => media.put(updated))
    props.changed()
    photos.value = photos.value.map((p) => (p.id === updated.id ? updated : p))
  } catch {
    error.value = 'Не удалось сохранить изменения'
  } finally {
    busy.value = false
  }
}

async function saveMetaSheet() {
  const photo = activePhoto.value
  if (!photo) return
  await updatePhoto(photo, {
    title: editTitle.value.trim(),
    description: editDescription.value.trim(),
    categoryId: editCategoryId.value || 'other',
    stage: editStage.value || 'Монтаж',
    hiddenWork: editStage.value === 'Скрытые' ? true : photo.hiddenWork,
  })
  activeSheet.value = null
}

async function saveAnnotation() {
  const photo = activePhoto.value
  if (!photo || !pendingLine.value) return
  const label = annotationLabel.value.trim() || 'Размер'
  const next: PhotoAnnotation = {
    id: crypto.randomUUID(),
    ...pendingLine.value,
    label,
  }
  await updatePhoto(photo, {
    annotations: [...(photo.annotations || []), next],
  })
  pendingLine.value = null
  annotationLabel.value = ''
  activeSheet.value = null
  annotateMode.value = false
  showAnnotations.value = true
}

async function clearAnnotations() {
  const photo = activePhoto.value
  if (!photo || !photo.annotations?.length) return
  await updatePhoto(photo, { annotations: [] })
}

async function toggleViewerHidden() {
  const photo = activePhoto.value
  if (!photo) return
  const nextHidden = !photo.hiddenWork
  await updatePhoto(photo, {
    hiddenWork: nextHidden,
    stage: nextHidden ? 'Скрытые' : photo.stage === 'Скрытые' ? 'Монтаж' : photo.stage,
  })
}

async function setAsCover() {
  const photo = activePhoto.value
  if (!photo || !props.onSetCover || busy.value) return
  coverId.value = photo.id
  await props.onSetCover(photo.id)
}

async function shareCurrentPhoto() {
  const photo = activePhoto.value
  if (!photo) return
  try {
    if (photo.nativeFile && photo.storageKey) {
      const bridge = (window as any).SmetaAndroid
      if (!bridge?.openPhotoShare(photo.storageKey, photo.title || categoryLabel(photo.categoryId), photo.mime || 'image/jpeg')) {
        throw new Error()
      }
      return
    }
    const blob =
      photo.image ||
      (photo.storageKey
        ? await localTransaction<Blob | undefined>(db, 'photoFiles', 'readonly', (store) => store.get(photo.storageKey!))
        : undefined)
    if (!blob) throw new Error()
    await props.share(blob, photo.title || categoryLabel(photo.categoryId))
  } catch (e: any) {
    if (e?.name !== 'AbortError') error.value = 'Не удалось отправить фотографию'
  }
}

function confirmRemoveCurrent() {
  const photo = activePhoto.value
  if (!photo || busy.value) return
  props.confirmDelete(async () => {
    busy.value = true
    try {
      await galleryWrite(db, (media, blobs) => {
        media.delete(photo.id)
        if (photo.storageKey) blobs.delete(photo.storageKey)
      })
      if (photo.nativeFile && photo.storageKey) (window as any).SmetaAndroid?.removePhotoFile(photo.storageKey)
      props.changed()
      photos.value = photos.value.filter((p) => p.id !== photo.id)
      closeViewer()
    } finally {
      busy.value = false
    }
  })
}

// Batch operations
async function applyBatchCategory(categoryId: string, stage?: string) {
  const list = photos.value.filter((p) => selectedIds.value.has(p.id))
  if (!list.length || busy.value) return
  busy.value = true
  try {
    const now = new Date().toISOString()
    const updates = list.map((p) => ({
      ...p,
      ...(categoryId ? { categoryId } : {}),
      ...(stage ? { stage, hiddenWork: stage === 'Скрытые' ? true : p.hiddenWork } : {}),
      updated: now,
    }))
    await galleryWrite(db, (media) => {
      for (const item of updates) media.put(item)
    })
    const byId = new Map(updates.map((u) => [u.id, u]))
    photos.value = photos.value.map((p) => byId.get(p.id) || p)
    props.changed()
    activeSheet.value = null
    clearSelect()
  } catch {
    error.value = 'Не удалось обновить фотографии'
  } finally {
    busy.value = false
  }
}

async function toggleHiddenSelected() {
  const list = photos.value.filter((p) => selectedIds.value.has(p.id))
  if (!list.length || busy.value) return
  const markHidden = !list.every((p) => p.hiddenWork)
  busy.value = true
  try {
    const now = new Date().toISOString()
    const updates = list.map((p) => ({
      ...p,
      hiddenWork: markHidden,
      stage: markHidden ? 'Скрытые' : p.stage === 'Скрытые' ? 'Монтаж' : p.stage,
      updated: now,
    }))
    await galleryWrite(db, (media) => {
      for (const item of updates) media.put(item)
    })
    const byId = new Map(updates.map((u) => [u.id, u]))
    photos.value = photos.value.map((p) => byId.get(p.id) || p)
    props.changed()
    clearSelect()
  } catch {
    error.value = 'Не удалось обновить фотографии'
  } finally {
    busy.value = false
  }
}

function confirmDeleteSelected() {
  const list = photos.value.filter((p) => selectedIds.value.has(p.id))
  if (!list.length || busy.value) return
  props.confirmDelete(async () => {
    busy.value = true
    try {
      await galleryWrite(db, (media, blobs) => {
        for (const photo of list) {
          media.delete(photo.id)
          if (photo.storageKey) blobs.delete(photo.storageKey)
        }
      })
      for (const photo of list) {
        if (photo.nativeFile && photo.storageKey) (window as any).SmetaAndroid?.removePhotoFile(photo.storageKey)
      }
      const removed = new Set(list.map((p) => p.id))
      photos.value = photos.value.filter((p) => !removed.has(p.id))
      props.changed()
      clearSelect()
    } finally {
      busy.value = false
    }
  })
}

// Before / After Comparison
async function openComparePair(pair?: [ObjectPhoto, ObjectPhoto]) {
  let target = pair
  if (!target) {
    if (selectedIds.value.size === 2) {
      const ids = [...selectedIds.value]
      const a = photos.value.find((p) => p.id === ids[0])
      const b = photos.value.find((p) => p.id === ids[1])
      if (a && b) target = [a, b]
    } else {
      const before = photos.value.find((p) => photoStage(p) === 'До работ') || photos.value[photos.value.length - 1]
      const after = photos.value.find((p) => photoStage(p) === 'Готово' && p.id !== before?.id) || photos.value[0]
      if (before && after && before.id !== after.id) target = [before, after]
    }
  }
  if (!target) return
  clearSelect()
  resetCompareUrls()
  compareIds.value = [target[0].id, target[1].id]
  compareSplit.value = 50
  const [urlA, urlB] = await Promise.all([resolvePhotoUrl(target[0]), resolvePhotoUrl(target[1])])
  if (!closed && compareIds.value) {
    compareUrls.value = [urlA, urlB]
  }
}

function swapCompare() {
  if (!compareIds.value) return
  compareIds.value = [compareIds.value[1], compareIds.value[0]]
  compareUrls.value = [compareUrls.value[1], compareUrls.value[0]]
}

function closeCompare() {
  compareIds.value = null
  resetCompareUrls()
}

function openStageAlbum(stage: string) {
  activeFilter.value = 'stage:' + stage
  viewMode.value = 'feed'
}

function back(): boolean {
  if (categoryDeleteMode.value) {
    categoryDeleteMode.value = null
    return true
  }
  if (activeSheet.value) {
    activeSheet.value = null
    pendingLine.value = null
    return true
  }
  if (annotateMode.value) {
    annotateMode.value = false
    draftLine.value = null
    return true
  }
  if (compareIds.value) {
    closeCompare()
    return true
  }
  if (activePhotoId.value) {
    closeViewer()
    return true
  }
  if (fabOpen.value) {
    fabOpen.value = false
    return true
  }
  if (selectMode.value) {
    clearSelect()
    return true
  }
  if (activeFilter.value.startsWith('stage:')) {
    activeFilter.value = 'all'
    viewMode.value = 'stages'
    return true
  }
  return false
}
defineExpose({ back })
</script>

<template>
  <section class="gal-v2">
    <input ref="camera" hidden type="file" accept="image/*" capture="environment" @change="picked" />
    <input ref="files" hidden type="file" accept="image/*" multiple @change="picked" />

    <MdTopBar
      title="Фотографии"
      :back-icon="icons.back"
      :badge="!loading && photos.length ? photos.length : ''"
      @back="back() || leave()"
    >
      <template #actions>
        <div class="gal-mode-switch" role="group" aria-label="Режим отображения">
          <button
            type="button"
            class="gal-mode-btn"
            :class="{ 'is-active': viewMode === 'feed' }"
            @click="viewMode = 'feed'"
          >
            Лента
          </button>
          <button
            type="button"
            class="gal-mode-btn"
            :class="{ 'is-active': viewMode === 'stages' }"
            @click="viewMode = 'stages'; activeFilter = 'all'"
          >
            Этапы
          </button>
        </div>
      </template>
    </MdTopBar>

    <p v-if="error" class="gal-error" role="alert">{{ error }}</p>

    <!-- Filter Chips matching Estimates & Catalog style -->
    <div v-if="viewMode === 'feed'" ref="chipsStrip" class="filters gal-chips-strip" role="group" aria-label="Фильтры фотографий">
      <button
        type="button"
        class="chip"
        :class="{ selected: activeFilter === 'all' }"
        @click="categoryDeleteMode = null; activeFilter = 'all'"
      >
        Все · {{ photos.length }}
      </button>
      <button
        type="button"
        class="chip"
        :class="{ selected: activeFilter === 'hidden' }"
        @click="categoryDeleteMode = null; activeFilter = activeFilter === 'hidden' ? 'all' : 'hidden'"
      >
        Скрытые{{ hiddenCount ? ' · ' + hiddenCount : '' }}
      </button>
      <button
        v-if="activeFilter.startsWith('stage:')"
        type="button"
        class="chip selected"
        @click="activeFilter = 'all'"
      >
        {{ activeFilter.slice(6) }} ×
      </button>
      <span v-for="[id, name] in visibleCategories" :key="id" class="section-chip-wrap">
        <button
          type="button"
          class="chip"
          :class="{ selected: activeFilter === id }"
          @pointerdown="onChipPointerDown(id, $event)"
          @pointermove="onChipPointerMove"
          @pointerup="stopChipHold"
          @pointercancel="stopChipHold"
          @contextmenu.prevent="id !== 'other' && (categoryDeleteMode = id)"
          @click="onChipClick(id)"
        >
          {{ name }}{{ categoryCounts.get(id) ? ' · ' + categoryCounts.get(id) : '' }}
        </button>
        <button
          v-if="categoryDeleteMode === id"
          type="button"
          class="section-delete-cross"
          :aria-label="`Удалить категорию ${name}`"
          title="Удалить категорию"
          @click.stop="removeCategoryChip(id)"
          v-html="icons.close"
        ></button>
      </span>
      <button
        type="button"
        class="chip section-add"
        aria-label="Добавить категорию"
        title="Добавить категорию"
        @click="categoryDeleteMode = null; newCategoryName = ''; activeSheet = 'newCategory'"
        v-html="icons.plus"
      ></button>
    </div>

    <!-- Mode 1: Stages / Albums View -->
    <div v-if="!loading && viewMode === 'stages'" class="gal-stages-wrap">
      <div class="gal-stages-grid">
        <button
          v-for="album in stageAlbums"
          :key="album.stage"
          type="button"
          class="gal-stage-card"
          @click="openStageAlbum(album.stage)"
        >
          <div class="gal-stage-cover">
            <img v-if="album.cover && thumb(album.cover)" :src="thumb(album.cover)" alt="" loading="lazy" />
            <span v-else class="gal-stage-placeholder" v-html="icons.photo"></span>
            <span class="gal-stage-count">{{ album.count }} фото</span>
          </div>
          <div class="gal-stage-meta">
            <strong>{{ album.stage }}</strong>
            <span>{{ album.cover ? categoryLabel(album.cover.categoryId) : 'Нет снимков' }}</span>
          </div>
        </button>
      </div>

      <button v-if="photos.length >= 2" type="button" class="gal-compare-banner" @click="openComparePair()">
        <span>⇄ Сравнить «До и После»</span>
        <span class="gal-compare-cta">Открыть</span>
      </button>
    </div>

    <!-- Mode 2: Date-Grouped Feed -->
    <template v-else-if="!loading && filteredPhotos.length">
      <div v-for="group in groupedByDate" :key="group.label" class="gal-group">
        <div class="gal-group-head">
          <span class="gal-group-date">{{ group.label }}</span>
          <span class="gal-group-count">{{ group.items.length }}</span>
        </div>
        <div class="gal-grid">
          <button
            v-for="photo in group.items"
            :key="photo.id"
            type="button"
            class="gal-tile"
            :class="{ 'is-selected': selectMode && selectedIds.has(photo.id) }"
            :aria-label="photo.title || categoryLabel(photo.categoryId)"
            @pointerdown="onTilePointerDown(photo, $event)"
            @pointermove="onTilePointerMove"
            @pointerup="onTilePointerUp"
            @pointercancel="onTilePointerUp"
            @click="onTileTap(photo)"
          >
            <img v-if="thumb(photo)" :src="thumb(photo)" alt="" loading="lazy" decoding="async" />
            <div class="gal-tile-badges">
              <span v-if="activeFilter === 'all'" class="gal-badge-cat">{{ categoryLabel(photo.categoryId) }}</span>
              <span v-else-if="photo.hiddenWork" class="gal-badge-hidden">Скрытые</span>
              <span v-else></span>
              <span v-if="photo.id === coverId" class="gal-badge-mark">★</span>
            </div>
            <span
              v-if="selectMode"
              class="gal-tile-check"
              :class="{ 'is-checked': selectedIds.has(photo.id) }"
              v-html="selectedIds.has(photo.id) ? icons.check : ''"
            ></span>
          </button>
        </div>
      </div>
    </template>

    <!-- Empty state -->
    <div v-else-if="!loading" class="gal-empty-card">
      <strong>{{ photos.length ? 'Нет снимков в этом фильтре' : 'Фотографий пока нет' }}</strong>
      <span>Нажмите «+ Фото» внизу справа, чтобы добавить снимки котельной, разводки или скрытых работ.</span>
    </div>

    <!-- Sticky Multi-Select Action Bar -->
    <div v-if="selectMode && selectedIds.size" class="gal-select-bar">
      <div class="gal-select-left">
        <button type="button" class="gal-select-close" aria-label="Снять выделение" @click="clearSelect">×</button>
        <strong>{{ selectedIds.size }}</strong>
      </div>
      <div class="gal-select-actions">
        <button type="button" class="gal-bar-btn is-tonal" :disabled="busy" @click="activeSheet = 'batch'">
          Категория
        </button>
        <button
          v-if="selectedIds.size === 2"
          type="button"
          class="gal-bar-btn is-solid"
          :disabled="busy"
          @click="openComparePair()"
        >
          До/После
        </button>
        <button type="button" class="gal-bar-btn" :disabled="busy" @click="toggleHiddenSelected">
          Скрытые
        </button>
        <button type="button" class="gal-bar-btn is-danger" :disabled="busy" @click="confirmDeleteSelected">
          Удалить
        </button>
      </div>
    </div>

    <!-- Floating Action Button (FAB) -->
    <Teleport to="body">
      <div v-if="!selectMode && !activePhoto && !comparePhotos" class="gal-fab-wrap">
        <div v-if="fabOpen" class="gal-fab-backdrop" @click="fabOpen = false" />
        <div v-if="fabOpen" class="gal-fab-menu">
          <button type="button" class="gal-fab-item" :disabled="busy" @click="camera?.click()">
            <span v-if="icons.camera" class="gal-fab-ico" v-html="icons.camera"></span>
            <span>Сделать снимок</span>
          </button>
          <button type="button" class="gal-fab-item" :disabled="busy" @click="files?.click()">
            <span v-if="icons.photo" class="gal-fab-ico" v-html="icons.photo"></span>
            <span>Из галереи</span>
          </button>
        </div>
        <button
          type="button"
          class="gal-fab-btn"
          :disabled="busy"
          aria-label="Добавить фото"
          @click="fabOpen = !fabOpen"
        >
          <span class="gal-fab-plus" :class="{ 'is-open': fabOpen }">+</span>
          <span>Фото</span>
        </button>
      </div>
    </Teleport>

    <!-- Immersive Fullscreen Dark Viewer -->
    <Teleport to="body">
      <div v-if="activePhoto" class="gal-viewer" role="dialog" aria-modal="true" aria-label="Просмотр фотографии">
        <header class="gal-viewer-top">
          <div class="gal-viewer-left">
            <button type="button" class="gal-v-icon" aria-label="Закрыть" @click="closeViewer" v-html="icons.back"></button>
            <div class="gal-viewer-titles">
              <strong>{{ activePhoto.title || categoryLabel(activePhoto.categoryId) }}</strong>
              <span>
                {{ currentIndex + 1 }} / {{ filteredPhotos.length }} · {{ dayLabel(activePhoto.takenAt || activePhoto.created) }} · {{ photoStage(activePhoto) }}
              </span>
            </div>
          </div>
          <div class="gal-viewer-top-actions">
            <button
              v-if="onSetCover"
              type="button"
              class="gal-v-icon"
              :class="{ 'is-accent': activePhoto.id === coverId }"
              aria-label="Сделать обложкой"
              @click="setAsCover"
              v-html="icons.home"
            ></button>
            <button
              type="button"
              class="gal-v-icon is-danger"
              aria-label="Удалить"
              @click="confirmRemoveCurrent"
              v-html="icons.trash"
            ></button>
          </div>
        </header>

        <div v-if="annotateMode" class="gal-annotate-banner">
          <span>Проведите пальцем по фото, чтобы отметить размер</span>
          <div class="gal-annotate-banner-actions">
            <button v-if="activePhoto.annotations?.length" type="button" class="gal-mini-pill" @click="clearAnnotations">
              Очистить
            </button>
            <button type="button" class="gal-mini-pill is-solid" @click="annotateMode = false">Готово</button>
          </div>
        </div>

        <div
          ref="stageWrap"
          class="gal-viewer-stage"
          :class="{ 'is-annotating': annotateMode }"
          @touchstart="touchStart"
          @touchmove="touchMove"
          @touchend="touchEnd"
          @touchcancel="gesture = null; draftLine = null"
          @mousedown="onStageMouseDown"
          @mousemove="onStageMouseMove"
          @mouseup="onStageMouseUp"
        >
          <img
            :key="activePhoto.id"
            draggable="false"
            decoding="sync"
            class="gal-viewer-img"
            :class="{ 'is-animating': swipeAnimating }"
            :src="originalUrl || thumb(activePhoto) || undefined"
            :style="{ transform: `translate3d(${swipeX}px, 0, 0) scale(${zoom})` }"
            :alt="activePhoto.title || 'Фотография'"
            @dblclick="!annotateMode && (zoom = zoom === 1 ? 2 : 1)"
          />

          <!-- SVG Annotations Overlay -->
          <svg
            v-if="showAnnotations && (activePhoto.annotations?.length || draftLine || pendingLine)"
            class="gal-anno-svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <g v-for="a in activePhoto.annotations || []" :key="a.id">
              <line :x1="a.x1" :y1="a.y1" :x2="a.x2" :y2="a.y2" stroke="#FDE047" stroke-width="0.9" stroke-dasharray="2 1.2" />
              <circle :cx="a.x1" :cy="a.y1" r="1.4" fill="#FDE047" />
              <circle :cx="a.x2" :cy="a.y2" r="1.4" fill="#FDE047" />
            </g>
            <g v-if="draftLine">
              <line :x1="draftLine.x1" :y1="draftLine.y1" :x2="draftLine.x2" :y2="draftLine.y2" stroke="#FDE047" stroke-width="1" />
              <circle :cx="draftLine.x1" :cy="draftLine.y1" r="1.4" fill="#FDE047" />
              <circle :cx="draftLine.x2" :cy="draftLine.y2" r="1.4" fill="#FDE047" />
            </g>
            <g v-if="pendingLine">
              <line :x1="pendingLine.x1" :y1="pendingLine.y1" :x2="pendingLine.x2" :y2="pendingLine.y2" stroke="#FDE047" stroke-width="1" />
            </g>
          </svg>

          <!-- HTML Labels for Annotations (crisp non-stretched text) -->
          <template v-if="showAnnotations && activePhoto.annotations?.length">
            <span
              v-for="a in activePhoto.annotations"
              :key="'lbl-' + a.id"
              class="gal-anno-pill"
              :style="{ left: `${(a.x1 + a.x2) / 2}%`, top: `${(a.y1 + a.y2) / 2}%` }"
            >
              {{ a.label }}
            </span>
          </template>
        </div>

        <div v-if="activePhoto.description" class="gal-viewer-caption">
          {{ activePhoto.description }}
        </div>

        <footer class="gal-viewer-bar">
          <button type="button" class="gal-v-action" @click="openMetaSheet">
            <span v-if="icons.edit" class="gal-v-act-ico" v-html="icons.edit"></span>
            <span>Теги</span>
          </button>
          <button type="button" class="gal-v-action" @click="shareCurrentPhoto">
            <span v-if="icons.share" class="gal-v-act-ico" v-html="icons.share"></span>
            <span>Отправить</span>
          </button>
        </footer>
      </div>
    </Teleport>

    <!-- Before / After Comparison Overlay -->
    <Teleport to="body">
      <div v-if="comparePhotos" class="gal-viewer" role="dialog" aria-modal="true" aria-label="Сравнение До и После">
        <header class="gal-viewer-top">
          <div class="gal-viewer-left">
            <button type="button" class="gal-v-icon" aria-label="Закрыть" @click="closeCompare" v-html="icons.back"></button>
            <div class="gal-viewer-titles">
              <strong>Сравнение «До / После»</strong>
              <span>Потяните разделитель влево или вправо</span>
            </div>
          </div>
          <button type="button" class="gal-mini-pill" @click="swapCompare">⇄ Поменять</button>
        </header>

        <div class="gal-compare-stage">
          <!-- AFTER (full background) -->
          <img
            class="gal-compare-img"
            :src="compareUrls[1] || thumb(comparePhotos[1])"
            alt="После"
            draggable="false"
          />
          <span class="gal-compare-tag is-right">ПОСЛЕ · {{ dayLabel(comparePhotos[1].takenAt || comparePhotos[1].created) }}</span>

          <!-- BEFORE (clipped left side) -->
          <div class="gal-compare-before" :style="{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }">
            <img
              class="gal-compare-img"
              :src="compareUrls[0] || thumb(comparePhotos[0])"
              alt="До"
              draggable="false"
            />
            <span class="gal-compare-tag is-left">ДО · {{ dayLabel(comparePhotos[0].takenAt || comparePhotos[0].created) }}</span>
          </div>

          <div class="gal-compare-divider" :style="{ left: `${compareSplit}%` }">
            <div class="gal-compare-knob">⇄</div>
          </div>

          <input
            v-model.number="compareSplit"
            type="range"
            min="5"
            max="95"
            class="gal-compare-range"
            aria-label="Ползунок До и После"
          />
        </div>
      </div>
    </Teleport>

    <!-- MD3 Bottom Sheets -->
    <MdBottomSheet
      :open="activeSheet === 'meta'"
      title="Теги и заметка"
      subtitle="Категория, этап работ и комментарий к снимку"
      @close="activeSheet = null"
    >
      <form class="gal-sheet-form" @submit.prevent="saveMetaSheet">
        <div class="gal-sheet-field">
          <span>Этап работ</span>
          <div class="gal-sheet-chips">
            <button
              v-for="st in STAGES"
              :key="st"
              type="button"
              class="gal-sheet-chip"
              :class="{ 'is-active': editStage === st }"
              @click="editStage = st"
            >
              {{ st }}
            </button>
          </div>
        </div>

        <div class="gal-sheet-field">
          <span>Раздел / категория</span>
          <div class="gal-sheet-chips">
            <button
              v-for="[id, name] in allCategories"
              :key="id"
              type="button"
              class="gal-sheet-chip"
              :class="{ 'is-active': editCategoryId === id }"
              @click="editCategoryId = id"
            >
              {{ name }}
            </button>
            <button
              v-if="activePhoto"
              type="button"
              class="gal-sheet-chip"
              :class="{ 'is-active': activePhoto.hiddenWork }"
              @click="toggleViewerHidden"
            >
              Скрытые работы
            </button>
          </div>
          <div class="gal-inline-add">
            <input
              v-model="newCategoryName"
              class="gal-sheet-input"
              maxlength="40"
              placeholder="Новая категория…"
              @keydown.enter.prevent="addCustomCategory"
            />
            <button type="button" class="gal-sheet-add-btn" :disabled="busy || !newCategoryName.trim()" @click="addCustomCategory">+</button>
          </div>
        </div>

        <label class="gal-sheet-field">
          <span>Название</span>
          <input v-model="editTitle" class="gal-sheet-input" maxlength="200" placeholder="Например, Коллекторный узел" />
        </label>

        <label class="gal-sheet-field">
          <span>Комментарий</span>
          <textarea v-model="editDescription" class="gal-sheet-input" rows="2" maxlength="4000" placeholder="Глубина штробы, давление опрессовки…"></textarea>
        </label>

        <div class="gal-sheet-actions">
          <button type="button" class="gal-sheet-btn-sec" @click="activeSheet = null">Отмена</button>
          <button type="submit" class="gal-sheet-btn-pri" :disabled="busy">Сохранить</button>
        </div>
      </form>
    </MdBottomSheet>

    <MdBottomSheet
      :open="activeSheet === 'batch'"
      :title="`Сортировка (${selectedIds.size} фото)`"
      subtitle="Назначить категорию или этап всем выбранным снимкам"
      @close="activeSheet = null"
    >
      <div class="gal-sheet-form">
        <div class="gal-sheet-field">
          <span>Перенести в раздел</span>
          <div class="gal-batch-grid">
            <button
              v-for="[id, name] in allCategories"
              :key="id"
              type="button"
              class="gal-batch-btn"
              @click="applyBatchCategory(id)"
            >
              {{ name }}
            </button>
          </div>
        </div>
        <div class="gal-sheet-field">
          <span>Назначить этап</span>
          <div class="gal-batch-grid">
            <button
              v-for="st in STAGES"
              :key="st"
              type="button"
              class="gal-batch-btn"
              @click="applyBatchCategory('', st)"
            >
              {{ st }}
            </button>
          </div>
        </div>
      </div>
    </MdBottomSheet>

    <MdBottomSheet
      :open="activeSheet === 'newCategory'"
      title="Новая категория"
      subtitle="Добавится в фильтры и будет доступна при разметке фото"
      @close="activeSheet = null"
    >
      <form class="gal-sheet-form" @submit.prevent="addCustomCategory">
        <label class="gal-sheet-field">
          <span>Название категории</span>
          <input
            v-model="newCategoryName"
            class="gal-sheet-input"
            maxlength="40"
            placeholder="Например, Вентиляция или Бассейн"
            autofocus
          />
        </label>
        <div class="gal-sheet-actions">
          <button type="button" class="gal-sheet-btn-sec" @click="activeSheet = null">Отмена</button>
          <button type="submit" class="gal-sheet-btn-pri" :disabled="busy || !newCategoryName.trim()">Создать</button>
        </div>
      </form>
    </MdBottomSheet>
  </section>
</template>

<style scoped>
.gal-v2 {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 84px;
}

.gal-mode-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
}
.gal-mode-btn {
  min-height: 30px;
  padding: 4px 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 12px;
  font-weight: 600;
}
.gal-mode-btn.is-active {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}

.gal-error {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font-size: 13px;
}

.gal-chips-strip {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  overflow-y: visible;
  padding: 12px 4px 4px;
  margin-top: -8px;
  scrollbar-width: none;
}
.gal-chips-strip::-webkit-scrollbar {
  display: none;
}
.gal-chips-strip .chip {
  flex: none;
  white-space: nowrap;
}
.gal-chips-strip .section-chip-wrap {
  position: relative;
  display: inline-flex;
  flex: none;
}
.gal-chips-strip .section-delete-cross {
  animation: delete-cross-pop 220ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

/* Stages view */
.gal-stages-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.gal-stages-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.gal-stage-card {
  display: flex;
  flex-direction: column;
  padding: 0;
  border: 0;
  border-radius: 20px;
  overflow: hidden;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  box-shadow: var(--shadow, 0 2px 10px rgba(0, 0, 0, 0.05));
  text-align: left;
}
.gal-stage-cover {
  position: relative;
  height: 112px;
  width: 100%;
  background: var(--md-sys-color-surface-container-low);
  display: grid;
  place-items: center;
  overflow: hidden;
}
.gal-stage-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.gal-stage-placeholder {
  color: var(--md-sys-color-on-surface-variant);
  opacity: 0.5;
}
.gal-stage-count {
  position: absolute;
  left: 8px;
  bottom: 8px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(20, 22, 18, 0.62);
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
}
.gal-stage-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px 12px;
}
.gal-stage-meta strong {
  font-size: 14px;
  color: var(--md-sys-color-on-surface);
}
.gal-stage-meta span {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
}
.gal-compare-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 12px 16px;
  border: 0;
  border-radius: 18px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 14px;
  font-weight: 600;
}
.gal-compare-cta {
  font-size: 13px;
  opacity: 0.85;
}

/* Date-grouped feed */
.gal-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.gal-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
  font-size: 13px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface-variant);
}
.gal-group-count {
  font-weight: 500;
  opacity: 0.75;
}
.gal-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.gal-tile {
  position: relative;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 14px;
  overflow: hidden;
  background: var(--md-sys-color-surface-container-low);
  -webkit-touch-callout: none;
  user-select: none;
  transition: transform 0.14s ease;
}
.gal-tile:active {
  transform: scale(0.97);
}
.gal-tile.is-selected {
  outline: 3px solid var(--md-sys-color-primary);
  outline-offset: -3px;
}
.gal-tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.gal-tile-badges {
  position: absolute;
  inset: auto 6px 6px 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}
.gal-badge-cat {
  max-width: 100%;
  padding: 2px 7px;
  border-radius: 7px;
  background: rgba(20, 22, 18, 0.68);
  color: #f6f7f2;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gal-badge-hidden {
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(20, 22, 18, 0.68);
  color: #fde68a;
  font-size: 10px;
  font-weight: 600;
}
.gal-badge-mark {
  padding: 2px 5px;
  border-radius: 6px;
  background: rgba(20, 22, 18, 0.65);
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
}
.gal-tile-check {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(20, 22, 18, 0.4);
  border: 2px solid #ffffff;
  color: #ffffff;
}
.gal-tile-check.is-checked {
  background: var(--md-sys-color-primary);
  border-color: var(--md-sys-color-primary);
}
.gal-tile-check :deep(.icon) {
  width: 13px;
  height: 13px;
}

.gal-empty-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 24px 18px;
  border-radius: 20px;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  box-shadow: var(--shadow, 0 2px 10px rgba(0, 0, 0, 0.05));
  text-align: center;
}
.gal-empty-card strong {
  font-size: 15px;
  color: var(--md-sys-color-on-surface);
}
.gal-empty-card span {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
  line-height: 1.4;
}

/* Multi-select bar */
.gal-select-bar {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(82px + env(safe-area-inset-bottom));
  z-index: 90;
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 20px;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
}
.gal-select-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.gal-select-close {
  width: 28px;
  height: 28px;
  min-height: 28px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 18px;
  font-weight: 600;
}
.gal-select-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.gal-bar-btn {
  min-height: 32px;
  padding: 5px 11px;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 12px;
  font-weight: 600;
}
.gal-bar-btn.is-tonal {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.gal-bar-btn.is-solid {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}
.gal-bar-btn.is-danger {
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}

/* Floating Action Button */
.gal-fab-wrap {
  position: fixed;
  right: 16px;
  bottom: calc(84px + env(safe-area-inset-bottom));
  z-index: 80;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}
.gal-fab-backdrop {
  position: fixed;
  inset: 0;
  z-index: -1;
}
.gal-fab-menu {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.gal-fab-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 8px 16px;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  color: var(--md-sys-color-on-surface);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.16);
}
.gal-fab-ico :deep(.icon) {
  width: 17px;
  height: 17px;
}
.gal-fab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 50px;
  padding: 0 20px;
  border: 0;
  border-radius: 18px;
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-size: 14px;
  font-weight: 600;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);
}
.gal-fab-plus {
  font-size: 20px;
  line-height: 1;
  transition: transform 0.18s ease;
}
.gal-fab-plus.is-open {
  transform: rotate(45deg);
}

/* Fullscreen Dark Viewer & Compare */
.gal-viewer {
  position: fixed;
  inset: 0;
  z-index: 1150;
  display: flex;
  flex-direction: column;
  background: #0d0f0b;
  color: #f2f4ec;
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}
.gal-viewer-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  flex: none;
}
.gal-viewer-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.gal-viewer-titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.gal-viewer-titles strong {
  font-size: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gal-viewer-titles span {
  font-size: 12px;
  color: rgba(242, 244, 236, 0.65);
}
.gal-viewer-top-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.gal-v-icon {
  width: 38px;
  height: 38px;
  min-height: 38px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.1);
  color: #f2f4ec;
}
.gal-v-icon.is-accent {
  background: #b8ce97;
  color: #1f2a12;
}
.gal-v-icon.is-danger {
  color: #fca5a5;
}
.gal-v-icon :deep(.icon) {
  width: 19px;
  height: 19px;
}

.gal-annotate-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0 12px 8px;
  padding: 8px 12px;
  border-radius: 14px;
  background: rgba(253, 224, 71, 0.16);
  color: #fde047;
  font-size: 12px;
}
.gal-annotate-banner-actions {
  display: flex;
  gap: 6px;
  flex: none;
}
.gal-mini-pill {
  min-height: 28px;
  padding: 4px 10px;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
}
.gal-mini-pill.is-solid {
  background: #fde047;
  color: #181a14;
}

.gal-viewer-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  touch-action: none;
}
.gal-viewer-stage.is-annotating {
  cursor: crosshair;
}
.gal-viewer-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  user-select: none;
  will-change: transform;
}
.gal-viewer-img.is-animating {
  transition: transform 0.22s cubic-bezier(0.2, 0.85, 0.25, 1);
}
.gal-anno-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.gal-anno-pill {
  position: absolute;
  transform: translate(-50%, -135%);
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.78);
  color: #fde047;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
}

.gal-viewer-caption {
  padding: 8px 16px 2px;
  font-size: 13px;
  color: rgba(242, 244, 236, 0.85);
  text-align: center;
}

.gal-viewer-bar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 10px 14px 14px;
  flex: none;
}
.gal-inline-add {
  display: flex;
  gap: 8px;
  margin-top: 2px;
}
.gal-sheet-add-btn {
  width: 44px;
  min-width: 44px;
  min-height: 44px;
  border: 0;
  border-radius: 14px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 20px;
  font-weight: 600;
}
.gal-v-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 54px;
  padding: 6px 4px;
  border: 0;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.09);
  color: #f2f4ec;
  font-size: 12px;
  font-weight: 500;
}
.gal-v-action.is-active {
  background: #b8ce97;
  color: #1f2a12;
  font-weight: 600;
}
.gal-v-act-ico :deep(.icon) {
  width: 18px;
  height: 18px;
}
.gal-v-act-emoji {
  font-size: 16px;
  line-height: 1;
}

/* Before / After compare stage */
.gal-compare-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 0 12px 14px;
  border-radius: 20px;
  overflow: hidden;
  background: #171a14;
}
.gal-compare-before {
  position: absolute;
  inset: 0;
}
.gal-compare-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
}
.gal-compare-tag {
  position: absolute;
  top: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.62);
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  pointer-events: none;
}
.gal-compare-tag.is-left {
  left: 12px;
}
.gal-compare-tag.is-right {
  right: 12px;
}
.gal-compare-divider {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #ffffff;
  pointer-events: none;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.4);
}
.gal-compare-knob {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: #ffffff;
  color: #1b1d18;
  display: grid;
  place-items: center;
  font-size: 15px;
  font-weight: 700;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
}
.gal-compare-range {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: ew-resize;
  margin: 0;
}

/* Bottom sheet inner forms */
.gal-sheet-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.gal-sheet-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
}
.gal-sheet-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.gal-sheet-chip {
  min-height: 34px;
  padding: 6px 12px;
  border: 0;
  border-radius: 10px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 13px;
  font-weight: 500;
}
.gal-sheet-chip.is-active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}
.gal-sheet-input {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid var(--md-sys-color-outline-variant, rgba(120, 125, 114, 0.25));
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 15px;
  font-family: inherit;
  box-sizing: border-box;
}
.gal-sheet-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.gal-sheet-btn-pri,
.gal-sheet-btn-sec {
  min-height: 44px;
  border: 0;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
}
.gal-sheet-btn-pri {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}
.gal-sheet-btn-sec {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.gal-batch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.gal-batch-btn {
  min-height: 42px;
  padding: 8px 12px;
  border: 0;
  border-radius: 14px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 13px;
  font-weight: 600;
  text-align: left;
}
</style>
