<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import MdTopBar from '../../components/ui/MdTopBar.vue'
import MdBottomSheet from '../../components/ui/MdBottomSheet.vue'
import type { EstimateObject, ObjectContact } from '../../types/domain'

type SheetType = 'title' | 'access' | 'specs' | 'contact' | 'timeline' | 'pass' | null

const SYSTEM_PRESETS = [
  'Водоснабжение',
  'Канализация',
  'Отопление',
  'Тёплый пол',
  'Котельная',
  'Рециркуляция',
] as const

const ACCESS_PRESETS = [
  'Парковка у дома',
  'Пропуск по звонку',
  'Грузовой лифт',
  'Разгрузка до 19:00',
] as const

const CONTACT_ROLES = [
  'Заказчик',
  'Прораб',
  'Дизайнер',
  'Охрана / КПП',
  'Другое',
] as const

const props = defineProps<{
  object: EstimateObject
  statuses: string[]
  types?: string[]
  icons: Record<string, string>
  initialCover: string
  cover: () => Promise<string>
  uploadCover?: (file: File) => Promise<void>
  leave: () => void
  save: (draft: Record<string, unknown>) => Promise<EstimateObject>
  onCopy?: (text: string, message?: string) => void
  onNotify?: (message: string) => void
  onStatusChange?: (status: string) => Promise<void> | void
}>()

const object = ref<EstimateObject>(props.object)
watch(
  () => props.object,
  (next) => {
    object.value = next
  },
)

const activeSheet = ref<SheetType>(null)
const saving = ref(false)
const error = ref('')
const coverUrl = ref(props.initialCover)
const coverInput = ref<HTMLInputElement>()
const historyOpen = ref(false)

// Drafts per sheet
const titleDraft = ref('')
const accessDraft = ref({
  address: '',
  accessCode: '',
  tags: [] as string[],
  customTag: '',
  accessNote: '',
})
const specsDraft = ref({
  type: '',
  systems: [] as string[],
  area: '',
  floors: 1,
  baths: 1,
  points: 0,
  boiler: '',
})
const contactDraft = ref<{
  editingId: string | null
  name: string
  role: string
  phone: string
}>({
  editingId: null,
  name: '',
  role: 'Заказчик',
  phone: '',
})
const timelineDraft = ref({
  startDate: '',
  dueDate: '',
  description: '',
})

onMounted(async () => {
  try {
    coverUrl.value = await props.cover()
  } catch {}
})

const contacts = computed<ObjectContact[]>(() => {
  const item = object.value
  if (Array.isArray(item.contacts) && item.contacts.length) {
    return item.contacts
  }
  const list: ObjectContact[] = []
  if (item.customer || item.customerPhone) {
    list.push({
      id: 'legacy-customer',
      name: item.customer || 'Заказчик',
      role: 'Заказчик',
      phone: item.customerPhone || '',
    })
  }
  if (item.foremanName || item.foremanPhone) {
    list.push({
      id: 'legacy-foreman',
      name: item.foremanName || 'Прораб',
      role: 'Прораб',
      phone: item.foremanPhone || '',
    })
  }
  return list
})

const heroInitials = computed(() => {
  const words = (object.value.title || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 'ОБ'
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
})

const timelineProgress = computed(() => {
  const { startDate, dueDate, status } = object.value
  if (!startDate && !dueDate) return null
  const startTs = startDate ? Date.parse(startDate) : NaN
  const dueTs = dueDate ? Date.parse(dueDate) : NaN
  const now = new Date()
  const todayTs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()

  let percent = 0
  let badge = ''
  let tone: 'normal' | 'warn' | 'done' = 'normal'

  if (status === 'Завершён') {
    percent = 100
    badge = 'Завершён'
    tone = 'done'
  } else if (Number.isFinite(startTs) && Number.isFinite(dueTs) && dueTs > startTs) {
    percent = Math.max(0, Math.min(100, Math.round(((todayTs - startTs) / (dueTs - startTs)) * 100)))
    const daysLeft = Math.ceil((dueTs - todayTs) / 86400000)
    if (daysLeft > 0) badge = `Осталось ${daysLeft} дн.`
    else if (daysLeft === 0) {
      badge = 'Сдача сегодня'
      tone = 'warn'
    } else {
      badge = `Просрочено ${Math.abs(daysLeft)} дн.`
      tone = 'warn'
    }
  } else if (Number.isFinite(dueTs)) {
    const daysLeft = Math.ceil((dueTs - todayTs) / 86400000)
    percent = daysLeft <= 0 ? 100 : 35
    if (daysLeft > 0) badge = `До сдачи ${daysLeft} дн.`
    else if (daysLeft === 0) {
      badge = 'Сдача сегодня'
      tone = 'warn'
    } else {
      badge = `Просрочено ${Math.abs(daysLeft)} дн.`
      tone = 'warn'
    }
  } else {
    percent = 25
    badge = 'В процессе'
  }

  return {
    percent,
    badge,
    tone,
    startLabel: startDate ? formatShortDate(startDate) : 'Не задан',
    dueLabel: dueDate ? formatShortDate(dueDate) : 'Не задана',
  }
})

const passText = computed(() => {
  const item = object.value
  const lines: string[] = [`Объект: ${item.title}`]
  if (item.address) {
    lines.push(`Адрес: ${item.address}`)
    lines.push(`Карта: https://yandex.ru/maps/?text=${encodeURIComponent(item.address)}`)
  }
  if (item.accessCode) lines.push(`Код КПП / домофона: ${item.accessCode}`)
  const accessParts = [...(item.accessTags || [])]
  if (item.accessNote) accessParts.push(item.accessNote)
  if (accessParts.length) lines.push(`Доступ: ${accessParts.join(' · ')}`)
  const mainContact = contacts.value.find((c) => c.phone) || contacts.value[0]
  if (mainContact) {
    const contactLine = [mainContact.name, mainContact.role ? `(${mainContact.role})` : '', mainContact.phone]
      .filter(Boolean)
      .join(' ')
    lines.push(`Контакт: ${contactLine}`)
  }
  return lines.join('\n')
})

const sheetMeta = computed(() => {
  switch (activeSheet.value) {
    case 'title':
      return { title: 'Название и обложка', subtitle: 'Основные данные карточки объекта' }
    case 'access':
      return { title: 'Доступ и проезд', subtitle: 'Адрес, код КПП и условия разгрузки' }
    case 'specs':
      return { title: 'Инженерный паспорт', subtitle: 'Системы, узлы и ключевые параметры' }
    case 'contact':
      return {
        title: contactDraft.value.editingId ? 'Редактировать контакт' : 'Новый контакт',
        subtitle: 'Участники и ответственные на объекте',
      }
    case 'timeline':
      return { title: 'Сроки и описание', subtitle: 'Плановые даты и заметки по объекту' }
    case 'pass':
      return { title: 'Пропуск для доставки и бригады', subtitle: 'Готовая карточка в 1 тап для водителя или напарника' }
    default:
      return { title: '', subtitle: '' }
  }
})

function contactInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 'К'
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
}

function formatShortDate(value?: string) {
  if (!value) return ''
  const ts = Date.parse(value)
  if (!Number.isFinite(ts)) return value
  return new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

function formatHistoryDate(value: string) {
  const ts = Date.parse(value)
  if (!Number.isFinite(ts)) return value
  return new Date(ts).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function openSheet(type: Exclude<SheetType, null>, contact?: ObjectContact) {
  if (saving.value) return
  error.value = ''
  const item = object.value

  if (type === 'title') {
    titleDraft.value = item.title
  } else if (type === 'access') {
    accessDraft.value = {
      address: item.address || '',
      accessCode: item.accessCode || '',
      tags: [...(item.accessTags || [])],
      customTag: '',
      accessNote: item.accessNote || '',
    }
  } else if (type === 'specs') {
    specsDraft.value = {
      type: item.type || '',
      systems: [...(item.engineeringSystems || [])],
      area: item.area != null ? String(item.area) : '',
      floors: item.floors ?? 1,
      baths: item.baths ?? 1,
      points: item.points ?? 0,
      boiler: item.boiler || '',
    }
  } else if (type === 'contact') {
    contactDraft.value = contact
      ? { editingId: contact.id, name: contact.name, role: contact.role || 'Заказчик', phone: contact.phone }
      : { editingId: null, name: '', role: 'Заказчик', phone: '' }
  } else if (type === 'timeline') {
    timelineDraft.value = {
      startDate: item.startDate || '',
      dueDate: item.dueDate || '',
      description: item.description || '',
    }
  }

  activeSheet.value = type
}

function closeSheet() {
  if (saving.value) return
  activeSheet.value = null
  error.value = ''
}

function back() {
  if (!activeSheet.value) return false
  closeSheet()
  return true
}
defineExpose({ back })

async function pickCover(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !props.uploadCover) return
  await props.uploadCover(file)
  try {
    coverUrl.value = await props.cover()
  } catch {}
}

async function changeStatus(status: string) {
  if (saving.value || object.value.status === status) return
  object.value = { ...object.value, status }
  await props.onStatusChange?.(status)
}

function callNumber(phone?: string) {
  if (!phone) return
  window.location.href = `tel:${phone.replace(/[^\d+]/g, '')}`
}

function openTelegram(phone?: string) {
  if (!phone) return
  const digits = phone.replace(/\D/g, '')
  const normalized = digits.length === 11 && digits.startsWith('8') ? '7' + digits.slice(1) : digits
  window.open(`https://t.me/+${normalized}`, '_blank', 'noopener')
}

function openMaps() {
  if (!object.value.address) return
  window.open(`https://yandex.ru/maps/?text=${encodeURIComponent(object.value.address)}`, '_blank', 'noopener')
}

function toggleAccessTag(tag: string) {
  const list = accessDraft.value.tags
  const idx = list.indexOf(tag)
  if (idx >= 0) list.splice(idx, 1)
  else list.push(tag)
}

function addCustomAccessTag() {
  const raw = accessDraft.value.customTag.trim()
  if (!raw) return
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  for (const p of parts) {
    if (!accessDraft.value.tags.includes(p)) {
      accessDraft.value.tags.push(p)
    }
  }
  accessDraft.value.customTag = ''
}

function toggleSystem(sys: string) {
  const list = specsDraft.value.systems
  const idx = list.indexOf(sys)
  if (idx >= 0) list.splice(idx, 1)
  else list.push(sys)
}

function stepSpec(key: 'floors' | 'baths' | 'points', delta: number) {
  specsDraft.value[key] = Math.max(0, specsDraft.value[key] + delta)
}

async function commitSave(payload: Record<string, unknown>) {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    object.value = await props.save(payload)
    activeSheet.value = null
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не удалось сохранить изменения'
  } finally {
    saving.value = false
  }
}

async function saveTitle() {
  const title = titleDraft.value.trim()
  if (!title) {
    error.value = 'Введите название объекта'
    return
  }
  await commitSave({ title })
}

async function saveAccess() {
  addCustomAccessTag()
  await commitSave({
    address: accessDraft.value.address,
    accessCode: accessDraft.value.accessCode,
    accessTags: [...accessDraft.value.tags],
    accessNote: accessDraft.value.accessNote,
  })
}

async function saveSpecs() {
  await commitSave({
    type: specsDraft.value.type,
    engineeringSystems: [...specsDraft.value.systems],
    area: specsDraft.value.area,
    floors: specsDraft.value.floors,
    baths: specsDraft.value.baths,
    points: specsDraft.value.points,
    boiler: specsDraft.value.boiler,
  })
}

async function saveContact() {
  const name = contactDraft.value.name.trim()
  const phone = contactDraft.value.phone.trim()
  if (!name && !phone) {
    error.value = 'Укажите имя или телефон контакта'
    return
  }
  const current = contacts.value.map((c) => ({ ...c }))
  if (contactDraft.value.editingId) {
    const idx = current.findIndex((c) => c.id === contactDraft.value.editingId)
    const updated: ObjectContact = {
      id: contactDraft.value.editingId.startsWith('legacy-') ? crypto.randomUUID() : contactDraft.value.editingId,
      name: name || contactDraft.value.role,
      role: contactDraft.value.role,
      phone,
    }
    if (idx >= 0) current[idx] = updated
    else current.push(updated)
  } else {
    current.push({
      id: crypto.randomUUID(),
      name: name || contactDraft.value.role,
      role: contactDraft.value.role,
      phone,
    })
  }
  await commitSave({ contacts: current })
}

async function removeContact() {
  if (!contactDraft.value.editingId) return
  const current = contacts.value
    .filter((c) => c.id !== contactDraft.value.editingId)
    .map((c) => ({ ...c, id: c.id.startsWith('legacy-') ? crypto.randomUUID() : c.id }))
  await commitSave({ contacts: current })
}

async function saveTimeline() {
  await commitSave({
    startDate: timelineDraft.value.startDate,
    dueDate: timelineDraft.value.dueDate,
    description: timelineDraft.value.description,
  })
}

async function sharePass() {
  const text = passText.value
  if (navigator.share) {
    try {
      await navigator.share({ title: `Пропуск: ${object.value.title}`, text })
      activeSheet.value = null
      return
    } catch {}
  }
  props.onCopy?.(text, 'Пропуск скопирован')
  activeSheet.value = null
}
</script>

<template>
  <section class="obj-passport-v2">
    <MdTopBar title="Паспорт объекта" :back-icon="icons.back" @back="back() || leave()">
      <template #actions>
        <button type="button" class="pass-share-pill" @click="openSheet('pass')">
          <span v-if="icons.share" class="pass-pill-icon" v-html="icons.share"></span>
          <span>Пропуск</span>
        </button>
      </template>
    </MdTopBar>

    <!-- 1. Hero Identity + Segmented Status Switcher -->
    <article class="pass-card pass-card-tap" @click="openSheet('title')">
      <div class="pass-hero-row">
        <button
          type="button"
          class="pass-cover-btn"
          :aria-label="coverUrl ? 'Сменить обложку' : 'Добавить обложку'"
          @click.stop="uploadCover ? coverInput?.click() : openSheet('title')"
        >
          <img v-if="coverUrl" :src="coverUrl" alt="" class="pass-cover-img" />
          <span v-else class="pass-cover-initials">{{ heroInitials }}</span>
          <span v-if="uploadCover && icons.camera" class="pass-cover-badge" v-html="icons.camera"></span>
        </button>
        <div class="pass-hero-text">
          <h1 class="pass-hero-title">{{ object.title }}</h1>
          <div class="pass-hero-sub">
            {{ object.address || 'Нажмите, чтобы указать адрес и параметры' }}
          </div>
        </div>
        <span v-if="icons.edit" class="pass-edit-icon" aria-hidden="true" v-html="icons.edit"></span>
      </div>

      <div class="pass-segmented" role="group" aria-label="Статус объекта" @click.stop>
        <button
          v-for="st in statuses"
          :key="st"
          type="button"
          class="pass-seg-btn"
          :class="{ 'is-active': object.status === st, 'is-done': object.status === st && st === 'Завершён' }"
          :aria-pressed="object.status === st"
          @click="changeStatus(st)"
        >
          {{ st }}
        </button>
      </div>
      <input ref="coverInput" hidden type="file" accept="image/*" @change="pickCover" />
    </article>

    <!-- 2. Smart Site Access -->
    <article class="pass-card pass-card-tap" @click="openSheet('access')">
      <div class="pass-card-head">
        <div class="pass-card-label">
          <span v-if="icons.key" class="pass-label-icon" v-html="icons.key"></span>
          <span>Доступ и проезд</span>
        </div>
        <div class="pass-head-actions">
          <button v-if="object.address" type="button" class="pass-text-action" @click.stop="openMaps">
            На карту
          </button>
          <span class="pass-edit-link">Изменить</span>
        </div>
      </div>

      <div class="pass-address-line" :class="{ 'is-empty': !object.address }">
        {{ object.address || 'Адрес не указан — нажмите для настройки' }}
      </div>

      <div v-if="object.accessCode" class="pass-code-box" @click.stop>
        <div class="pass-code-meta">
          <span class="pass-code-caption">Код КПП / домофон</span>
          <strong class="pass-code-value">{{ object.accessCode }}</strong>
        </div>
        <button
          type="button"
          class="pass-tonal-btn"
          @click="onCopy?.(object.accessCode, 'Код доступа скопирован')"
        >
          Копировать
        </button>
      </div>

      <div v-if="object.accessTags?.length" class="pass-chip-row">
        <span v-for="tag in object.accessTags" :key="tag" class="pass-chip">{{ tag }}</span>
      </div>

      <div v-if="object.accessNote" class="pass-note-line">
        {{ object.accessNote }}
      </div>
    </article>

    <!-- 3. Engineering Spec Builder -->
    <article class="pass-card pass-card-tap" @click="openSheet('specs')">
      <div class="pass-card-head">
        <div class="pass-card-label">
          <span v-if="icons.building" class="pass-label-icon" v-html="icons.building"></span>
          <span>Инженерный паспорт</span>
        </div>
        <span class="pass-edit-link">Настроить</span>
      </div>

      <div v-if="object.engineeringSystems?.length" class="pass-chip-row">
        <span v-for="sys in object.engineeringSystems" :key="sys" class="pass-chip is-active">{{ sys }}</span>
      </div>
      <div v-else class="pass-empty-hint">
        Выберите системы (водоснабжение, отопление, котельная…)
      </div>

      <div class="pass-metrics-grid">
        <div class="pass-metric-tile">
          <strong class="pass-metric-val">{{ object.area != null ? `${object.area} м²` : '—' }}</strong>
          <span class="pass-metric-lbl">Площадь</span>
        </div>
        <div class="pass-metric-tile">
          <strong class="pass-metric-val">{{ object.floors ?? '—' }}</strong>
          <span class="pass-metric-lbl">Этажей</span>
        </div>
        <div class="pass-metric-tile">
          <strong class="pass-metric-val">{{ object.baths ?? '—' }}</strong>
          <span class="pass-metric-lbl">Санузла</span>
        </div>
        <div class="pass-metric-tile">
          <strong class="pass-metric-val">{{ object.points ?? '—' }}</strong>
          <span class="pass-metric-lbl">Точек</span>
        </div>
      </div>

      <div v-if="object.boiler || object.type || object.engineering" class="pass-subinfo-box">
        <div v-if="object.type" class="pass-subinfo-row">
          <span class="pass-subinfo-key">Тип</span>
          <span class="pass-subinfo-val">{{ object.type }}</span>
        </div>
        <div v-if="object.boiler" class="pass-subinfo-row">
          <span class="pass-subinfo-key">Оборудование</span>
          <span class="pass-subinfo-val">{{ object.boiler }}</span>
        </div>
        <div v-if="object.engineering && !object.boiler" class="pass-subinfo-row">
          <span class="pass-subinfo-key">Заметка</span>
          <span class="pass-subinfo-val">{{ object.engineering }}</span>
        </div>
      </div>
    </article>

    <!-- 4. Role-Based Contacts -->
    <article class="pass-card">
      <div class="pass-card-head">
        <div class="pass-card-label">
          <span v-if="icons.user" class="pass-label-icon" v-html="icons.user"></span>
          <span>Контакты объекта</span>
        </div>
        <button type="button" class="pass-tonal-btn is-sm" @click="openSheet('contact')">
          + Контакт
        </button>
      </div>

      <div v-if="contacts.length" class="pass-contacts-list">
        <div
          v-for="c in contacts"
          :key="c.id"
          class="pass-contact-row"
          @click="openSheet('contact', c)"
        >
          <div class="pass-avatar">{{ contactInitials(c.name) }}</div>
          <div class="pass-contact-info">
            <strong class="pass-contact-name">{{ c.name || c.role }}</strong>
            <span class="pass-contact-sub">{{ [c.role, c.phone].filter(Boolean).join(' · ') || 'Нет телефона' }}</span>
          </div>
          <div v-if="c.phone" class="pass-contact-actions" @click.stop>
            <button
              type="button"
              class="pass-round-icon is-tonal"
              aria-label="Позвонить"
              @click="callNumber(c.phone)"
              v-html="icons.phone"
            ></button>
            <button
              type="button"
              class="pass-round-icon"
              aria-label="Telegram"
              @click="openTelegram(c.phone)"
            >
              TG
            </button>
            <button
              type="button"
              class="pass-round-icon"
              aria-label="Копировать"
              @click="onCopy?.(c.phone, 'Телефон скопирован')"
              v-html="icons.copy"
            ></button>
          </div>
        </div>
      </div>
      <div v-else class="pass-empty-hint" @click="openSheet('contact')">
        Добавьте заказчика, прораба, дизайнера или охрану КПП
      </div>
    </article>

    <!-- 5. Timeline Progress, Description & Collapsible History -->
    <article class="pass-card">
      <div class="pass-timeline-tap" @click="openSheet('timeline')">
        <div class="pass-card-head">
          <div class="pass-card-label">
            <span v-if="icons.file" class="pass-label-icon" v-html="icons.file"></span>
            <span>Сроки и описание</span>
          </div>
          <span
            v-if="timelineProgress"
            class="pass-timeline-badge"
            :class="`is-${timelineProgress.tone}`"
          >
            {{ timelineProgress.badge }}
          </span>
          <span v-else class="pass-edit-link">Задать</span>
        </div>

        <div v-if="timelineProgress" class="pass-progress-block">
          <div class="pass-progress-track">
            <div
              class="pass-progress-fill"
              :class="`is-${timelineProgress.tone}`"
              :style="{ width: `${timelineProgress.percent}%` }"
            />
          </div>
          <div class="pass-progress-dates">
            <span>Старт: {{ timelineProgress.startLabel }}</span>
            <span>Сдача: {{ timelineProgress.dueLabel }}</span>
          </div>
        </div>

        <div class="pass-desc-preview" :class="{ 'is-empty': !object.description }">
          {{ object.description || 'Нажмите, чтобы добавить даты работ и комментарий по объекту' }}
        </div>
      </div>

      <div v-if="object.history?.length" class="pass-history-section">
        <button type="button" class="pass-history-toggle" @click="historyOpen = !historyOpen">
          <span>История изменений ({{ object.history.length }})</span>
          <span class="pass-history-chevron" :class="{ 'is-open': historyOpen }">▾</span>
        </button>

        <div v-if="historyOpen" class="pass-history-list">
          <div v-for="(item, idx) in object.history.slice(0, 12)" :key="item.id || idx" class="pass-history-item">
            <span class="pass-history-dot" :class="{ 'is-first': idx === 0 }"></span>
            <div class="pass-history-body">
              <div class="pass-history-text">{{ item.text }}</div>
              <div class="pass-history-time">{{ formatHistoryDate(item.at) }}</div>
            </div>
          </div>
        </div>
      </div>
    </article>

    <!-- MD3 Bottom Sheets -->
    <MdBottomSheet
      :open="activeSheet !== null"
      :title="sheetMeta.title"
      :subtitle="sheetMeta.subtitle"
      @close="closeSheet"
    >
      <p v-if="error" class="sheet-error" role="alert">{{ error }}</p>

      <!-- Sheet: Title & Cover -->
      <form v-if="activeSheet === 'title'" class="sheet-form" @submit.prevent="saveTitle">
        <label class="sheet-field">
          <span>Название объекта</span>
          <input v-model="titleDraft" class="sheet-input" maxlength="200" required />
        </label>
        <div v-if="uploadCover" class="sheet-cover-row">
          <button type="button" class="pass-tonal-btn" @click="coverInput?.click()">
            {{ coverUrl ? 'Сменить обложку' : 'Выбрать фото обложки' }}
          </button>
        </div>
        <div class="sheet-actions">
          <button type="button" class="sheet-btn-secondary" :disabled="saving" @click="closeSheet">Отмена</button>
          <button type="submit" class="sheet-btn-primary" :disabled="saving">Сохранить</button>
        </div>
      </form>

      <!-- Sheet: Access -->
      <form v-else-if="activeSheet === 'access'" class="sheet-form" @submit.prevent="saveAccess">
        <label class="sheet-field">
          <span>Адрес объекта</span>
          <input v-model="accessDraft.address" class="sheet-input" maxlength="500" placeholder="Город, улица, дом или КП" />
        </label>
        <label class="sheet-field">
          <span>Код домофона / КПП</span>
          <input v-model="accessDraft.accessCode" class="sheet-input is-mono" maxlength="200" placeholder="Например, *4820#" />
        </label>

        <div class="sheet-field">
          <span>Быстрые условия доступа</span>
          <div class="sheet-chips">
            <button
              v-for="preset in ACCESS_PRESETS"
              :key="preset"
              type="button"
              class="sheet-chip"
              :class="{ 'is-active': accessDraft.tags.includes(preset) }"
              @click="toggleAccessTag(preset)"
            >
              {{ preset }}
            </button>
          </div>
          <div v-if="accessDraft.tags.length" class="sheet-chips is-selected">
            <button
              v-for="tag in accessDraft.tags"
              :key="tag"
              type="button"
              class="sheet-chip is-active"
              @click="toggleAccessTag(tag)"
            >
              {{ tag }} ×
            </button>
          </div>
          <div class="sheet-add-inline">
            <input
              v-model="accessDraft.customTag"
              class="sheet-input"
              maxlength="120"
              placeholder="Свой тег (КПП №2, Участок 14…)"
              @keydown.enter.prevent="addCustomAccessTag"
            />
            <button type="button" class="pass-tonal-btn" @click="addCustomAccessTag">Добавить</button>
          </div>
        </div>

        <label class="sheet-field">
          <span>Дополнительная заметка по проезду</span>
          <textarea v-model="accessDraft.accessNote" class="sheet-input" rows="2" maxlength="500" placeholder="Где разгружаться, контакты охраны…"></textarea>
        </label>

        <div class="sheet-actions">
          <button type="button" class="sheet-btn-secondary" :disabled="saving" @click="closeSheet">Отмена</button>
          <button type="submit" class="sheet-btn-primary" :disabled="saving">Сохранить</button>
        </div>
      </form>

      <!-- Sheet: Engineering Specs -->
      <form v-else-if="activeSheet === 'specs'" class="sheet-form" @submit.prevent="saveSpecs">
        <div v-if="types?.length" class="sheet-field">
          <span>Тип объекта</span>
          <div class="sheet-chips">
            <button
              v-for="t in types"
              :key="t"
              type="button"
              class="sheet-chip"
              :class="{ 'is-active': specsDraft.type === t }"
              @click="specsDraft.type = specsDraft.type === t ? '' : t"
            >
              {{ t }}
            </button>
          </div>
        </div>

        <div class="sheet-field">
          <span>Системы в работе (1 тап)</span>
          <div class="sheet-chips">
            <button
              v-for="sys in SYSTEM_PRESETS"
              :key="sys"
              type="button"
              class="sheet-chip"
              :class="{ 'is-active': specsDraft.systems.includes(sys) }"
              @click="toggleSystem(sys)"
            >
              {{ sys }}
            </button>
          </div>
        </div>

        <div class="sheet-steppers">
          <div class="sheet-stepper-row">
            <span>Этажей</span>
            <div class="sheet-stepper-ctrl">
              <button type="button" class="stepper-btn" @click="stepSpec('floors', -1)">−</button>
              <strong class="stepper-val">{{ specsDraft.floors }}</strong>
              <button type="button" class="stepper-btn is-plus" @click="stepSpec('floors', 1)">+</button>
            </div>
          </div>
          <div class="sheet-stepper-row">
            <span>Санузлов</span>
            <div class="sheet-stepper-ctrl">
              <button type="button" class="stepper-btn" @click="stepSpec('baths', -1)">−</button>
              <strong class="stepper-val">{{ specsDraft.baths }}</strong>
              <button type="button" class="stepper-btn is-plus" @click="stepSpec('baths', 1)">+</button>
            </div>
          </div>
          <div class="sheet-stepper-row">
            <span>Водорозеток / точек</span>
            <div class="sheet-stepper-ctrl">
              <button type="button" class="stepper-btn" @click="stepSpec('points', -1)">−</button>
              <strong class="stepper-val">{{ specsDraft.points }}</strong>
              <button type="button" class="stepper-btn is-plus" @click="stepSpec('points', 1)">+</button>
            </div>
          </div>
        </div>

        <div class="sheet-grid-2">
          <label class="sheet-field">
            <span>Площадь, м²</span>
            <input v-model="specsDraft.area" type="number" min="0" max="100000000" step="any" class="sheet-input" placeholder="140" />
          </label>
          <label class="sheet-field">
            <span>Котёл / узлы</span>
            <input v-model="specsDraft.boiler" class="sheet-input" maxlength="200" placeholder="Baxi 24 кВт" />
          </label>
        </div>

        <div class="sheet-actions">
          <button type="button" class="sheet-btn-secondary" :disabled="saving" @click="closeSheet">Отмена</button>
          <button type="submit" class="sheet-btn-primary" :disabled="saving">Применить</button>
        </div>
      </form>

      <!-- Sheet: Contact -->
      <form v-else-if="activeSheet === 'contact'" class="sheet-form" @submit.prevent="saveContact">
        <div class="sheet-field">
          <span>Роль на объекте</span>
          <div class="sheet-chips">
            <button
              v-for="r in CONTACT_ROLES"
              :key="r"
              type="button"
              class="sheet-chip"
              :class="{ 'is-active': contactDraft.role === r }"
              @click="contactDraft.role = r"
            >
              {{ r }}
            </button>
          </div>
        </div>
        <label class="sheet-field">
          <span>Имя</span>
          <input v-model="contactDraft.name" class="sheet-input" maxlength="200" placeholder="Например, Алексей Петров" />
        </label>
        <label class="sheet-field">
          <span>Телефон</span>
          <input v-model="contactDraft.phone" type="tel" autocomplete="tel" class="sheet-input" maxlength="50" placeholder="+7 999 000-00-00" />
        </label>

        <div class="sheet-actions">
          <button
            v-if="contactDraft.editingId"
            type="button"
            class="sheet-btn-danger"
            :disabled="saving"
            @click="removeContact"
          >
            Удалить
          </button>
          <button v-else type="button" class="sheet-btn-secondary" :disabled="saving" @click="closeSheet">Отмена</button>
          <button type="submit" class="sheet-btn-primary" :disabled="saving">Сохранить</button>
        </div>
      </form>

      <!-- Sheet: Timeline & Description -->
      <form v-else-if="activeSheet === 'timeline'" class="sheet-form" @submit.prevent="saveTimeline">
        <div class="sheet-grid-2">
          <label class="sheet-field">
            <span>Дата старта</span>
            <input v-model="timelineDraft.startDate" type="date" class="sheet-input" />
          </label>
          <label class="sheet-field">
            <span>План сдачи</span>
            <input v-model="timelineDraft.dueDate" type="date" class="sheet-input" />
          </label>
        </div>
        <label class="sheet-field">
          <span>Комментарий / особенности объекта</span>
          <textarea v-model="timelineDraft.description" class="sheet-input" rows="4" maxlength="4000" placeholder="Скрытые коммуникации, требования заказчика…"></textarea>
        </label>
        <div class="sheet-actions">
          <button type="button" class="sheet-btn-secondary" :disabled="saving" @click="closeSheet">Отмена</button>
          <button type="submit" class="sheet-btn-primary" :disabled="saving">Сохранить</button>
        </div>
      </form>

      <!-- Sheet: Shareable Pass -->
      <div v-else-if="activeSheet === 'pass'" class="sheet-form">
        <pre class="sheet-pass-preview">{{ passText }}</pre>
        <div class="sheet-actions">
          <button type="button" class="sheet-btn-secondary" @click="onCopy?.(passText, 'Пропуск скопирован'); closeSheet()">
            Скопировать
          </button>
          <button type="button" class="sheet-btn-primary" @click="sharePass">
            Отправить
          </button>
        </div>
      </div>
    </MdBottomSheet>
  </section>
</template>

<style scoped>
.obj-passport-v2 {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 24px;
}

.pass-share-pill {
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
.pass-pill-icon :deep(.icon) {
  width: 15px;
  height: 15px;
}

.pass-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 20px;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  box-shadow: var(--shadow, 0 2px 10px rgba(27, 29, 24, 0.05));
  transition: transform 0.14s ease;
}
.pass-card-tap {
  cursor: pointer;
}
.pass-card-tap:active {
  transform: scale(0.985);
}

.pass-hero-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.pass-cover-btn {
  position: relative;
  width: 54px;
  height: 54px;
  min-height: 54px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 16px;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 16px;
  font-weight: 700;
}
.pass-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pass-cover-badge {
  position: absolute;
  right: 3px;
  bottom: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(20, 22, 18, 0.62);
  color: #ffffff;
}
.pass-cover-badge :deep(.icon) {
  width: 12px;
  height: 12px;
}
.pass-hero-text {
  min-width: 0;
  flex: 1;
}
.pass-hero-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.25;
  color: var(--md-sys-color-on-surface);
}
.pass-hero-sub {
  margin-top: 3px;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pass-edit-icon {
  flex: none;
  color: var(--md-sys-color-on-surface-variant);
  opacity: 0.7;
}
.pass-edit-icon :deep(.icon) {
  width: 17px;
  height: 17px;
}

.pass-segmented {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
}
.pass-seg-btn {
  min-height: 34px;
  padding: 6px 4px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--md-sys-color-on-surface-variant);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background-color 0.16s ease, color 0.16s ease;
}
.pass-seg-btn.is-active {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font-weight: 600;
}

.pass-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.pass-card-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface-variant);
}
.pass-label-icon :deep(.icon) {
  width: 15px;
  height: 15px;
}
.pass-head-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.pass-edit-link {
  font-size: 13px;
  font-weight: 500;
  color: var(--md-sys-color-primary);
}
.pass-text-action {
  min-height: 28px;
  padding: 2px 10px;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 12px;
  font-weight: 600;
}

.pass-address-line {
  font-size: 15px;
  font-weight: 500;
  line-height: 1.35;
  color: var(--md-sys-color-on-surface);
}
.pass-address-line.is-empty {
  font-size: 13px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant);
}

.pass-code-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--md-sys-color-surface-container-low);
}
.pass-code-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.pass-code-caption {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
}
.pass-code-value {
  margin-top: 2px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--md-sys-color-on-surface);
}

.pass-tonal-btn {
  min-height: 34px;
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 13px;
  font-weight: 600;
  flex: none;
}
.pass-tonal-btn.is-sm {
  min-height: 30px;
  padding: 4px 12px;
  font-size: 12px;
}

.pass-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pass-chip {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border-radius: 10px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 12px;
  font-weight: 500;
}
.pass-chip.is-active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}
.pass-note-line {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
  line-height: 1.4;
}
.pass-empty-hint {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
}

.pass-metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.pass-metric-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 4px;
  border-radius: 14px;
  background: var(--md-sys-color-surface-container-low);
  text-align: center;
}
.pass-metric-val {
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--md-sys-color-on-surface);
}
.pass-metric-lbl {
  margin-top: 2px;
  font-size: 11px;
  color: var(--md-sys-color-on-surface-variant);
}

.pass-subinfo-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--md-sys-color-surface-container-low);
}
.pass-subinfo-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}
.pass-subinfo-key {
  color: var(--md-sys-color-on-surface-variant);
  flex: none;
}
.pass-subinfo-val {
  font-weight: 500;
  color: var(--md-sys-color-on-surface);
  text-align: right;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pass-contacts-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pass-contact-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--md-sys-color-surface-container-low);
  cursor: pointer;
}
.pass-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  flex: none;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 13px;
  font-weight: 700;
}
.pass-contact-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}
.pass-contact-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pass-contact-sub {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pass-contact-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.pass-round-icon {
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 11px;
  font-weight: 700;
}
.pass-round-icon.is-tonal {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.pass-round-icon :deep(.icon) {
  width: 15px;
  height: 15px;
}

.pass-timeline-tap {
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: pointer;
}
.pass-timeline-badge {
  font-size: 12px;
  font-weight: 600;
  color: var(--md-sys-color-primary);
}
.pass-timeline-badge.is-warn {
  color: var(--md-sys-color-error);
}
.pass-progress-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pass-progress-track {
  height: 8px;
  border-radius: 999px;
  background: var(--md-sys-color-surface-container-low);
  overflow: hidden;
}
.pass-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--md-sys-color-primary);
  transition: width 0.25s ease;
}
.pass-progress-fill.is-warn {
  background: var(--md-sys-color-error);
}
.pass-progress-dates {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
}
.pass-desc-preview {
  font-size: 14px;
  line-height: 1.45;
  color: var(--md-sys-color-on-surface);
  white-space: pre-line;
}
.pass-desc-preview.is-empty {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
}

.pass-history-section {
  padding-top: 10px;
  border-top: 1px solid var(--md-sys-color-outline-variant, rgba(120, 125, 114, 0.16));
}
.pass-history-toggle {
  width: 100%;
  min-height: 32px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface);
}
.pass-history-chevron {
  transition: transform 0.2s ease;
  color: var(--md-sys-color-on-surface-variant);
}
.pass-history-chevron.is-open {
  transform: rotate(180deg);
}
.pass-history-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}
.pass-history-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.pass-history-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-top: 6px;
  flex: none;
  background: var(--md-sys-color-on-surface-variant);
  opacity: 0.45;
}
.pass-history-dot.is-first {
  background: var(--md-sys-color-primary);
  opacity: 1;
}
.pass-history-text {
  font-size: 13px;
  line-height: 1.35;
  color: var(--md-sys-color-on-surface);
}
.pass-history-time {
  font-size: 11px;
  color: var(--md-sys-color-on-surface-variant);
}

/* Bottom sheet inner styles */
.sheet-error {
  margin: 0 0 10px;
  padding: 8px 12px;
  border-radius: 12px;
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
  font-size: 13px;
}
.sheet-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.sheet-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
}
.sheet-input {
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
.sheet-input.is-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
  letter-spacing: 0.05em;
}
.sheet-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.sheet-chips.is-selected {
  margin-top: 2px;
}
.sheet-chip {
  min-height: 34px;
  padding: 6px 12px;
  border: 0;
  border-radius: 10px;
  background: var(--md-sys-color-surface-container-low);
  color: var(--md-sys-color-on-surface);
  font-size: 13px;
  font-weight: 500;
}
.sheet-chip.is-active {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-weight: 600;
}
.sheet-add-inline {
  display: flex;
  gap: 8px;
  align-items: center;
}
.sheet-steppers {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sheet-stepper-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--md-sys-color-surface-container-low);
  font-size: 14px;
  color: var(--md-sys-color-on-surface);
}
.sheet-stepper-ctrl {
  display: flex;
  align-items: center;
  gap: 12px;
}
.stepper-btn {
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--md-sys-color-surface-container-lowest, #ffffff);
  color: var(--md-sys-color-on-surface);
  font-size: 18px;
  font-weight: 600;
}
.stepper-btn.is-plus {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.stepper-val {
  min-width: 24px;
  text-align: center;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}
.sheet-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.sheet-cover-row {
  display: flex;
}
.sheet-pass-preview {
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
.sheet-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 4px;
}
.sheet-btn-primary,
.sheet-btn-secondary,
.sheet-btn-danger {
  min-height: 46px;
  padding: 10px 16px;
  border: 0;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
}
.sheet-btn-primary {
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
}
.sheet-btn-secondary {
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
}
.sheet-btn-danger {
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}
</style>
