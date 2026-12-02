<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

type Line = {
  id: string
  name: string
  qty: number
  price: number
  priceFormatted: string
  unit: string
  units: string[]
  approximate?: boolean
  comment?: string
  conditionsHtml: string
  sum: string
}
type Section = { name: string; collapsed: boolean; lines: Line[]; sum: string }

const props = defineProps<{
  estimateId: string
  title: string
  customer: string
  count: number
  extra: boolean
  backLabel: string
  native: boolean
  grand: string
  activeSection: string
  searchQuery: string
  detailsOpen: boolean
  detailsSummary: string
  sections: Section[]
  approximateNote: string
  icons: Record<string, string>
  conflictHtml: string
  detailsHtml: string
  sectionControlsHtml: string
  extraHtml: string
  onSelectSection: (name: string) => void
  onDeleteSection: (name: string) => void
  onAddSection: () => void
  onAddWork?: (name: string) => void
  onToggleCondition?: (id: string, value: string) => void
  onSearchChange: (q: string) => void
  onToggleDetails: () => void
  onUpdateLine: (id: string, patch: { qty: number; price: number; unit: string; comment: string; approximate: boolean }) => Promise<boolean | undefined>
  onRemoveLine?: (id: string) => void
  onEditLine?: (id: string) => void
  onAction: (name: string) => void
  formatMoney: (value: number) => string
}>()

const search = ref(props.searchQuery)
watch(search, value => props.onSearchChange(value), { flush: 'sync' })

const currentSection = computed(() =>
  props.sections.find(s => s.name === props.activeSection) || props.sections[0] || null
)

const chipsStrip = ref<HTMLElement>()
const pagerViewport = ref<HTMLElement>()
const canScrollLeft = ref(false)
const canScrollRight = ref(false)
const deleteChipSection = ref<string | null>(null)
const dragOffset = ref(0)
const isDragging = ref(false)
const pagerSlidesOpen = ref(false)
const suppressPagerTransition = ref(false)
const viewportHeight = ref('')

const activeIndex = computed(() => {
  const idx = props.sections.findIndex(s => s.name === currentSection.value?.name)
  return idx >= 0 ? idx : 0
})

const viewportStyle = computed(() =>
  viewportHeight.value ? { height: viewportHeight.value } : undefined
)

const trackStyle = computed(() => ({
  transform: `translate3d(calc(${-activeIndex.value * 100}% + ${dragOffset.value}px), 0, 0)`
}))

let chipScrollRaf = 0
let pagerIdleTimer: ReturnType<typeof setTimeout> | undefined
let chipHoldTimer: ReturnType<typeof setTimeout> | undefined
let chipHoldStartX = 0
let chipHoldStartY = 0
let chipHoldUntil = 0
let chipsResizeObserver: ResizeObserver | undefined

function updateChipFades() {
  const strip = chipsStrip.value
  if (!strip) {
    canScrollLeft.value = false
    canScrollRight.value = false
    return
  }
  const max = Math.max(0, strip.scrollWidth - strip.clientWidth)
  canScrollLeft.value = strip.scrollLeft > 4
  canScrollRight.value = strip.scrollLeft < max - 4
}

function stopChipScrollAnim() {
  cancelAnimationFrame(chipScrollRaf)
  chipScrollRaf = 0
}

function animateChipStripTo(target: number, duration = 320) {
  const strip = chipsStrip.value
  if (!strip) return
  stopChipScrollAnim()
  const delta = target - strip.scrollLeft
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (Math.abs(delta) < 1 || reduced) {
    strip.scrollLeft = target
    updateChipFades()
    return
  }
  const start = strip.scrollLeft
  const t0 = performance.now()
  const cancelOnUser = () => {
    stopChipScrollAnim()
    cleanup()
  }
  const cleanup = () => {
    strip.removeEventListener('pointerdown', cancelOnUser)
    strip.removeEventListener('touchstart', cancelOnUser)
    strip.removeEventListener('wheel', cancelOnUser)
  }
  strip.addEventListener('pointerdown', cancelOnUser, { passive: true, once: true })
  strip.addEventListener('touchstart', cancelOnUser, { passive: true, once: true })
  strip.addEventListener('wheel', cancelOnUser, { passive: true, once: true })
  const tick = (now: number) => {
    if (!strip.isConnected) {
      cleanup()
      chipScrollRaf = 0
      return
    }
    const progress = Math.min(1, (now - t0) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    strip.scrollLeft = start + delta * eased
    updateChipFades()
    if (progress < 1) chipScrollRaf = requestAnimationFrame(tick)
    else {
      cleanup()
      chipScrollRaf = 0
    }
  }
  chipScrollRaf = requestAnimationFrame(tick)
}

function scrollActiveChipIntoView(smooth = true) {
  const strip = chipsStrip.value
  if (!strip) return
  updateChipFades()
  const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth)
  if (maxScroll <= 0) return
  const activeChip = strip.querySelector('.chip.selected') as HTMLElement | null
  if (!activeChip) return
  const stripRect = strip.getBoundingClientRect()
  const chipRect = activeChip.getBoundingClientRect()
  const chipLeft = chipRect.left - stripRect.left + strip.scrollLeft
  const hasNext = Boolean(activeChip.closest('.section-chip-wrap')?.nextElementSibling)
  const rightSpace = hasNext
    ? Math.max((strip.clientWidth - chipRect.width) / 2, Math.min(88, Math.max(0, strip.clientWidth - chipRect.width - 16)))
    : (strip.clientWidth - chipRect.width) / 2
  const target = Math.max(0, Math.min(maxScroll, chipLeft + chipRect.width + rightSpace - strip.clientWidth))
  if (smooth) animateChipStripTo(target, 320)
  else {
    stopChipScrollAnim()
    strip.scrollLeft = target
    updateChipFades()
  }
}

function selectChip(name: string) {
  if (Date.now() < chipHoldUntil) return
  deleteChipSection.value = null
  if (name === currentSection.value?.name) {
    scrollActiveChipIntoView(true)
    return
  }
  props.onSelectSection(name)
}

function stopChipHold() {
  clearTimeout(chipHoldTimer)
  chipHoldTimer = undefined
}

function startChipHold(event: PointerEvent, name: string) {
  if (event.button !== 0) return
  stopChipHold()
  chipHoldStartX = event.clientX
  chipHoldStartY = event.clientY
  chipHoldTimer = setTimeout(() => {
    chipHoldTimer = undefined
    chipHoldUntil = Date.now() + 700
    deleteChipSection.value = name
  }, 550)
}

function moveChipHold(event: PointerEvent) {
  if (chipHoldTimer && Math.hypot(event.clientX - chipHoldStartX, event.clientY - chipHoldStartY) > 8) {
    stopChipHold()
  }
}

function confirmDeleteSection(name: string) {
  deleteChipSection.value = null
  props.onDeleteSection(name)
}

function dismissDeleteChip(event: PointerEvent) {
  if (!deleteChipSection.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('.section-chip-wrap, dialog')) return
  deleteChipSection.value = null
}

watch(deleteChipSection, active => {
  if (active) document.addEventListener('pointerdown', dismissDeleteChip, true)
  else document.removeEventListener('pointerdown', dismissDeleteChip, true)
})

let swipeId: number | null = null
let swipeStartX = 0
let swipeStartY = 0
let swipeStartTime = 0
let swipeAxis: 'horizontal' | 'vertical' | null = null
let swipeDx = 0

function measureSlideHeight(index: number) {
  const slides = pagerViewport.value?.querySelectorAll('.estimate-pager-slide')
  const slide = slides?.[index] as HTMLElement | undefined
  return slide ? slide.offsetHeight : 0
}

function schedulePagerClose() {
  clearTimeout(pagerIdleTimer)
  pagerIdleTimer = setTimeout(() => {
    pagerSlidesOpen.value = false
    viewportHeight.value = ''
  }, 300)
}

function onPagerTransitionEnd() {
  clearTimeout(pagerIdleTimer)
  if (!isDragging.value) {
    pagerSlidesOpen.value = false
    viewportHeight.value = ''
  }
}

function onSectionTouchStart(event: TouchEvent) {
  if (props.sections.length < 2 || event.touches.length !== 1 || normalizedQuery.value) {
    swipeId = null
    return
  }
  const target = event.target as HTMLElement | null
  if (target?.closest('button, input, textarea, select, a, [data-work-condition]')) {
    swipeId = null
    return
  }
  const touch = event.touches[0]
  swipeId = touch.identifier
  swipeStartX = touch.clientX
  swipeStartY = touch.clientY
  swipeStartTime = performance.now()
  swipeAxis = null
  swipeDx = 0
}

function onSectionTouchMove(event: TouchEvent) {
  if (swipeId === null || event.touches.length !== 1) return
  const touch = Array.from(event.touches).find(t => t.identifier === swipeId)
  if (!touch) return
  const dx = touch.clientX - swipeStartX
  const dy = touch.clientY - swipeStartY
  if (!swipeAxis && Math.hypot(dx, dy) > 10) {
    swipeAxis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'horizontal' : 'vertical'
    if (swipeAxis === 'horizontal') {
      clearTimeout(pagerIdleTimer)
      const currentH = pagerViewport.value?.offsetHeight || measureSlideHeight(activeIndex.value)
      if (currentH > 0) viewportHeight.value = `${currentH}px`
      isDragging.value = true
      pagerSlidesOpen.value = true
    }
  }
  if (swipeAxis === 'horizontal') {
    if (event.cancelable) event.preventDefault()
    const atStart = activeIndex.value === 0 && dx > 0
    const atEnd = activeIndex.value === props.sections.length - 1 && dx < 0
    const width = pagerViewport.value?.clientWidth || 360
    const damped = atStart || atEnd ? dx * 0.25 : dx
    dragOffset.value = Math.max(-width, Math.min(width, damped))
    swipeDx = dx
  }
}

function onSectionTouchEnd(event: TouchEvent) {
  if (swipeId === null) return
  const ended = Array.from(event.changedTouches).some(t => t.identifier === swipeId)
  const axis = swipeAxis
  const dx = swipeDx
  const elapsed = Math.max(1, performance.now() - swipeStartTime)
  swipeId = null
  swipeAxis = null
  swipeDx = 0
  if (axis !== 'horizontal') return
  isDragging.value = false
  dragOffset.value = 0
  const width = pagerViewport.value?.clientWidth || 360
  const velocity = Math.abs(dx) / elapsed
  const commit = ended && (Math.abs(dx) > Math.min(84, width * 0.22) || (Math.abs(dx) > 28 && velocity > 0.35))
  const idx = activeIndex.value
  const nextIdx = dx < 0 ? idx + 1 : idx - 1
  if (commit && nextIdx >= 0 && nextIdx < props.sections.length) {
    props.onSelectSection(props.sections[nextIdx].name)
  } else {
    schedulePagerClose()
  }
}

function resetSectionSwipe() {
  if (swipeAxis === 'horizontal') {
    isDragging.value = false
    dragOffset.value = 0
    schedulePagerClose()
  }
  swipeId = null
  swipeAxis = null
  swipeDx = 0
}

function handleDelegatedClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  const btn = target?.closest('[data-work-condition]') as HTMLElement | null
  if (!btn) return
  const id = btn.dataset.workCondition
  const value = btn.dataset.conditionValue
  if (id && value) props.onToggleCondition?.(id, value)
}

watch(
  () => activeIndex.value,
  async (next, prev) => {
    if (prev !== undefined && next !== prev && !suppressPagerTransition.value) {
      if (!viewportHeight.value) {
        const startH = pagerViewport.value?.offsetHeight || measureSlideHeight(prev)
        if (startH > 0) viewportHeight.value = `${startH}px`
      }
      pagerSlidesOpen.value = true
      await nextTick()
      const targetH = measureSlideHeight(next)
      requestAnimationFrame(() => {
        if (targetH > 0 && pagerSlidesOpen.value) viewportHeight.value = `${targetH}px`
      })
      schedulePagerClose()
    } else {
      await nextTick()
    }
    scrollActiveChipIntoView(true)
  }
)

watch(
  () => props.sections.length,
  async () => {
    await nextTick()
    scrollActiveChipIntoView(true)
  }
)

watch(
  () => props.estimateId,
  async () => {
    suppressPagerTransition.value = true
    clearTimeout(pagerIdleTimer)
    pagerSlidesOpen.value = false
    viewportHeight.value = ''
    isDragging.value = false
    dragOffset.value = 0
    search.value = props.searchQuery
    deleteChipSection.value = null
    await nextTick()
    suppressPagerTransition.value = false
    if (chipsStrip.value) chipsStrip.value.scrollLeft = 0
    scrollActiveChipIntoView(false)
  }
)

onMounted(async () => {
  await nextTick()
  if (chipsStrip.value && typeof ResizeObserver === 'function') {
    chipsResizeObserver = new ResizeObserver(updateChipFades)
    chipsResizeObserver.observe(chipsStrip.value)
  }
  const idx = props.sections.findIndex(s => s.name === currentSection.value?.name)
  scrollActiveChipIntoView(idx > 0)
})

const normalizedQuery = computed(() => search.value.trim().toLowerCase().replaceAll('ё', 'е'))
const searchResults = computed(() => {
  const q = normalizedQuery.value
  if (!q) return []
  return props.sections.flatMap(sec =>
    sec.lines
      .filter(line => {
        const hay = `${line.name} ${line.comment || ''} ${sec.name}`.toLowerCase().replaceAll('ё', 'е')
        return hay.includes(q)
      })
      .map(line => ({ ...line, sectionName: sec.name }))
  )
})

const summarySheetOpen = ref(false)
const totalPulse = ref(false)
let totalPulseTimer: ReturnType<typeof setTimeout> | undefined

watch(() => props.grand, (next, prev) => {
  if (next === prev) return
  totalPulse.value = false
  requestAnimationFrame(() => {
    totalPulse.value = true
    clearTimeout(totalPulseTimer)
    totalPulseTimer = setTimeout(() => { totalPulse.value = false }, 460)
  })
})

onUnmounted(() => {
  clearTimeout(totalPulseTimer)
  clearTimeout(pagerIdleTimer)
  stopChipScrollAnim()
  stopChipHold()
  chipsResizeObserver?.disconnect()
  document.removeEventListener('pointerdown', dismissDeleteChip, true)
})
const editingLine = ref<Line | null>(null)
const draftQty = ref(0)
const draftPrice = ref(0)
const draftUnit = ref('')
const draftComment = ref('')
const draftApproximate = ref(false)
const saving = ref(false)

// Lock background scroll whenever any bottom sheet is open
watch(
  [summarySheetOpen, editingLine, () => props.detailsOpen],
  ([summary, edit, details]) => {
    const locked = Boolean(summary || edit || details)
    document.documentElement.classList.toggle('modal-open', locked)
  },
  { immediate: true }
)
onUnmounted(() => {
  document.documentElement.classList.remove('modal-open')
})

function openQuickEdit(line: Line, event: Event) {
  const target = event.target as HTMLElement | null
  if (target?.closest('[data-work-condition], button, input, select')) return
  editingLine.value = line
  draftQty.value = line.qty
  draftPrice.value = line.price
  draftUnit.value = line.unit
  draftComment.value = line.comment || ''
  draftApproximate.value = Boolean(line.approximate)
}

function closeQuickEdit() {
  editingLine.value = null
}

const draftTotal = computed(() => props.formatMoney((Number(draftQty.value) || 0) * (Number(draftPrice.value) || 0)))

function stepQty(delta: number) {
  const next = Math.max(0, Math.round(((Number(draftQty.value) || 0) + delta) * 100) / 100)
  draftQty.value = next
}

async function saveQuickEdit() {
  if (!editingLine.value || saving.value) return
  saving.value = true
  try {
    const ok = await props.onUpdateLine(editingLine.value.id, {
      qty: Number(draftQty.value),
      price: Number(draftPrice.value),
      unit: draftUnit.value,
      comment: draftComment.value.trim(),
      approximate: draftApproximate.value
    })
    if (ok !== false) editingLine.value = null
  } finally {
    saving.value = false
  }
}

function jumpToSectionFromSummary(name: string) {
  summarySheetOpen.value = false
  search.value = ''
  props.onSelectSection(name)
}

function back() {
  if (editingLine.value) {
    editingLine.value = null
    return true
  }
  if (summarySheetOpen.value) {
    summarySheetOpen.value = false
    return true
  }
  if (props.detailsOpen) {
    props.onToggleDetails()
    return true
  }
  return false
}

defineExpose({ back })
</script>

<template>
  <header class="editor-topbar">
    <button type="button" class="round editor-back-btn" data-action="back" :aria-label="backLabel" :title="backLabel" v-html="icons.back"></button>
    <div class="editor-topbar-copy">
      <p class="eyebrow" v-if="extra">Дополнительные работы</p>
      <h1>{{ title }}</h1>
      <p class="editor-topbar-sub">{{ count }} позиций · {{ grand }}</p>
    </div>
    <div class="editor-topbar-actions">
      <button type="button" class="round" aria-label="Реквизиты объекта" title="Реквизиты объекта" @click="onToggleDetails" v-html="icons.user"></button>
      <button v-if="!extra" type="button" class="round" data-action="duplicate" aria-label="Создать копию сметы" title="Создать копию" v-html="icons.file"></button>
    </div>
  </header>

  <div v-if="conflictHtml" v-html="conflictHtml"></div>

  <div class="editor-grid">
    <div class="editor-main">
      <!-- Sticky In-Estimate Search & Horizontal Section Tabs -->
      <div class="editor-sticky-controls">
        <div v-if="count > 0" class="search editor-search">
          <span v-html="icons.search"></span>
          <input v-model="search" type="search" aria-label="Поиск по смете" placeholder="Найти работу в смете…">
        </div>
        <div v-if="sections.length" class="estimate-section-actions">
          <div
            ref="chipsStrip"
            class="filters estimate-section-chips"
            :class="{ 'fade-left': canScrollLeft, 'fade-right': canScrollRight }"
            @scroll="updateChipFades"
          >
            <span v-for="sec in sections" :key="sec.name" class="section-chip-wrap">
              <button
                type="button"
                class="chip"
                :class="{ selected: sec.name === currentSection?.name }"
                :data-estimate-section-jump="sec.name"
                @click="selectChip(sec.name)"
                @pointerdown="startChipHold($event, sec.name)"
                @pointermove="moveChipHold"
                @pointerup="stopChipHold"
                @pointercancel="stopChipHold"
                @contextmenu.prevent
              >{{ sec.name }}</button>
              <Transition name="delete-cross">
                <button
                  v-if="deleteChipSection === sec.name"
                  type="button"
                  class="section-delete-cross"
                  :aria-label="'Удалить раздел ' + sec.name"
                  title="Удалить раздел"
                  @click.stop="confirmDeleteSection(sec.name)"
                  v-html="icons.close"
                ></button>
              </Transition>
            </span>
            <button
              type="button"
              class="chip section-add"
              aria-label="Добавить раздел монтажных работ"
              title="Добавить раздел монтажных работ"
              @click="onAddSection"
              v-html="icons.plus"
            ></button>
          </div>
        </div>
        <div v-else class="estimate-section-actions" v-html="sectionControlsHtml"></div>
      </div>

      <!-- Search Results Mode -->
      <div v-if="normalizedQuery" class="estimate-section editor-search-results" @click="handleDelegatedClick">
        <div class="section-title">
          <h3>Найдено позиций: {{ searchResults.length }}</h3>
          <button type="button" class="button outline editor-clear-search" @click="search = ''">Сбросить</button>
        </div>
        <div v-if="searchResults.length" class="compact-work-list">
          <div
            v-for="line in searchResults"
            :key="line.id"
            class="work-row-compact"
            role="button"
            tabindex="0"
            @click="openQuickEdit(line, $event)"
            @keydown.enter.prevent="openQuickEdit(line, $event)"
          >
            <div class="work-compact-main">
              <div class="work-compact-title">
                <span>{{ line.name }}</span>
                <span v-if="line.approximate" class="approx-mark" :title="approximateNote" aria-label="Ориентировочный объём">**</span>
              </div>
              <div class="work-compact-meta">
                <span class="work-compact-section">{{ line.sectionName }}</span> · <span class="work-qty-pill">{{ line.qty }} {{ line.unit }}</span> × {{ line.priceFormatted }}
              </div>
              <p v-if="line.comment" class="work-comment">{{ line.comment }}</p>
              <div v-if="line.conditionsHtml" class="estimate-conditions-fragment" v-html="line.conditionsHtml"></div>
            </div>
            <div class="work-compact-right">
              <span class="work-compact-sum">{{ line.sum }}</span>
              <div class="work-compact-actions">
                <button type="button" class="delete" :aria-label="'Удалить ' + line.name" title="Удалить работу" @click.stop="onRemoveLine?.(line.id)" v-html="icons.trash"></button>
              </div>
            </div>
          </div>
        </div>
        <p v-else class="empty">По запросу «{{ search }}» работы не найдены.</p>
      </div>

      <!-- Mode 1: YouTube-Style Horizontal Pager Sections View -->
      <div
        v-else-if="sections.length"
        ref="pagerViewport"
        class="estimate-sections-list estimate-sections-viewport"
        :style="viewportStyle"
        @click="handleDelegatedClick"
        @touchstart.passive="onSectionTouchStart"
        @touchmove="onSectionTouchMove"
        @touchend.passive="onSectionTouchEnd"
        @touchcancel="resetSectionSwipe"
      >
        <div
          class="estimate-pager-track"
          :class="{ 'is-dragging': isDragging || suppressPagerTransition }"
          :style="trackStyle"
          @transitionend.self="onPagerTransitionEnd"
        >
          <section
            v-for="(sec, idx) in sections"
            :key="sec.name"
            class="estimate-section estimate-pager-slide"
            :class="{ 'is-active': idx === activeIndex, 'is-visible': pagerSlidesOpen }"
            :data-estimate-section-panel="sec.name"
            :data-section-empty="!sec.lines.length"
            :aria-hidden="idx !== activeIndex"
          >
            <div class="section-title">
              <h3>{{ sec.name }} · {{ sec.lines.length }}</h3>
              <div class="section-controls">
                <button v-if="sec.lines.length" type="button" class="button tonal" :data-add-section="sec.name" @click="onAddWork?.(sec.name)">
                  <span v-html="icons.plus"></span>Добавить
                </button>
              </div>
            </div>

            <div class="section-body">
              <template v-if="sec.lines.length">
                <div class="compact-work-list">
                  <div
                    v-for="line in sec.lines"
                    :key="line.id"
                    class="work-row-compact"
                    role="button"
                    tabindex="0"
                    @click="openQuickEdit(line, $event)"
                    @keydown.enter.prevent="openQuickEdit(line, $event)"
                  >
                    <div class="work-compact-main">
                      <div class="work-compact-title">
                        <span>{{ line.name }}</span>
                        <span v-if="line.approximate" class="approx-mark" :title="approximateNote" aria-label="Ориентировочный объём">**</span>
                      </div>
                      <div class="work-compact-meta">
                        <span class="work-qty-pill">{{ line.qty }} {{ line.unit }}</span> × {{ line.priceFormatted }}
                      </div>
                      <p v-if="line.comment" class="work-comment">{{ line.comment }}</p>
                      <div v-if="line.conditionsHtml" class="estimate-conditions-fragment" v-html="line.conditionsHtml"></div>
                    </div>
                    <div class="work-compact-right">
                      <span class="work-compact-sum">{{ line.sum }}</span>
                      <div class="work-compact-actions">
                        <button type="button" class="delete" :aria-label="'Удалить ' + line.name" title="Удалить работу" @click.stop="onRemoveLine?.(line.id)" v-html="icons.trash"></button>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
              <div v-else class="section-empty">
                <span class="section-empty-icon"><i v-html="icons.file"></i><span v-html="icons.plus"></span></span>
                <strong>Пока нет работ</strong>
                <p>Добавьте работы из справочника или создайте свои</p>
                <button type="button" class="button primary" :data-add-section="sec.name" @click="onAddWork?.(sec.name)"><span v-html="icons.plus"></span>Добавить работы</button>
              </div>
              <p v-if="sec.lines.some(line => line.approximate)" class="approx-note">{{ approximateNote }}</p>
            </div>

            <div class="section-total">
              <span>Итого по разделу</span>
              <strong>{{ sec.sum }}</strong>
            </div>
          </section>
        </div>
      </div>

      <div v-if="extraHtml" v-html="extraHtml"></div>
    </div>

    <!-- Desktop Summary Sidebar -->
    <aside class="panel summary desktop-summary">
      <h3>Стоимость работ</h3>
      <div class="summary-lines">
        <button
          v-for="sec in sections"
          :key="sec.name"
          type="button"
          class="summary-line summary-category"
          :class="{ 'is-current': currentSection?.name === sec.name }"
          @click="jumpToSectionFromSummary(sec.name)"
        >
          <span>{{ sec.name }}</span>
          <span>{{ sec.sum }}</span>
        </button>
      </div>
      <div class="grand">
        <span class="small">Итого по смете</span>
        <strong :class="{ 'is-total-pulsing': totalPulse }">{{ grand }}</strong>
        <button class="button primary" data-action="print"><span v-html="icons.download"></span>Сохранить в PDF</button>
        <button v-if="native" class="button outline share-pdf" data-action="share-pdf"><span v-html="icons.share"></span>Отправить PDF</button>
      </div>
      <p class="small" style="margin-top:12px">Только работы. Материалы не включены.</p>
      <button v-if="!extra" class="button danger" style="margin-top:15px;width:100%" data-action="delete-estimate">Удалить смету</button>
    </aside>
  </div>

  <!-- Mobile/APK Floating Add Work FAB (only when section has works) -->
  <button
    v-if="currentSection && currentSection.lines.length > 0"
    type="button"
    class="editor-fab"
    :data-add-section="currentSection.name"
    aria-label="Добавить работу в раздел"
    @click="onAddWork?.(currentSection.name)"
  >
    <span v-html="icons.plus"></span>
    <span>Работа</span>
  </button>

  <!-- Mobile/APK Sticky Bottom Summary Dock -->
  <button type="button" class="editor-summary-dock" @click="summarySheetOpen = true">
    <span class="editor-dock-info">
      <small>Итого · {{ count }} поз.</small>
      <strong :class="{ 'is-total-pulsing': totalPulse }">{{ grand }}</strong>
    </span>
    <span class="editor-dock-cta">Сводка и PDF ↑</span>
  </button>

  <!-- MD3 Object Details Bottom Sheet -->
  <Teleport to="body">
    <Transition name="md3-sheet">
      <div v-if="detailsOpen" class="md3-sheet-backdrop" @click.self="onToggleDetails">
        <div class="md3-sheet md3-details-sheet" role="dialog" aria-modal="true" aria-label="Реквизиты объекта">
          <div class="md3-sheet-handle"></div>
          <div class="md3-sheet-head">
            <h3>Реквизиты объекта</h3>
            <button type="button" class="round" aria-label="Закрыть" @click="onToggleDetails">✕</button>
          </div>
          <div class="md3-details-scroll" v-html="detailsHtml"></div>
        </div>
      </div>
    </Transition>
  </Teleport>

  <!-- MD3 Quick-Edit Work Bottom Sheet -->
  <Teleport to="body">
    <Transition name="md3-sheet">
      <div v-if="editingLine" class="md3-sheet-backdrop" @click.self="closeQuickEdit">
      <div class="md3-sheet" role="dialog" aria-modal="true" aria-labelledby="quick-edit-title">
        <div class="md3-sheet-handle"></div>
        <div class="md3-sheet-head">
          <h3 id="quick-edit-title">{{ editingLine.name }}</h3>
          <button type="button" class="round" aria-label="Закрыть" @click="closeQuickEdit">✕</button>
        </div>

        <div class="md3-sheet-fields">
          <div class="md3-stepper-group">
            <span class="detail-label">Количество</span>
            <div class="md3-stepper">
              <button type="button" aria-label="Уменьшить" @click="stepQty(-1)">−</button>
              <input v-model.number="draftQty" type="number" min="0" max="10000000" step="any" inputmode="decimal" aria-label="Количество">
              <button type="button" aria-label="Увеличить" @click="stepQty(1)">+</button>
            </div>
          </div>

          <label>
            Ед. изм.
            <select v-model="draftUnit" aria-label="Единица измерения">
              <option v-for="u in editingLine.units" :key="u" :value="u">{{ u }}</option>
            </select>
          </label>

          <label class="full">
            Цена за {{ draftUnit || editingLine.unit }}, ₽
            <input v-model.number="draftPrice" type="number" min="0" max="1000000000" step="0.01" inputmode="decimal" aria-label="Цена">
          </label>

          <div class="md3-volume-group full">
            <span class="detail-label">Объём работ</span>
            <div class="md3-volume-toggle" role="radiogroup" aria-label="Объём работ">
              <button
                type="button"
                class="md3-volume-btn"
                :class="{ 'is-selected': !draftApproximate }"
                role="radio"
                :aria-checked="!draftApproximate"
                @click="draftApproximate = false"
              >
                <span v-if="!draftApproximate" v-html="icons.check"></span>
                <span>Точный</span>
              </button>
              <button
                type="button"
                class="md3-volume-btn"
                :class="{ 'is-selected': draftApproximate }"
                role="radio"
                :aria-checked="draftApproximate"
                @click="draftApproximate = true"
              >
                <span>≈ Ориентировочный</span>
              </button>
            </div>
            <p v-if="draftApproximate" class="md3-volume-hint">В PDF появятся ** и пояснение о расчёте по факту выполненных работ.</p>
          </div>

          <label class="full">
            Комментарий к работе
            <textarea v-model="draftComment" maxlength="2000" rows="2" placeholder="Например, высота монтажа более 3 метров"></textarea>
          </label>
        </div>

        <div class="section-total md3-sheet-total">
          <span>Сумма позиции</span>
          <strong>{{ draftTotal }}</strong>
        </div>

        <div class="md3-sheet-actions">
          <button type="button" class="button primary" :disabled="saving" @click="saveQuickEdit">Готово</button>
        </div>
      </div>
    </div>
    </Transition>
  </Teleport>

  <!-- MD3 Summary & PDF Bottom Sheet -->
  <Teleport to="body">
    <Transition name="md3-sheet">
      <div v-if="summarySheetOpen" class="md3-sheet-backdrop" @click.self="summarySheetOpen = false">
      <div class="md3-sheet md3-summary-sheet" role="dialog" aria-modal="true" aria-label="Стоимость работ">
        <div class="md3-sheet-handle"></div>
        <div class="md3-sheet-head">
          <h3>Стоимость работ</h3>
          <button type="button" class="round" aria-label="Закрыть" @click="summarySheetOpen = false">✕</button>
        </div>

        <div class="md3-summary-scroll">
          <div class="summary-lines">
            <button
              v-for="sec in sections"
              :key="sec.name"
              type="button"
              class="summary-line summary-category"
              :class="{ 'is-current': currentSection?.name === sec.name }"
              @click="jumpToSectionFromSummary(sec.name)"
            >
              <span>{{ sec.name }} ({{ sec.lines.length }})</span>
              <span>{{ sec.sum }}</span>
            </button>
          </div>
        </div>

        <div class="md3-summary-footer">
          <div class="md3-summary-grand">
            <span>Итого по смете</span>
            <strong>{{ grand }}</strong>
          </div>
          <div class="md3-summary-buttons">
            <button type="button" class="button primary" @click="summarySheetOpen = false; onAction('print')"><span v-html="icons.download"></span>Сохранить PDF</button>
            <button v-if="native" type="button" class="button outline" @click="summarySheetOpen = false; onAction('share-pdf')"><span v-html="icons.share"></span>Отправить PDF</button>
          </div>
          <button v-if="!extra" type="button" class="button danger md3-summary-delete" @click="summarySheetOpen = false; onAction('delete-estimate')">Удалить смету</button>
        </div>
      </div>
    </div>
    </Transition>
  </Teleport>
</template>
