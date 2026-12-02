<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, toRaw, watch } from 'vue'
import type { ObjectNote, ObjectNoteTask } from '../../types/domain'
import MdTopBar from '../../components/ui/MdTopBar.vue'
import MdBottomSheet from '../../components/ui/MdBottomSheet.vue'
import MdCheckbox from '../../components/ui/MdCheckbox.vue'

interface FlatBuyItem {
  key: string
  noteId: string
  taskIndex: number
  text: string
  done: boolean
  qty: number
  unit: string
  urgent: boolean
}

const NOTE_TAGS = ['Замеры', 'Котельная', 'Доступ', 'Согласование', 'Прочее'] as const
const BUY_UNITS = ['шт', 'м', 'м.п.', 'уп', 'компл', 'л', 'кг'] as const

const props = defineProps<{
  notes: ObjectNote[]
  title: string
  icons: Record<string, string>
  leave: () => void
  save: (note: ObjectNote) => Promise<void>
  remove: (id: string) => Promise<void>
  confirm: (action: () => Promise<void>) => void
  undoToast: (message: string, undo: () => Promise<void>) => void
  onCopy?: (text: string, message?: string) => void
}>()

const notes = ref<ObjectNote[]>(props.notes)
watch(
  () => props.notes,
  (next) => {
    notes.value = next
  },
)

const activeTab = ref<'buy' | 'notes'>('buy')
const busy = ref(false)
const error = ref('')

// Purchases state
const buyText = ref('')
const buyQty = ref<number | string>(1)
const buyUnit = ref<string>('шт')
const unitPickerOpen = ref(false)
const buyUrgent = ref(false)
const boughtOpen = ref(false)
const deleteBuyKey = ref<string | null>(null)

// Notes state
const searchOpen = ref(false)
const searchInput = ref<HTMLInputElement>()
const query = ref('')
const activeTag = ref('')
const deleteNoteId = ref<string | null>(null)
const chipsStrip = ref<HTMLElement>()

// Bottom sheets
const activeSheet = ref<'share' | 'editor' | null>(null)
const draft = ref<ObjectNote | null>(null)
const draftNewTask = ref('')

const normalize = (s: string) => s.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim()

function isBuyNote(n: ObjectNote): boolean {
  return n.tag === 'Закупка' || (!n.body.trim() && Boolean(n.tasks?.length) && (!n.tag || n.tag === 'Закупка'))
}

// Flatten all purchase tasks across purchase notes
const allBuyItems = computed<FlatBuyItem[]>(() => {
  const list: FlatBuyItem[] = []
  for (const n of notes.value) {
    if (!isBuyNote(n) || !n.tasks?.length) continue
    n.tasks.forEach((t, idx) => {
      list.push({
        key: `${n.id}:${idx}`,
        noteId: n.id,
        taskIndex: idx,
        text: t.text,
        done: Boolean(t.done),
        qty: typeof t.qty === 'number' && t.qty > 0 ? t.qty : 1,
        unit: t.unit?.trim() || 'шт',
        urgent: Boolean(t.urgent),
      })
    })
  }
  return list
})

const todoBuyItems = computed(() =>
  allBuyItems.value.filter((i) => !i.done).sort((a, b) => Number(b.urgent) - Number(a.urgent)),
)
const doneBuyItems = computed(() => allBuyItems.value.filter((i) => i.done))
const buyPercent = computed(() =>
  allBuyItems.value.length ? Math.round((doneBuyItems.value.length / allBuyItems.value.length) * 100) : 0,
)

// Text notes (everything not purely a shopping list)
const textNotes = computed(() => notes.value.filter((n) => !isBuyNote(n)))

const allNoteTags = computed(() => [
  ...new Set([
    ...NOTE_TAGS,
    ...textNotes.value.flatMap((n) => [n.tag, n.room]).filter((v): v is string => Boolean(v && v !== 'Закупка')),
  ]),
])

const shownNotes = computed(() => {
  const q = normalize(query.value)
  return textNotes.value
    .filter(
      (n) =>
        (!activeTag.value || [n.tag, n.room].includes(activeTag.value)) &&
        (!q ||
          normalize([n.title, n.body, n.tag, n.room, ...(n.tasks || []).map((t) => t.text)].join(' ')).includes(q)),
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        String(b.updated || b.created).localeCompare(String(a.updated || a.created)),
    )
})

const shareBuyText = computed(() => {
  if (!todoBuyItems.value.length) return `Все позиции по объекту «${props.title}» уже куплены.`
  const lines = todoBuyItems.value.map(
    (item, idx) => `${idx + 1}. ${item.text} — ${item.qty} ${item.unit}${item.urgent ? ' (срочно)' : ''}`,
  )
  return `Закупка по объекту «${props.title}»:\n${lines.join('\n')}`
})

function noteTitle(note: ObjectNote) {
  return (
    note.title.trim() ||
    note.body.trim().split(/\s+/).slice(0, 4).join(' ') ||
    (note.tasks?.length ? 'Список задач' : 'Без названия')
  )
}

function formatDate(value: string) {
  const ts = Date.parse(value)
  if (!Number.isFinite(ts)) return ''
  return new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

async function saveNoteDirect(note: ObjectNote) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const next: ObjectNote = {
      ...note,
      title: note.title.trim(),
      tasks: note.tasks?.filter((t) => t.text.trim()).map((t) => ({ ...t, text: t.text.trim() })),
      updated: new Date().toISOString(),
    }
    await props.save(next)
    notes.value = [next, ...notes.value.filter((n) => n.id !== next.id)]
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не удалось сохранить изменения'
  } finally {
    busy.value = false
  }
}

async function addBuyItem() {
  const text = buyText.value.trim()
  if (!text || busy.value) return
  const qty = Math.max(0.1, Number(String(buyQty.value).replace(',', '.')) || 1)
  const unit = buyUnit.value || 'шт'
  const newTask: ObjectNoteTask = { text, done: false, qty, unit, urgent: buyUrgent.value }
  buyText.value = ''
  buyQty.value = 1
  buyUrgent.value = false
  unitPickerOpen.value = false

  const existing = notes.value.find((n) => isBuyNote(n))
  if (existing) {
    await saveNoteDirect({
      ...existing,
      tag: 'Закупка',
      tasks: [newTask, ...(existing.tasks || [])],
    })
  } else {
    const now = new Date().toISOString()
    await saveNoteDirect({
      id: crypto.randomUUID(),
      title: 'Список закупок',
      body: '',
      tag: 'Закупка',
      created: now,
      updated: now,
      tasks: [newTask],
    })
  }
}

async function mutateBuyItem(item: FlatBuyItem, updater: (task: ObjectNoteTask) => ObjectNoteTask | null) {
  const target = notes.value.find((n) => n.id === item.noteId)
  if (!target?.tasks) return
  const nextTasks: ObjectNoteTask[] = []
  target.tasks.forEach((t, idx) => {
    if (idx !== item.taskIndex) {
      nextTasks.push(t)
    } else {
      const updated = updater({ ...t })
      if (updated) nextTasks.push(updated)
    }
  })
  await saveNoteDirect({ ...target, tasks: nextTasks })
}

async function toggleBuyItem(item: FlatBuyItem) {
  deleteBuyKey.value = null
  await mutateBuyItem(item, (t) => ({ ...t, done: !t.done }))
}

async function stepBuyQty(item: FlatBuyItem, delta: number) {
  await mutateBuyItem(item, (t) => ({
    ...t,
    qty: Math.max(1, (typeof t.qty === 'number' && t.qty > 0 ? t.qty : 1) + delta),
    unit: t.unit || 'шт',
  }))
}

async function removeBuyItem(item: FlatBuyItem) {
  deleteBuyKey.value = null
  await mutateBuyItem(item, () => null)
}

async function clearBought() {
  if (!doneBuyItems.value.length || busy.value) return
  const affected = notes.value.filter((n) => isBuyNote(n) && n.tasks?.some((t) => t.done))
  const snapshots = affected.map((n) => structuredClone(toRaw(n)))
  busy.value = true
  try {
    for (const n of affected) {
      const next: ObjectNote = {
        ...n,
        tasks: (n.tasks || []).filter((t) => !t.done),
        updated: new Date().toISOString(),
      }
      await props.save(next)
      notes.value = [next, ...notes.value.filter((x) => x.id !== next.id)]
    }
    boughtOpen.value = false
    props.undoToast('Купленные позиции очищены', async () => {
      for (const snap of snapshots) {
        await props.save(snap)
        notes.value = [snap, ...notes.value.filter((x) => x.id !== snap.id)]
      }
    })
  } catch {
    error.value = 'Не удалось очистить список'
  } finally {
    busy.value = false
  }
}

async function sharePurchases() {
  const text = shareBuyText.value
  if (navigator.share) {
    try {
      await navigator.share({ title: `Закупка: ${props.title}`, text })
      activeSheet.value = null
      return
    } catch {}
  }
  props.onCopy?.(text, 'Список закупок скопирован')
  activeSheet.value = null
}

// Note editor bottom sheet
function openNoteEditor(note?: ObjectNote) {
  deleteNoteId.value = null
  draftNewTask.value = ''
  const now = new Date().toISOString()
  draft.value = note
    ? { ...structuredClone(toRaw(note)), tasks: note.tasks?.map((t) => ({ ...t })) || [] }
    : {
        id: crypto.randomUUID(),
        title: '',
        body: '',
        tag: activeTag.value || 'Замеры',
        created: now,
        updated: now,
        pinned: false,
        tasks: [],
      }
  activeSheet.value = 'editor'
}

function addDraftTask() {
  const text = draftNewTask.value.trim()
  if (!text || !draft.value) return
  draft.value.tasks = [...(draft.value.tasks || []), { text, done: false }]
  draftNewTask.value = ''
}

function removeDraftTask(index: number) {
  if (!draft.value?.tasks) return
  draft.value.tasks = draft.value.tasks.filter((_, i) => i !== index)
}

async function saveDraftSheet() {
  if (!draft.value || busy.value) return
  if (draftNewTask.value.trim()) {
    draft.value.tasks = [...(draft.value.tasks || []), { text: draftNewTask.value.trim(), done: false }]
    draftNewTask.value = ''
  }
  if (!draft.value.title.trim() && !draft.value.body.trim() && !draft.value.tasks?.length) {
    activeSheet.value = null
    draft.value = null
    return
  }
  await saveNoteDirect(draft.value)
  activeSheet.value = null
  draft.value = null
}

function removeNote(note: ObjectNote) {
  deleteNoteId.value = null
  const snapshot = structuredClone(toRaw(note))
  props.confirm(async () => {
    await props.remove(snapshot.id)
    notes.value = notes.value.filter((item) => item.id !== snapshot.id)
    props.undoToast('Заметка удалена', async () => {
      await props.save(snapshot)
      if (!notes.value.some((item) => item.id === snapshot.id)) notes.value = [...notes.value, snapshot]
    })
  })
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

// Smooth chip scroll matching Catalog, Gallery & Objects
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

watch(activeTag, async () => {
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

// Long press for contextual .section-delete-cross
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

function startNoteHold(id: string, event: PointerEvent) {
  if ((event.target as HTMLElement)?.closest('.section-delete-cross')) return
  holdStart = { x: event.clientX, y: event.clientY }
  holdTimer = setTimeout(() => {
    holdTimer = null
    holdUntil = Date.now() + 400
    deleteNoteId.value = id
    if (navigator.vibrate) {
      try {
        navigator.vibrate(15)
      } catch {}
    }
  }, 450)
}

function startBuyHold(key: string, event: PointerEvent) {
  if ((event.target as HTMLElement)?.closest('button, .section-delete-cross')) return
  holdStart = { x: event.clientX, y: event.clientY }
  holdTimer = setTimeout(() => {
    holdTimer = null
    holdUntil = Date.now() + 400
    deleteBuyKey.value = key
    if (navigator.vibrate) {
      try {
        navigator.vibrate(15)
      } catch {}
    }
  }, 450)
}

function moveHold(event: PointerEvent) {
  if (!holdTimer || !holdStart) return
  if (Math.hypot(event.clientX - holdStart.x, event.clientY - holdStart.y) > 8) stopHold()
}

function onNoteTap(note: ObjectNote) {
  if (Date.now() < holdUntil) return
  if (deleteNoteId.value) {
    deleteNoteId.value = null
    return
  }
  openNoteEditor(note)
}

function onDocPointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement | null
  if (deleteNoteId.value && !target?.closest('.notes-v2-card, .section-delete-cross')) {
    deleteNoteId.value = null
  }
  if (deleteBuyKey.value && !target?.closest('.buy-row, .section-delete-cross')) {
    deleteBuyKey.value = null
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown, true)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  stopHold()
  if (chipsAnimFrame) cancelAnimationFrame(chipsAnimFrame)
})

function back(): boolean {
  if (activeSheet.value) {
    if (!busy.value) {
      activeSheet.value = null
      draft.value = null
    }
    return true
  }
  if (deleteNoteId.value) {
    deleteNoteId.value = null
    return true
  }
  if (deleteBuyKey.value) {
    deleteBuyKey.value = null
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
  <section class="notes-v2">
    <MdTopBar title="Закупки и заметки" :back-icon="icons.back" @back="back() || leave()">
      <template #actions>
        <button
          v-if="activeTab === 'buy'"
          type="button"
          class="notes-share-pill"
          @click="activeSheet = 'share'"
        >
          <span v-if="icons.share" class="notes-pill-ico" v-html="icons.share"></span>
          <span>Отправить</span>
        </button>
        <button
          v-else
          type="button"
          class="round notes-search-btn"
          :class="{ 'is-active': searchOpen }"
          aria-label="Поиск заметок"
          @click="toggleSearch"
          v-html="icons.search"
        ></button>
      </template>
    </MdTopBar>

    <p v-if="error" class="notes-error" role="alert">{{ error }}</p>

    <!-- Segmented Switcher: Закупки | Заметки -->
    <div class="notes-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        class="notes-tab-btn"
        :class="{ 'is-active': activeTab === 'buy' }"
        :aria-selected="activeTab === 'buy'"
        @click="activeTab = 'buy'; deleteNoteId = null"
      >
        Закупки{{ todoBuyItems.length ? ` (${todoBuyItems.length})` : '' }}
      </button>
      <button
        type="button"
        role="tab"
        class="notes-tab-btn"
        :class="{ 'is-active': activeTab === 'notes' }"
        :aria-selected="activeTab === 'notes'"
        @click="activeTab = 'notes'; deleteBuyKey = null"
      >
        Заметки{{ textNotes.length ? ` (${textNotes.length})` : '' }}
      </button>
    </div>

    <!-- TAB 1: PURCHASES (Shopping List) -->
    <template v-if="activeTab === 'buy'">
      <!-- Progress Summary -->
      <div v-if="allBuyItems.length" class="notes-card buy-progress-card">
        <div class="buy-progress-head">
          <span>Прогресс закупки</span>
          <strong>{{ doneBuyItems.length }} из {{ allBuyItems.length }} куплено</strong>
        </div>
        <div class="buy-progress-track">
          <div class="buy-progress-fill" :style="{ width: `${buyPercent}%` }" />
        </div>
      </div>

      <!-- 1-Line Quick Add with Qty, Unit Picker & Urgent -->
      <div class="notes-card buy-add-wrap">
        <form class="buy-add-bar" @submit.prevent="addBuyItem">
          <input
            v-model="buyText"
            type="text"
            class="buy-add-input"
            maxlength="200"
            placeholder="+ Добавить материал…"
            aria-label="Название материала"
          />
          <input
            v-model="buyQty"
            type="number"
            min="0.1"
            step="any"
            class="buy-qty-input"
            aria-label="Количество"
          />
          <button
            type="button"
            class="buy-unit-btn"
            :class="{ 'is-open': unitPickerOpen }"
            aria-label="Единица измерения"
            @click="unitPickerOpen = !unitPickerOpen"
          >
            {{ buyUnit }}
          </button>
          <button
            type="button"
            class="buy-urgent-btn"
            :class="{ 'is-active': buyUrgent }"
            title="Отметить как срочно"
            aria-label="Срочно"
            @click="buyUrgent = !buyUrgent"
          >
            !
          </button>
          <button type="submit" class="buy-submit-btn" :disabled="busy || !buyText.trim()" aria-label="Добавить">+</button>
        </form>
        <div v-if="unitPickerOpen" class="buy-unit-strip" role="group" aria-label="Выбор единицы измерения">
          <button
            v-for="u in BUY_UNITS"
            :key="u"
            type="button"
            class="chip"
            :class="{ selected: buyUnit === u }"
            @click="buyUnit = u; unitPickerOpen = false"
          >
            {{ u }}
          </button>
        </div>
      </div>

      <!-- Active To-Buy List -->
      <div v-if="todoBuyItems.length" class="notes-card buy-list-card">
        <div
          v-for="item in todoBuyItems"
          :key="item.key"
          class="buy-row"
          @pointerdown="startBuyHold(item.key, $event)"
          @pointermove="moveHold"
          @pointerup="stopHold"
          @pointercancel="stopHold"
          @contextmenu.prevent="deleteBuyKey = item.key"
        >
          <MdCheckbox
            :checked="false"
            :disabled="busy"
            :aria-label="'Куплено: ' + item.text"
            @toggle="toggleBuyItem(item)"
          />
          <div class="buy-row-copy">
            <span class="buy-row-text">{{ item.text }}</span>
            <span v-if="item.urgent" class="buy-urgent-badge">Срочно</span>
          </div>
          <div class="buy-stepper">
            <button type="button" class="buy-step-btn" :disabled="busy" @click="stepBuyQty(item, -1)">−</button>
            <span class="buy-step-val">{{ item.qty }} {{ item.unit }}</span>
            <button type="button" class="buy-step-btn is-plus" :disabled="busy" @click="stepBuyQty(item, 1)">+</button>
          </div>
          <Transition name="delete-cross">
            <button
              v-if="deleteBuyKey === item.key"
              type="button"
              class="section-delete-cross"
              aria-label="Удалить позицию"
              @click.stop="removeBuyItem(item)"
              v-html="icons.close"
            ></button>
          </Transition>
        </div>
      </div>

      <div v-else class="notes-card notes-empty-card">
        <strong>{{ allBuyItems.length ? 'Всё куплено!' : 'Список закупок пуст' }}</strong>
        <span>{{ allBuyItems.length ? 'Все материалы отмечены как купленные.' : 'Добавьте нужные трубы, фитинги или расходники сверху — их можно отправить поставщику в 1 тап.' }}</span>
      </div>

      <!-- Collapsible Bought Section -->
      <div v-if="doneBuyItems.length" class="notes-card buy-done-card">
        <div class="buy-done-head">
          <button type="button" class="buy-done-toggle" @click="boughtOpen = !boughtOpen">
            <span>Куплено ({{ doneBuyItems.length }})</span>
            <span class="buy-done-arrow" :class="{ 'is-open': boughtOpen }">▾</span>
          </button>
          <button type="button" class="buy-clear-btn" :disabled="busy" @click="clearBought">Очистить</button>
        </div>
        <div v-if="boughtOpen" class="buy-done-list">
          <div v-for="item in doneBuyItems" :key="item.key" class="buy-row is-done">
            <MdCheckbox
              :checked="true"
              :disabled="busy"
              :aria-label="'Вернуть в список: ' + item.text"
              @toggle="toggleBuyItem(item)"
            />
            <span class="buy-row-text is-strike">{{ item.text }}</span>
            <span class="buy-done-qty">{{ item.qty }} {{ item.unit }}</span>
          </div>
        </div>
      </div>
    </template>

    <!-- TAB 2: TEXT NOTES -->
    <template v-else>
      <div v-if="searchOpen" class="notes-search-box">
        <span class="notes-search-ico" v-html="icons.search"></span>
        <input
          ref="searchInput"
          v-model="query"
          type="search"
          placeholder="Найти заметку…"
          aria-label="Поиск заметок"
        />
        <button v-if="query" type="button" class="notes-search-clear" @click="query = ''">×</button>
      </div>

      <!-- Unified App Chips -->
      <div ref="chipsStrip" class="filters notes-chips-strip" role="group" aria-label="Фильтр заметок">
        <button
          type="button"
          class="chip"
          :class="{ selected: activeTag === '' }"
          @click="activeTag = ''"
        >
          Все
        </button>
        <button
          v-for="tag in allNoteTags"
          :key="tag"
          type="button"
          class="chip"
          :class="{ selected: activeTag === tag }"
          @click="activeTag = activeTag === tag ? '' : tag"
        >
          {{ tag }}
        </button>
      </div>

      <div v-if="shownNotes.length" class="notes-list">
        <article
          v-for="note in shownNotes"
          :key="note.id"
          class="notes-card notes-v2-card"
          @pointerdown="startNoteHold(note.id, $event)"
          @pointermove="moveHold"
          @pointerup="stopHold"
          @pointercancel="stopHold"
          @contextmenu.prevent="deleteNoteId = note.id"
          @click="onNoteTap(note)"
        >
          <div class="notes-card-head">
            <strong class="notes-card-title">
              <span v-if="note.pinned" class="notes-pin-mark">📌</span>
              {{ noteTitle(note) }}
            </strong>
            <time class="notes-card-date">{{ formatDate(note.updated || note.created) }}</time>
          </div>
          <p v-if="note.body.trim()" class="notes-card-body">{{ note.body.trim() }}</p>
          <div v-if="note.tasks?.length" class="notes-card-tasks">
            Выполнено: {{ note.tasks.filter((t) => t.done).length }} / {{ note.tasks.length }}
          </div>
          <div v-if="note.tag || note.room" class="notes-card-foot">
            <span class="notes-tag-badge">{{ note.tag || note.room }}</span>
          </div>

          <Transition name="delete-cross">
            <button
              v-if="deleteNoteId === note.id"
              type="button"
              class="section-delete-cross"
              :aria-label="`Удалить заметку ${noteTitle(note)}`"
              @click.stop="removeNote(note)"
              v-html="icons.close"
            ></button>
          </Transition>
        </article>
      </div>

      <div v-else class="notes-card notes-empty-card">
        <strong>{{ query || activeTag ? 'Заметки не найдены' : 'Заметок пока нет' }}</strong>
        <span>Сохраняйте здесь размеры, высоты выводов и договорённости с заказчиком.</span>
      </div>

      <!-- Floating Action Button (+ Заметка) via Teleport -->
      <Teleport to="body">
        <button type="button" class="notes-fab" aria-label="Новая заметка" @click="openNoteEditor()">
          <span v-html="icons.plus"></span>
          <span>Заметка</span>
        </button>
      </Teleport>
    </template>

    <!-- MD3 Bottom Sheet: Share Purchases -->
    <MdBottomSheet
      :open="activeSheet === 'share'"
      title="Список некупленного"
      subtitle="Готов для отправки поставщику или заказчику"
      @close="activeSheet = null"
    >
      <div class="notes-sheet-form">
        <pre class="notes-share-preview">{{ shareBuyText }}</pre>
        <div class="notes-sheet-actions">
          <button
            type="button"
            class="notes-btn-sec"
            @click="onCopy?.(shareBuyText, 'Список закупок скопирован'); activeSheet = null"
          >
            Скопировать
          </button>
          <button type="button" class="notes-btn-pri" @click="sharePurchases">
            Отправить
          </button>
        </div>
      </div>
    </MdBottomSheet>

    <!-- MD3 Bottom Sheet: Note Editor -->
    <MdBottomSheet
      :open="activeSheet === 'editor' && draft !== null"
      title="Заметка"
      subtitle="Подробности, тег и опциональный чек-лист"
      @close="!busy && (activeSheet = null, draft = null)"
    >
      <form v-if="draft" class="notes-sheet-form" @submit.prevent="saveDraftSheet">
        <div class="notes-sheet-top-row">
          <div class="notes-sheet-chips">
            <button
              v-for="tag in NOTE_TAGS"
              :key="tag"
              type="button"
              class="chip"
              :class="{ selected: draft.tag === tag }"
              @click="draft.tag = draft.tag === tag ? '' : tag"
            >
              {{ tag }}
            </button>
          </div>
          <button
            type="button"
            class="notes-pin-toggle"
            :class="{ 'is-active': draft.pinned }"
            @click="draft.pinned = !draft.pinned"
          >
            {{ draft.pinned ? '📌 Закреплена' : 'Закрепить' }}
          </button>
        </div>

        <label class="notes-sheet-field">
          <span>Заголовок</span>
          <input v-model="draft.title" class="notes-sheet-input" maxlength="200" placeholder="Например, Высоты выводов в санузле" />
        </label>

        <label class="notes-sheet-field">
          <span>Описание</span>
          <textarea v-model="draft.body" class="notes-sheet-input" rows="4" placeholder="Размеры, договорённости, детали монтажа…"></textarea>
        </label>

        <div class="notes-sheet-field">
          <span>Чек-лист внутри заметки</span>
          <div v-if="draft.tasks?.length" class="notes-draft-tasks">
            <div v-for="(t, i) in draft.tasks" :key="i" class="notes-draft-task-row">
              <MdCheckbox :checked="t.done" :aria-label="t.text" @toggle="t.done = $event" />
              <input v-model="t.text" class="notes-sheet-input is-compact" maxlength="240" />
              <button type="button" class="notes-task-rm" aria-label="Удалить пункт" @click="removeDraftTask(i)">×</button>
            </div>
          </div>
          <div class="notes-draft-add">
            <input
              v-model="draftNewTask"
              class="notes-sheet-input is-compact"
              maxlength="240"
              placeholder="Добавить пункт чек-листа…"
              @keydown.enter.prevent="addDraftTask"
            />
            <button type="button" class="notes-draft-add-btn" @click="addDraftTask">+</button>
          </div>
        </div>

        <div class="notes-sheet-actions">
          <button type="button" class="notes-btn-sec" :disabled="busy" @click="activeSheet = null; draft = null">Отмена</button>
          <button type="submit" class="notes-btn-pri" :disabled="busy">Сохранить</button>
        </div>
      </form>
    </MdBottomSheet>
  </section>
</template>

<style scoped>
.notes-v2 {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 92px;
}

.notes-share-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 13px;
  font-weight: 600;
}
.notes-pill-ico :deep(.icon) {
  width: 15px;
  height: 15px;
}

.notes-search-btn {
  width: 38px;
  height: 38px;
  min-height: 38px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
}
.notes-search-btn.is-active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.notes-search-btn :deep(.icon) {
  width: 18px;
  height: 18px;
}

.notes-error {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font-size: 13px;
}

.notes-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
}
.notes-tab-btn {
  min-height: 36px;
  padding: 6px 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 13px;
  font-weight: 600;
  transition: background-color 0.16s ease, color 0.16s ease;
}
.notes-tab-btn.is-active {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}

.notes-card {
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  border-radius: 20px;
  box-shadow: var(--shadow, 0 2px 10px rgba(27, 29, 24, 0.05));
}

/* Purchases */
.buy-progress-card {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.buy-progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
}
.buy-progress-head strong {
  color: var(--md-sys-color-primary);
}
.buy-progress-track {
  height: 7px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
  overflow: hidden;
}
.buy-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  transition: width 0.25s ease;
}

.buy-add-wrap {
  display: flex;
  flex-direction: column;
  padding: 8px 10px;
  gap: 8px;
}
.buy-add-bar {
  display: flex;
  align-items: center;
  gap: 6px;
}
.buy-add-input {
  flex: 1;
  min-width: 0;
  min-height: 38px;
  padding: 4px 6px;
  border: 0;
  background: transparent;
  color: var(--md-sys-color-on-surface);
  font-size: 14px;
  outline: none;
}
.buy-qty-input {
  width: 46px;
  min-height: 34px;
  padding: 4px;
  border: 0;
  border-radius: 10px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 13px;
  font-weight: 600;
  text-align: center;
  outline: none;
}
.buy-unit-btn {
  min-width: 42px;
  min-height: 34px;
  padding: 4px 8px;
  border: 0;
  border-radius: 10px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 12.5px;
  font-weight: 600;
  flex: none;
}
.buy-unit-btn.is-open {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}
.buy-unit-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--md-sys-color-outline-variant, rgba(120, 125, 114, 0.14));
}
.buy-urgent-btn {
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 14px;
  font-weight: 800;
  flex: none;
}
.buy-urgent-btn.is-active {
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}
.buy-submit-btn {
  width: 36px;
  height: 36px;
  min-height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-size: 20px;
  font-weight: 600;
  flex: none;
}
.buy-submit-btn:disabled {
  opacity: 0.45;
}

.buy-list-card {
  overflow: visible;
}
.buy-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  user-select: none;
  -webkit-touch-callout: none;
}
.buy-row + .buy-row {
  border-top: 1px solid var(--md-sys-color-outline-variant, rgba(120, 125, 114, 0.14));
}
.buy-row .section-delete-cross {
  top: -8px;
  right: -4px;
}
.buy-row-copy {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}
.buy-row-text {
  font-size: 14px;
  line-height: 1.35;
  color: var(--md-sys-color-on-surface);
  word-break: break-word;
}
.buy-row-text.is-strike {
  text-decoration: line-through;
  color: var(--md-sys-color-on-surface-variant);
  flex: 1;
}
.buy-urgent-badge {
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font-size: 10.5px;
  font-weight: 700;
}

.buy-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.buy-step-btn {
  width: 28px;
  height: 28px;
  min-height: 28px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 16px;
  font-weight: 600;
  display: grid;
  place-items: center;
}
.buy-step-btn.is-plus {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.buy-step-val {
  min-width: 40px;
  text-align: center;
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--md-sys-color-on-surface);
}

.buy-done-card {
  overflow: hidden;
}
.buy-done-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
}
.buy-done-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface-variant);
}
.buy-done-arrow {
  transition: transform 0.2s ease;
}
.buy-done-arrow.is-open {
  transform: rotate(180deg);
}
.buy-clear-btn {
  min-height: 30px;
  padding: 2px 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-primary);
  font-size: 12.5px;
  font-weight: 600;
}
.buy-done-list {
  border-top: 1px solid var(--md-sys-color-outline-variant, rgba(120, 125, 114, 0.14));
}
.buy-row.is-done {
  opacity: 0.72;
}
.buy-done-qty {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
  flex: none;
}

/* Notes Tab */
.notes-search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
}
.notes-search-ico {
  display: grid;
  place-items: center;
  color: var(--md-sys-color-on-surface-variant);
}
.notes-search-ico :deep(.icon) {
  width: 18px;
  height: 18px;
}
.notes-search-box input {
  width: 100%;
  min-height: 42px;
  border: 0;
  background: transparent;
  color: var(--md-sys-color-on-surface);
  font-size: 14px;
  outline: none;
}
.notes-search-clear {
  width: 24px;
  height: 24px;
  min-height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--md-sys-color-surface-container-highest, rgba(0, 0, 0, 0.08));
  color: var(--md-sys-color-on-surface-variant);
}

.notes-chips-strip {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 4px;
  scrollbar-width: none;
}
.notes-chips-strip::-webkit-scrollbar {
  display: none;
}
.notes-chips-strip .chip {
  flex: none;
  white-space: nowrap;
}

.notes-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.notes-v2-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 14px 16px;
  cursor: pointer;
  user-select: none;
  -webkit-touch-callout: none;
  transition: transform 0.14s ease;
}
.notes-v2-card:active {
  transform: scale(0.988);
}
.notes-v2-card .section-delete-cross {
  top: -8px;
  right: -6px;
}
.notes-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.notes-card-title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--md-sys-color-on-surface);
}
.notes-pin-mark {
  margin-right: 4px;
  font-size: 13px;
}
.notes-card-date {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
  flex: none;
}
.notes-card-body {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--md-sys-color-on-surface-variant);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.notes-card-tasks {
  font-size: 12px;
  font-weight: 600;
  color: var(--md-sys-color-primary);
}
.notes-card-foot {
  display: flex;
  padding-top: 2px;
}
.notes-tag-badge {
  padding: 3px 9px;
  border-radius: 8px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 11.5px;
  font-weight: 600;
}

.notes-empty-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 24px 18px;
  text-align: center;
}
.notes-empty-card strong {
  font-size: 15px;
  color: var(--md-sys-color-on-surface);
}
.notes-empty-card span {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
  line-height: 1.4;
}

/* FAB */
.notes-fab {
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
.notes-fab :deep(.icon) {
  width: 18px;
  height: 18px;
}

/* Sheets */
.notes-sheet-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.notes-share-preview {
  margin: 0;
  padding: 14px;
  border-radius: 16px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.notes-sheet-top-row {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.notes-sheet-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.notes-pin-toggle {
  align-self: flex-start;
  min-height: 32px;
  padding: 4px 12px;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 12.5px;
  font-weight: 600;
}
.notes-pin-toggle.is-active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.notes-sheet-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
}
.notes-sheet-input {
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
.notes-sheet-input.is-compact {
  min-height: 38px;
  padding: 7px 10px;
  font-size: 14px;
}
.notes-draft-tasks {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.notes-draft-task-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.notes-task-rm {
  width: 30px;
  height: 30px;
  min-height: 30px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 18px;
  flex: none;
}
.notes-draft-add {
  display: flex;
  gap: 8px;
}
.notes-draft-add-btn {
  width: 38px;
  min-width: 38px;
  min-height: 38px;
  border: 0;
  border-radius: 12px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 20px;
  font-weight: 600;
}
.notes-sheet-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.notes-btn-pri,
.notes-btn-sec {
  min-height: 46px;
  border: 0;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
}
.notes-btn-pri {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}
.notes-btn-sec {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
</style>
