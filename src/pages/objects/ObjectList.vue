<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import MdBottomSheet from '../../components/ui/MdBottomSheet.vue'

interface ObjectCard {
  id: string
  title: string
  address?: string
  customer?: string
  customerPhone?: string
  foremanPhone?: string
  contacts?: { id: string; name: string; role: string; phone: string }[]
  dueDate?: string
  paidAmount?: number | null
  status: string
  createdAt: string
  updatedAt: string
  estimateIds: string[]
}

interface ObjectSummary {
  estimatesTotal: number
  estimatesCount: number
  paidAmount: number
  photoCount: number
}

const STATUS_FILTERS = ['Все', 'В работе', 'Замер', 'Пауза', 'Завершён'] as const
const CREATE_STATUSES = ['Замер', 'В работе'] as const

const props = defineProps<{
  objects: ObjectCard[]
  summaries?: Record<string, ObjectSummary>
  icons: Record<string, string>
  initialQuery: string
  matches: (text: string, query: string) => boolean
  cover: (id: string) => Promise<string>
  cachedCover: (id: string) => string
  change: (query: string) => void
  open: (id: string) => void
  remove: (id: string) => Promise<void>
  confirmRemove: (action: () => Promise<void>) => void
  editIcon: string
  trashIcon: string
  create: (data: Record<string, string>) => Promise<void>
  notify?: (message: string) => void
}>()

const query = ref(props.initialQuery)
const searchOpen = ref(Boolean(props.initialQuery))
const searchInput = ref<HTMLInputElement>()
const statusFilter = ref<string>('Все')
const sortMode = ref<'updated' | 'debt' | 'due'>('updated')
const covers = ref<Record<string, string>>({})
const activeSheet = ref<'create' | 'sort' | null>(null)
const deleteModeId = ref<string | null>(null)
const busy = ref(false)
const error = ref('')
const chipsStrip = ref<HTMLElement>()

// Create draft
const createDraft = ref({
  title: '',
  status: 'Замер',
  address: '',
  customer: '',
  customerPhone: '',
  area: '',
  description: '',
})

function summaryOf(o: ObjectCard): ObjectSummary {
  const s = props.summaries?.[o.id]
  if (s) return s
  return {
    estimatesTotal: 0,
    estimatesCount: o.estimateIds?.length || 0,
    paidAmount: o.paidAmount ?? 0,
    photoCount: 0,
  }
}

function debtOf(o: ObjectCard): number {
  const s = summaryOf(o)
  return Math.max(0, Math.round((s.estimatesTotal - s.paidAmount) * 100) / 100)
}

function dueDaysOf(o: ObjectCard): number | null {
  if (!o.dueDate || o.status === 'Завершён') return null
  const ts = Date.parse(o.dueDate)
  if (!Number.isFinite(ts)) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.ceil((ts - today) / 86400000)
}

function dueBadgeOf(o: ObjectCard): { text: string; warn: boolean } | null {
  const days = dueDaysOf(o)
  if (days === null) return null
  if (days < 0) return { text: `Просрочено ${Math.abs(days)} дн.`, warn: true }
  if (days === 0) return { text: 'Сдача сегодня', warn: true }
  if (days <= 7) return { text: `Сдача через ${days} дн.`, warn: false }
  return null
}

function formatMoney(n: number): string {
  return Math.round(n).toLocaleString('ru-RU') + ' ₽'
}

function initialsOf(title: string): string {
  const words = (title || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 'ОБ'
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
}

function gradientOf(id: string): string {
  const palettes = [
    'linear-gradient(135deg, #435733 0%, #758F5C 100%)',
    'linear-gradient(135deg, #395568 0%, #6A8DA3 100%)',
    'linear-gradient(135deg, #6E5D4B 0%, #9E8B76 100%)',
    'linear-gradient(135deg, #4B5446 0%, #7B8674 100%)',
  ]
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0
  return palettes[Math.abs(hash) % palettes.length]
}

const activeWorkCount = computed(() => props.objects.filter((o) => o.status === 'В работе').length)
const totalDebt = computed(() => props.objects.reduce((sum, o) => sum + debtOf(o), 0))

const statusCounts = computed(() => {
  const map: Record<string, number> = { Все: props.objects.length }
  for (const o of props.objects) {
    map[o.status] = (map[o.status] || 0) + 1
  }
  return map
})

const shown = computed(() => {
  let list = props.objects.filter((o) => {
    if (statusFilter.value !== 'Все' && o.status !== statusFilter.value) return false
    if (!query.value.trim()) return true
    return props.matches([o.title, o.address, o.customer, o.customerPhone].join(' '), query.value)
  })

  if (sortMode.value === 'debt') {
    list = [...list].sort((a, b) => debtOf(b) - debtOf(a) || (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt))
  } else if (sortMode.value === 'due') {
    list = [...list].sort((a, b) => (dueDaysOf(a) ?? 99999) - (dueDaysOf(b) ?? 99999))
  } else {
    list = [...list].sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt))
  }
  return list
})

watch(query, (value) => props.change(value), { flush: 'sync' })

watch(
  shown,
  async (items, _, invalidate) => {
    let active = true
    invalidate(() => {
      active = false
    })
    await Promise.all(
      items.map(async (object) => {
        const url = await props.cover(object.id)
        if (active) covers.value[object.id] = url
      }),
    )
  },
  { immediate: true },
)

const cover = (id: string) => covers.value[id] ?? props.cachedCover(id)

// Smooth chip scroll matching Catalog & Gallery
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

watch(statusFilter, async () => {
  await nextTick()
  const strip = chipsStrip.value
  if (!strip) return
  const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth)
  const activeChip = strip.querySelector('.chip.selected') as HTMLElement | null
  if (!activeChip || maxScroll <= 0) return
  const stripRect = strip.getBoundingClientRect()
  const chipRect = activeChip.getBoundingClientRect()
  const chipLeft = chipRect.left - stripRect.left + strip.scrollLeft
  const hasNext = Boolean(activeChip.nextElementSibling)
  const rightSpace = hasNext
    ? Math.max((strip.clientWidth - chipRect.width) / 2, Math.min(88, Math.max(0, strip.clientWidth - chipRect.width - 16)))
    : (strip.clientWidth - chipRect.width) / 2
  const target = Math.max(0, Math.min(maxScroll, chipLeft + chipRect.width + rightSpace - strip.clientWidth))
  requestAnimationFrame(() => {
    if (strip.isConnected) animateChipsTo(strip, target, 320)
  })
})

// Long press on card reveals .section-delete-cross; tap outside dismisses without deleting
let holdTimer: ReturnType<typeof setTimeout> | null = null
let holdStart: { x: number; y: number } | null = null
let holdUntil = 0

function stopHold() {
  if (holdTimer) {
    clearTimeout(holdTimer)
    holdTimer = null
  }
  holdStart = null
}

function onCardPointerDown(id: string, event: PointerEvent) {
  if ((event.target as HTMLElement)?.closest('button.obj-quick-act, .section-delete-cross')) return
  holdStart = { x: event.clientX, y: event.clientY }
  holdTimer = setTimeout(() => {
    holdTimer = null
    holdUntil = Date.now() + 400
    deleteModeId.value = id
    if (navigator.vibrate) {
      try {
        navigator.vibrate(15)
      } catch {}
    }
  }, 460)
}

function onCardPointerMove(event: PointerEvent) {
  if (!holdTimer || !holdStart) return
  if (Math.hypot(event.clientX - holdStart.x, event.clientY - holdStart.y) > 8) stopHold()
}

function onCardClick(id: string) {
  if (Date.now() < holdUntil) return
  if (deleteModeId.value) {
    deleteModeId.value = null
    return
  }
  props.open(id)
}

function onDocPointerDown(event: PointerEvent) {
  if (!deleteModeId.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('.obj-v2-card .section-delete-cross, .obj-v2-card')) return
  deleteModeId.value = null
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown, true)
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  stopHold()
  if (chipsAnimFrame) cancelAnimationFrame(chipsAnimFrame)
})

function primaryPhoneOf(o: ObjectCard): string {
  return o.customerPhone?.trim() || o.contacts?.find((c) => c.phone?.trim())?.phone?.trim() || o.foremanPhone?.trim() || ''
}

function callCustomer(o: ObjectCard) {
  const phone = primaryPhoneOf(o)
  if (!phone) {
    props.notify?.('Телефон не указан — добавьте в паспорте объекта')
    return
  }
  window.location.href = `tel:${phone.replace(/[^\d+]/g, '')}`
}

function openMap(address?: string) {
  if (!address?.trim()) {
    props.notify?.('Адрес не указан — добавьте в паспорте объекта')
    return
  }
  window.open(`https://yandex.ru/maps/?text=${encodeURIComponent(address)}`, '_blank', 'noopener')
}

function removeObject(id: string) {
  deleteModeId.value = null
  props.confirmRemove(async () => {
    try {
      await props.remove(id)
    } catch {
      throw new Error('Не удалось удалить объект')
    }
  })
}

function openCreate() {
  error.value = ''
  createDraft.value = {
    title: '',
    status: 'Замер',
    address: '',
    customer: '',
    customerPhone: '',
    area: '',
    description: '',
  }
  activeSheet.value = 'create'
}

async function submitCreate() {
  if (busy.value) return
  if (!createDraft.value.title.trim()) {
    error.value = 'Введите название объекта'
    return
  }
  busy.value = true
  error.value = ''
  try {
    await props.create({ ...createDraft.value })
    activeSheet.value = null
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не удалось сохранить объект'
  } finally {
    busy.value = false
  }
}

async function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (searchOpen.value) {
    await nextTick()
    searchInput.value?.focus()
  } else {
    query.value = ''
  }
}

function back(): boolean {
  if (activeSheet.value) {
    if (!busy.value) activeSheet.value = null
    return true
  }
  if (deleteModeId.value) {
    deleteModeId.value = null
    return true
  }
  if (searchOpen.value) {
    searchOpen.value = false
    query.value = ''
    return true
  }
  return false
}
defineExpose({ back })
</script>

<template>
  <section class="obj-list-v2">
    <!-- Compact Header matching Variant A Concept -->
    <header class="obj-list-head">
      <h1>Объекты</h1>
      <div v-if="objects.length" class="obj-head-actions">
        <button
          type="button"
          class="obj-icon-btn"
          :class="{ 'is-active': searchOpen }"
          aria-label="Поиск объектов"
          @click="toggleSearch"
          v-html="icons.search"
        ></button>
        <button
          type="button"
          class="obj-icon-btn"
          aria-label="Сортировка объектов"
          @click="activeSheet = 'sort'"
          v-html="icons.sort || editIcon"
        ></button>
      </div>
    </header>

    <!-- Collapsible Search Bar -->
    <div v-if="objects.length && searchOpen" class="obj-search-box">
      <span class="obj-search-ico" v-html="icons.search"></span>
      <input
        ref="searchInput"
        v-model="query"
        type="search"
        aria-label="Поиск объектов"
        placeholder="Название, адрес или заказчик"
      />
      <button v-if="query" type="button" class="obj-search-clear" aria-label="Очистить" @click="query = ''">×</button>
    </div>

    <!-- Unified Status Filter Chips -->
    <div v-if="objects.length" ref="chipsStrip" class="filters obj-status-strip" role="group" aria-label="Статусы объектов">
      <button
        v-for="st in STATUS_FILTERS"
        :key="st"
        type="button"
        class="chip"
        :class="{ selected: statusFilter === st }"
        @click="statusFilter = st"
      >
        {{ st }}{{ statusCounts[st] ? ' · ' + statusCounts[st] : '' }}
      </button>
    </div>

    <!-- Showcase Cards (Variant A) -->
    <div v-if="shown.length" class="obj-v2-cards">
      <article
        v-for="object in shown"
        :key="object.id"
        class="obj-v2-card"
        :class="{ 'is-deleting': deleteModeId === object.id }"
        @pointerdown="onCardPointerDown(object.id, $event)"
        @pointermove="onCardPointerMove"
        @pointerup="stopHold"
        @pointercancel="stopHold"
        @contextmenu.prevent="deleteModeId = object.id"
        @click="onCardClick(object.id)"
      >
        <!-- Top Clean Cover Banner -->
        <div
          class="obj-v2-cover"
          :style="!cover(object.id) ? { background: gradientOf(object.id) } : undefined"
        >
          <img v-if="cover(object.id)" :src="cover(object.id)" alt="" loading="lazy" decoding="async" />
          <span v-else class="obj-v2-initials">{{ initialsOf(object.title) }}</span>

          <div class="obj-v2-cover-top">
            <span class="obj-v2-status">{{ object.status }}</span>
            <span
              v-if="dueBadgeOf(object)"
              class="obj-v2-due"
              :class="{ 'is-warn': dueBadgeOf(object)?.warn }"
            >
              {{ dueBadgeOf(object)?.text }}
            </span>
          </div>
        </div>

        <!-- Bottom Clean White Info & Finance Body -->
        <div class="obj-v2-body">
          <div class="obj-v2-main-row">
            <div class="obj-v2-info">
              <strong class="obj-v2-title">{{ object.title }}</strong>
              <span v-if="object.address || object.customer" class="obj-v2-sub">
                {{ [object.address, object.customer].filter(Boolean).join(' · ') }}
              </span>
            </div>

            <div class="obj-v2-quick" @click.stop>
              <button
                type="button"
                class="obj-quick-act"
                :class="primaryPhoneOf(object) ? 'is-tonal' : 'is-muted'"
                aria-label="Позвонить"
                @click="callCustomer(object)"
                v-html="icons.phone"
              ></button>
              <button
                type="button"
                class="obj-quick-act"
                :class="{ 'is-muted': !object.address?.trim() }"
                aria-label="Открыть на карте"
                @click="openMap(object.address)"
                v-html="icons.location"
              ></button>
            </div>
          </div>

          <!-- Finance / Progress Footer -->
          <div v-if="summaryOf(object).estimatesTotal > 0" class="obj-v2-finance">
            <div class="obj-v2-fin-row">
              <strong>{{ formatMoney(summaryOf(object).estimatesTotal) }}</strong>
              <span class="obj-v2-debt">
                {{ debtOf(object) > 0 ? `Остаток ${formatMoney(debtOf(object))}` : 'Оплачено полностью' }}
              </span>
            </div>
            <div class="obj-v2-progress">
              <div
                class="obj-v2-progress-fill"
                :style="{
                  width: `${Math.min(100, Math.round((summaryOf(object).paidAmount / summaryOf(object).estimatesTotal) * 100))}%`,
                }"
              />
            </div>
          </div>
          <div v-else class="obj-v2-meta-foot">
            <span>{{ summaryOf(object).estimatesCount ? `${summaryOf(object).estimatesCount} смет` : 'Смета ещё не прикреплена' }}<template v-if="summaryOf(object).photoCount"> · {{ summaryOf(object).photoCount }} фото</template></span>
          </div>
        </div>

        <Transition name="delete-cross">
          <button
            v-if="deleteModeId === object.id"
            type="button"
            class="section-delete-cross"
            :aria-label="`Удалить объект ${object.title}`"
            @click.stop="removeObject(object.id)"
            v-html="trashIcon"
          ></button>
        </Transition>
      </article>
    </div>

    <!-- Empty State -->
    <section v-else class="obj-v2-empty">
      <strong>{{ objects.length ? 'Ничего не найдено' : 'Пока нет объектов' }}</strong>
      <span>{{ objects.length ? 'Попробуйте изменить фильтр или поисковый запрос.' : 'Создайте первый объект — сметы, фото и паспорт будут в одном месте.' }}</span>
      <button v-if="!objects.length" type="button" class="obj-empty-cta" @click="openCreate">
        + Новый объект
      </button>
    </section>

    <!-- Floating Action Button (+ Объект) -->
    <Teleport to="body">
      <button type="button" class="obj-list-fab" aria-label="Новый объект" @click="openCreate">
        <span v-html="icons.plus"></span>
        <span>Объект</span>
      </button>
    </Teleport>

    <!-- MD3 Bottom Sheet: Create Object -->
    <MdBottomSheet
      :open="activeSheet === 'create'"
      title="Новый объект"
      subtitle="Быстрый старт — остальные детали можно заполнить в паспорте"
      @close="!busy && (activeSheet = null)"
    >
      <form class="obj-sheet-form" @submit.prevent="submitCreate">
        <p v-if="error" class="obj-sheet-err" role="alert">{{ error }}</p>

        <label class="obj-sheet-field">
          <span>Название объекта *</span>
          <input v-model="createDraft.title" class="obj-sheet-input" maxlength="200" required placeholder="Например, Коттедж КП Берёзки" />
        </label>

        <div class="obj-sheet-field">
          <span>Стартовый статус</span>
          <div class="obj-sheet-chips">
            <button
              v-for="st in CREATE_STATUSES"
              :key="st"
              type="button"
              class="chip"
              :class="{ selected: createDraft.status === st }"
              @click="createDraft.status = st"
            >
              {{ st }}
            </button>
          </div>
        </div>

        <label class="obj-sheet-field">
          <span>Адрес</span>
          <input v-model="createDraft.address" class="obj-sheet-input" maxlength="500" placeholder="Город, улица, дом или КП" />
        </label>

        <div class="obj-sheet-grid-2">
          <label class="obj-sheet-field">
            <span>Заказчик</span>
            <input v-model="createDraft.customer" class="obj-sheet-input" maxlength="200" placeholder="Имя" />
          </label>
          <label class="obj-sheet-field">
            <span>Телефон</span>
            <input v-model="createDraft.customerPhone" type="tel" autocomplete="tel" class="obj-sheet-input" maxlength="50" placeholder="+7" />
          </label>
        </div>

        <label class="obj-sheet-field">
          <span>Площадь, м²</span>
          <input v-model="createDraft.area" type="number" min="0" max="100000000" step="any" class="obj-sheet-input" placeholder="120" />
        </label>

        <div class="obj-sheet-actions">
          <button type="button" class="obj-sheet-btn-sec" :disabled="busy" @click="activeSheet = null">Отмена</button>
          <button type="submit" class="obj-sheet-btn-pri" :disabled="busy">Создать</button>
        </div>
      </form>
    </MdBottomSheet>

    <!-- MD3 Bottom Sheet: Sort -->
    <MdBottomSheet
      :open="activeSheet === 'sort'"
      title="Сортировка объектов"
      @close="activeSheet = null"
    >
      <div class="obj-sort-list">
        <button
          type="button"
          class="obj-sort-opt"
          :class="{ 'is-active': sortMode === 'updated' }"
          @click="sortMode = 'updated'; activeSheet = null"
        >
          <span>По дате обновления</span>
          <span v-if="sortMode === 'updated'">✓</span>
        </button>
        <button
          type="button"
          class="obj-sort-opt"
          :class="{ 'is-active': sortMode === 'debt' }"
          @click="sortMode = 'debt'; activeSheet = null"
        >
          <span>По остатку оплаты (сначала больше)</span>
          <span v-if="sortMode === 'debt'">✓</span>
        </button>
        <button
          type="button"
          class="obj-sort-opt"
          :class="{ 'is-active': sortMode === 'due' }"
          @click="sortMode = 'due'; activeSheet = null"
        >
          <span>По сроку сдачи (сначала срочные)</span>
          <span v-if="sortMode === 'due'">✓</span>
        </button>
      </div>
    </MdBottomSheet>
  </section>
</template>

<style scoped>
.obj-list-v2 {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 92px;
}

.obj-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 2px;
}
.obj-list-head h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.025em;
  line-height: 1.15;
  color: var(--md-sys-color-on-surface);
}
.obj-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.obj-icon-btn {
  width: 38px;
  height: 38px;
  min-height: 38px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
}
.obj-icon-btn.is-active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.obj-icon-btn :deep(.icon) {
  width: 18px;
  height: 18px;
}

.obj-search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
}
.obj-search-ico {
  display: grid;
  place-items: center;
  color: var(--md-sys-color-on-surface-variant);
  flex: none;
}
.obj-search-ico :deep(.icon) {
  width: 18px;
  height: 18px;
}
.obj-search-box input {
  width: 100%;
  min-height: 42px;
  border: 0;
  background: transparent;
  color: var(--md-sys-color-on-surface);
  font-size: 14px;
  outline: none;
}
.obj-search-clear {
  width: 24px;
  height: 24px;
  min-height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--md-sys-color-surface-container-highest, rgba(0, 0, 0, 0.08));
  color: var(--md-sys-color-on-surface-variant);
  font-size: 16px;
}

.obj-status-strip {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 4px;
  scrollbar-width: none;
}
.obj-status-strip::-webkit-scrollbar {
  display: none;
}
.obj-status-strip .chip {
  flex: none;
  white-space: nowrap;
}

/* Variant A Showcase Cards */
.obj-v2-cards {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}
@media (min-width: 720px) {
  .obj-v2-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.obj-v2-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: 22px;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  box-shadow: var(--shadow, 0 2px 12px rgba(27, 29, 24, 0.06));
  cursor: pointer;
  user-select: none;
  -webkit-touch-callout: none;
  transition: transform 0.14s ease;
}
.obj-v2-card:active {
  transform: scale(0.988);
}
.obj-v2-card .section-delete-cross {
  top: -8px;
  right: -6px;
}

.obj-v2-cover {
  position: relative;
  height: 108px;
  width: 100%;
  border-radius: 22px 22px 0 0;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-low);
  border-bottom: 1px solid var(--md-sys-color-outline-variant, rgba(27, 29, 24, 0.06));
}
.obj-v2-cover img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.obj-v2-initials {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.28);
}
.obj-v2-cover-top {
  position: absolute;
  inset: 10px 12px auto 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.obj-v2-status {
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(18, 20, 16, 0.56);
  backdrop-filter: blur(6px);
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
}
.obj-v2-due {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: #1b1d18;
  font-size: 11px;
  font-weight: 700;
}
.obj-v2-due.is-warn {
  background: #dc2626;
  color: #ffffff;
}

.obj-v2-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 15px 14px;
}
.obj-v2-main-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.obj-v2-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}
.obj-v2-title {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.25;
  color: var(--md-sys-color-on-surface);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.obj-v2-sub {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.obj-v2-quick {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.obj-quick-act {
  width: 36px;
  height: 36px;
  min-height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface-variant);
}
.obj-quick-act.is-tonal {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.obj-quick-act.is-muted {
  opacity: 0.55;
}
.obj-quick-act :deep(.icon) {
  width: 16px;
  height: 16px;
}

.obj-v2-finance {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.obj-v2-fin-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
}
.obj-v2-fin-row strong {
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--md-sys-color-on-surface);
}
.obj-v2-debt {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
}
.obj-v2-progress {
  height: 6px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
  overflow: hidden;
}
.obj-v2-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  transition: width 0.25s ease;
}

.obj-v2-meta-foot {
  font-size: 12.5px;
  color: var(--md-sys-color-on-surface-variant);
}

/* Empty state */
.obj-v2-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 20px;
  border-radius: 22px;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  box-shadow: var(--shadow, 0 2px 10px rgba(0, 0, 0, 0.05));
  text-align: center;
}
.obj-v2-empty strong {
  font-size: 16px;
  color: var(--md-sys-color-on-surface);
}
.obj-v2-empty span {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
  max-width: 280px;
  line-height: 1.4;
}
.obj-empty-cta {
  margin-top: 6px;
  min-height: 42px;
  padding: 8px 18px;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-size: 14px;
  font-weight: 600;
}

/* FAB */
.obj-list-fab {
  position: fixed;
  right: 16px;
  bottom: calc(84px + env(safe-area-inset-bottom));
  z-index: 80;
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
.obj-list-fab :deep(.icon) {
  width: 18px;
  height: 18px;
}

/* Sheets */
.obj-sheet-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.obj-sheet-err {
  margin: 0;
  padding: 8px 12px;
  border-radius: 12px;
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font-size: 13px;
}
.obj-sheet-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
}
.obj-sheet-input {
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
.obj-sheet-chips {
  display: flex;
  gap: 8px;
}
.obj-sheet-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.obj-sheet-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 4px;
}
.obj-sheet-btn-pri,
.obj-sheet-btn-sec {
  min-height: 46px;
  border: 0;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
}
.obj-sheet-btn-pri {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}
.obj-sheet-btn-sec {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}

.obj-sort-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.obj-sort-opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 46px;
  padding: 10px 14px;
  border: 0;
  border-radius: 14px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 14px;
  font-weight: 500;
  text-align: left;
}
.obj-sort-opt.is-active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}
</style>
