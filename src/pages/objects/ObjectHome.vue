<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { EstimateObject, HomeEstimateItem, ObjectNote } from '../../types/domain'
import { readObjectMediaRecords } from '../../services/local-storage.js'
import { useLongPressReorder } from '../../composables/useLongPressReorder'
import MdCheckbox from '../../components/ui/MdCheckbox.vue'

type BlockId = 'estimates' | 'photos' | 'notes' | 'passport'

const props = defineProps<{
  object: EstimateObject
  db: IDBDatabase | null
  objectId: string
  active?: boolean
  leave?: () => void
  backIcon?: string
  title: string
  address: string
  status: string
  estimateCount: number
  estimates: HomeEstimateItem[]
  estimatesTotal: string
  estimatesRawTotal: number
  paidAmount: number
  paidFormatted: string
  remainingFormatted: string
  links: ReadonlyArray<{ screen: string; label: string }>
  pinIcon: string
  statusIcon: string
  cover: string
  photoCount: number
  noteCount: number
  icons: Record<string, string>
  editIcon: string
  homeIcon: string
  uploadCover: (file: File) => Promise<void>
  onOpenEstimate?: (id: string) => void
  onAttachEstimate?: () => void
  onCreateEstimate?: () => void
  onCopy?: (text: string, message?: string) => void
  onNotify?: (message: string) => void
  onSaveNote?: (note: ObjectNote) => Promise<void>
  onUpdatePayment?: (amount: number | null) => Promise<void> | void
}>()

const emit = defineEmits<{ navigate: [screen: string] }>()

const file = ref<HTMLInputElement>()
const accessExpanded = ref(false)
const editingPayment = ref(false)
const paymentInput = ref('')
const savingNote = ref(false)

const recentPhotos = ref<Array<{ id: string; url: string; hiddenWork: boolean }>>([])
const livePhotoCount = ref<number | null>(null)
const notesList = ref<ObjectNote[]>([])
const createdUrls: string[] = []

function clearPhotoUrls() {
  while (createdUrls.length) {
    const url = createdUrls.pop()
    if (url) URL.revokeObjectURL(url)
  }
}

async function loadMedia() {
  if (!props.db || !props.objectId) return
  try {
    const records = await readObjectMediaRecords(props.db, props.objectId)
    const allPhotos = records
      .filter(r => r.image || r.storageKey)
      .sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))
    livePhotoCount.value = allPhotos.length
    const photoRecords = allPhotos.slice(0, 8)

    clearPhotoUrls()
    recentPhotos.value = photoRecords.map(r => {
      const blob = r.thumbnail || r.image
      const url = blob ? URL.createObjectURL(blob) : ''
      if (url) createdUrls.push(url)
      return { id: r.id, url, hiddenWork: Boolean(r.hiddenWork) }
    }).filter(p => p.url)

    notesList.value = records
      .filter((r): r is ObjectNote => !r.image && !r.storageKey)
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || String(b.updated || b.created || '').localeCompare(String(a.updated || a.created || '')))
  } catch {
    // Non-fatal fallback
  }
}

onMounted(loadMedia)
watch(() => [props.objectId, props.active], ([, isActive]) => {
  if (isActive !== false) void loadMedia()
})
onBeforeUnmount(clearPhotoUrls)

const activeChecklist = computed(() => notesList.value.find(n => n.tasks?.length))
const checklistProgress = computed(() => {
  const tasks = activeChecklist.value?.tasks || []
  return { done: tasks.filter(t => t.done).length, total: tasks.length }
})
const latestNote = computed(() => notesList.value[0])

const paidPercent = computed(() => {
  if (!props.estimatesRawTotal || props.paidAmount <= 0) return 0
  return Math.min(100, Math.round((props.paidAmount / props.estimatesRawTotal) * 100))
})

const specsSummary = computed(() => {
  const parts: string[] = []
  if (props.object?.type) parts.push(props.object.type)
  if (props.object?.area != null) parts.push(`${props.object.area} м²`)
  if (props.object?.engineering) parts.push(props.object.engineering)
  return parts.join(' · ')
})

const subtitleText = computed(() => {
  const parts = [props.address, props.object?.area != null ? `${props.object.area} м²` : ''].filter(Boolean)
  return parts.join(' · ')
})

async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const image = input.files?.[0]
  input.value = ''
  if (image) await props.uploadCover(image)
}

function callCustomer() {
  const phone = props.object?.customerPhone?.trim()
  if (!phone) {
    props.onNotify?.('Укажите телефон заказчика в паспорте')
    return
  }
  window.location.href = `tel:${phone.replace(/[^\d+]/g, '')}`
}

function openMap() {
  const addr = props.address?.trim()
  if (!addr) {
    props.onNotify?.('Укажите адрес объекта в паспорте')
    return
  }
  window.open(`https://yandex.ru/maps/?text=${encodeURIComponent(addr)}`, '_blank', 'noopener')
}

function toggleAccess() {
  if (!props.object?.accessCode && !props.object?.accessNote) {
    emit('navigate', 'info')
    return
  }
  accessExpanded.value = !accessExpanded.value
}

function startPaymentEdit() {
  paymentInput.value = props.paidAmount > 0 ? String(props.paidAmount) : ''
  editingPayment.value = true
}

async function submitPayment() {
  const raw = paymentInput.value.trim()
  const val = raw === '' ? null : Number(raw.replace(/\s+/g, '').replace(',', '.'))
  if (val !== null && (!Number.isFinite(val) || val < 0)) {
    props.onNotify?.('Введите корректную сумму')
    return
  }
  editingPayment.value = false
  await props.onUpdatePayment?.(val)
}

async function toggleHomeTask(index: number) {
  const note = activeChecklist.value
  if (!note || !note.tasks || savingNote.value || !props.onSaveNote) return
  savingNote.value = true
  try {
    const nextTasks = note.tasks.map((t, i) => i === index ? { ...t, done: !t.done } : { ...t })
    const updated: ObjectNote = { ...note, tasks: nextTasks, updated: new Date().toISOString() }
    await props.onSaveNote(updated)
    notesList.value = notesList.value.map(n => n.id === note.id ? updated : n)
  } catch {
    props.onNotify?.('Не удалось обновить задачу')
  } finally {
    savingNote.value = false
  }
}

const {
  order: blockOrder,
  containerRef: blocksWrapRef,
  draggingId,
  holdingId,
  dragOffsetY,
  onItemTouchStart: onBlockTouchStart,
  onItemMouseDown: onBlockMouseDown,
  onClickCapture: onBlockClickCapture
} = useLongPressReorder<BlockId>({
  storageKey: 'smeta.object-home-order',
  defaults: ['estimates', 'photos', 'notes', 'passport']
})
</script>

<template>
  <div class="obj-home">
    <!-- Clean Top Bar matching mockup -->
    <header class="obj-topbar">
      <div class="obj-topbar-left">
        <button type="button" class="round obj-back-btn" aria-label="Назад" @click="leave?.()" v-html="backIcon || icons.arrow"></button>
        <span class="obj-status-pill" :class="{ 'is-active': status === 'В работе', 'is-complete': status === 'Завершён' }">
          <span class="obj-status-dot"></span>
          <span>{{ status }}</span>
        </span>
      </div>
      <button type="button" class="obj-pill-btn" @click="$emit('navigate', 'info')">Править</button>
    </header>

    <!-- Title Block directly on surface canvas -->
    <div class="obj-title-block">
      <input ref="file" hidden type="file" accept="image/*" @change="upload">
      <h1>{{ title }}</h1>
      <p v-if="subtitleText" class="obj-subtitle">{{ subtitleText }}</p>

      <div v-if="cover" class="obj-cover-strip">
        <img :src="cover" alt="Обложка объекта">
        <button type="button" class="obj-cover-strip-edit" aria-label="Сменить обложку" @click="file?.click()" v-html="editIcon"></button>
      </div>
    </div>

    <!-- 4 Quick Action Cards (Tonal Material) -->
    <div class="obj-quick-grid" aria-label="Быстрые действия">
      <button type="button" class="obj-quick-btn" @click="callCustomer">
        <span class="obj-quick-icon" v-html="icons.phone"></span>
        <span>Звонок</span>
      </button>
      <button type="button" class="obj-quick-btn" @click="openMap">
        <span class="obj-quick-icon" v-html="icons.location || pinIcon"></span>
        <span>Маршрут</span>
      </button>
      <button type="button" class="obj-quick-btn" :class="{ 'is-active': accessExpanded }" @click="toggleAccess">
        <span class="obj-quick-icon" v-html="icons.key || editIcon"></span>
        <span>Доступ</span>
      </button>
      <button type="button" class="obj-quick-btn" @click="onCreateEstimate?.()">
        <span class="obj-quick-icon" v-html="icons.plus"></span>
        <span>Смета</span>
      </button>
    </div>

    <!-- Inline Site Access Banner -->
    <div v-if="accessExpanded && (object?.accessCode || object?.accessNote)" class="obj-access-banner">
      <div class="obj-access-copy">
        <strong v-if="object.accessCode">Доступ: {{ object.accessCode }}</strong>
        <span v-if="object.accessNote">{{ object.accessNote }}</span>
      </div>
      <button v-if="object.accessCode" type="button" class="obj-pill-btn"
        @click="onCopy?.(object.accessCode, 'Код доступа скопирован')">Копировать</button>
    </div>

    <!-- Draggable Reorderable Content Blocks -->
    <div
      ref="blocksWrapRef"
      class="obj-blocks-stack"
      :class="{ 'is-reordering': !!draggingId }"
      @click.capture="onBlockClickCapture"
    >
      <div
        v-for="blockId in blockOrder"
        :key="blockId"
        :data-block-id="blockId"
        class="obj-block-item"
        :class="{ 'is-holding': holdingId === blockId, 'is-dragging': draggingId === blockId }"
        :style="draggingId === blockId ? { transform: 'translate3d(0,' + dragOffsetY + 'px,0) scale(1.018)' } : undefined"
        @touchstart="onBlockTouchStart($event, blockId)"
        @mousedown="onBlockMouseDown($event, blockId)"
        @contextmenu.prevent
      >
        <!-- Block 1: Estimates & Payments -->
        <section v-if="blockId === 'estimates'" class="obj-card">
          <div class="obj-card-head">
            <span class="obj-card-title">Сметы и оплаты</span>
            <button v-if="estimates.length" type="button" class="obj-text-link" @click="$emit('navigate', 'estimates')">
              <span>Все</span><span class="obj-pill-arrow" v-html="icons.arrow"></span>
            </button>
          </div>

          <div class="obj-budget-panel">
            <div class="obj-budget-top">
              <div>
                <span class="obj-budget-caption">Итого по сметам</span>
                <strong class="obj-budget-sum">{{ estimatesTotal }}</strong>
              </div>
              <button v-if="!editingPayment" type="button" class="obj-inline-action" @click="startPaymentEdit">
                {{ paidAmount > 0 ? 'Изм. оплату' : '+ Оплата' }}
              </button>
            </div>

            <div v-if="editingPayment" class="obj-pay-form">
              <input v-model="paymentInput" type="number" min="0" step="100" inputmode="numeric" placeholder="Оплачено, ₽" aria-label="Сумма оплаты">
              <button type="button" class="obj-pill-btn is-solid" @click="submitPayment">Сохранить</button>
              <button type="button" class="obj-pill-btn" @click="editingPayment = false">Отмена</button>
            </div>

            <template v-else>
              <div class="obj-progress-track">
                <div class="obj-progress-fill" :style="{ width: paidPercent + '%' }"></div>
              </div>
              <div class="obj-progress-meta">
                <span>Оплачено {{ paidFormatted }}</span>
                <span>Остаток {{ remainingFormatted }}</span>
              </div>
            </template>
          </div>

          <div v-if="estimates.length" class="obj-estimate-list">
            <button v-for="est in estimates.slice(0, 3)" :key="est.id" type="button"
              class="obj-estimate-row" @click="onOpenEstimate?.(est.id)">
              <span class="obj-estimate-info">
                <strong>{{ est.title }}</strong>
                <small>{{ est.subtitle }}</small>
              </span>
              <span class="obj-price-pill">{{ est.total }}</span>
            </button>
            <div class="obj-estimate-footer">
              <button type="button" class="obj-inline-action" @click="onAttachEstimate?.()">
                <span>Прикрепить смету</span>
              </button>
              <button v-if="estimateCount > 3" type="button" class="obj-text-link" @click="$emit('navigate', 'estimates')">
                <span>Все сметы ({{ estimateCount }})</span><span class="obj-pill-arrow" v-html="icons.arrow"></span>
              </button>
            </div>
          </div>
          <div v-else class="obj-empty-block">
            <span>К объекту пока не привязаны сметы.</span>
            <button type="button" class="obj-text-link" @click="onAttachEstimate?.()">Прикрепить смету</button>
          </div>
        </section>

        <!-- Block 2: Photos Strip -->
        <section v-else-if="blockId === 'photos'" class="obj-photos-section">
          <div class="obj-section-head">
            <span class="obj-section-title">Фотографии · {{ livePhotoCount ?? photoCount }}</span>
            <button type="button" class="obj-text-link" @click="$emit('navigate', 'photos')">
              <span>Все фото</span><span class="obj-pill-arrow" v-html="icons.arrow"></span>
            </button>
          </div>

          <div class="obj-photo-strip">
            <button type="button" class="obj-photo-add" @click="$emit('navigate', 'photos')">
              <span class="obj-photo-add-plus" v-html="icons.plus"></span>
              <span>Фото</span>
            </button>
            <button v-for="photo in recentPhotos" :key="photo.id" type="button"
              class="obj-photo-tile" @click="$emit('navigate', 'photos')">
              <img :src="photo.url" alt="Фото объекта" loading="lazy">
              <span v-if="photo.hiddenWork" class="obj-hidden-pill">Скрытые</span>
            </button>
            <button v-if="!recentPhotos.length" type="button" class="obj-photo-empty-hint" @click="$emit('navigate', 'photos')">
              Добавьте фото этапов или скрытых работ
            </button>
          </div>
        </section>

        <!-- Block 3: Notes & Checklist -->
        <section v-else-if="blockId === 'notes'" class="obj-card">
          <div class="obj-card-head">
            <span class="obj-card-title">
              Закупки и заметки<template v-if="activeChecklist"> · {{ checklistProgress.done }} из {{ checklistProgress.total }}</template>
            </span>
            <button type="button" class="obj-text-link" @click="$emit('navigate', 'notes')">
              <span>Все</span><span class="obj-pill-arrow" v-html="icons.arrow"></span>
            </button>
          </div>

          <div v-if="activeChecklist" class="obj-checklist">
            <MdCheckbox
              v-for="(task, idx) in activeChecklist.tasks?.slice(0, 4)"
              :key="idx"
              :checked="task.done"
              :disabled="savingNote"
              :label="task.text"
              @toggle="toggleHomeTask(idx)"
            />
            <button v-if="(activeChecklist.tasks?.length || 0) > 4" type="button" class="obj-text-link" @click="$emit('navigate', 'notes')">
              <span>Ещё {{ (activeChecklist.tasks?.length || 0) - 4 }}</span><span class="obj-pill-arrow" v-html="icons.arrow"></span>
            </button>
          </div>

          <button v-else-if="latestNote" type="button" class="obj-note-preview" @click="$emit('navigate', 'notes')">
            <strong>{{ latestNote.title || 'Заметка' }}</strong>
            <span v-if="latestNote.body">{{ latestNote.body }}</span>
          </button>

          <div v-else class="obj-empty-block">
            <span>Добавьте список закупок, замеры или код доступа.</span>
            <button type="button" class="obj-text-link" @click="$emit('navigate', 'notes')">+ Новая заметка</button>
          </div>
        </section>

        <!-- Block 4: Compact Passport Summary -->
        <section v-else class="obj-card">
          <div class="obj-card-head">
            <span class="obj-card-title">Паспорт объекта</span>
            <button type="button" class="obj-text-link" @click="$emit('navigate', 'info')">
              <span>Открыть</span><span class="obj-pill-arrow" v-html="icons.arrow"></span>
            </button>
          </div>

          <div class="obj-facts">
            <div class="obj-fact-row">
              <span class="obj-fact-label">Заказчик</span>
              <span class="obj-fact-val">
                <span>{{ object?.customer || 'Не указан' }}</span>
                <button v-if="object?.customerPhone" type="button" class="obj-inline-action"
                  @click="onCopy?.(object.customerPhone)">{{ object.customerPhone }}</button>
              </span>
            </div>

            <div v-if="object?.accessCode || object?.accessNote" class="obj-fact-row">
              <span class="obj-fact-label">Доступ</span>
              <span class="obj-fact-val">
                <button v-if="object.accessCode" type="button" class="obj-inline-action"
                  @click="onCopy?.(object.accessCode, 'Код доступа скопирован')">{{ object.accessCode }}</button>
                <span v-if="object.accessNote">{{ object.accessNote }}</span>
              </span>
            </div>

            <div class="obj-fact-row">
              <span class="obj-fact-label">Параметры</span>
              <span class="obj-fact-val">{{ specsSummary || 'Заполните в паспорте' }}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
