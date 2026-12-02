<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'

type Card = {
  id: string
  title: string
  customer: string
  phone: string
  address: string
  conflict: boolean
  tags: string[]
  date: string
  total: string
}

const props = defineProps<{
  cards: Card[]
  initialQuery: string
  localOnly: boolean
  icons: Record<string, string>
  matches: (text: string, query: string) => boolean
  change: (query: string) => void
  open: (id: string, section?: string) => void
  remove: (id: string) => void
  create: () => void
  sort: () => void
  drag: (list: HTMLElement) => () => void
  notify?: (message: string) => void
}>()

const query = ref(props.initialQuery)
const grid = ref<HTMLElement>()
const editing = ref(false)

const visible = computed(() =>
  props.cards.filter(c => props.matches([c.title, c.customer, c.phone, c.address].join(' '), query.value))
)

watch(query, value => props.change(value), { flush: 'sync' })
watch([grid, visible], ([element], _, cleanup) => {
  if (element) cleanup(props.drag(element))
}, { flush: 'post' })

function dismissEditing(event: PointerEvent) {
  if (!editing.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('[data-estimate-edit-toggle], .section-delete-cross')) return
  editing.value = false
}

watch(editing, active => {
  if (active) document.addEventListener('pointerdown', dismissEditing, true)
  else document.removeEventListener('pointerdown', dismissEditing, true)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', dismissEditing, true)
})

function handleCardClick(id: string) {
  if (editing.value) {
    editing.value = false
    return
  }
  props.open(id)
}

function openSection(id: string, sectionName: string) {
  if (editing.value) {
    editing.value = false
    return
  }
  props.open(id, sectionName)
}

async function copyPhone(phone: string) {
  if (editing.value) {
    editing.value = false
    return
  }
  if (!phone) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(phone)
    } else {
      throw new Error('no-clipboard')
    }
  } catch {
    const ta = document.createElement('textarea')
    ta.value = phone
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.append(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
  props.notify?.('Телефон скопирован')
}
</script>

<template>
  <div class="heading estimate-list-heading">
    <div>
      <p class="eyebrow">Порядок в каждом проекте</p>
      <h1>Мои сметы</h1>
    </div>
    <span v-if="cards.length" class="estimate-count-badge">{{ cards.length }}</span>
  </div>

  <div class="toolbar estimate-toolbar">
    <div class="search">
      <span v-html="icons.search"></span>
      <input v-model="query" aria-label="Найти смету" placeholder="Найти объект или заказчика">
    </div>
    <button
      class="estimate-sort-button"
      aria-label="Сортировка смет"
      title="Сортировка смет"
      @click="sort"
      v-html="icons.sort"
    ></button>
    <button
      v-if="cards.length"
      type="button"
      class="estimate-sort-button estimate-edit-toggle"
      data-estimate-edit-toggle
      aria-label="Удалить сметы"
      title="Удалить сметы"
      :aria-pressed="editing"
      @click="editing = !editing"
      v-html="icons.trash"
    ></button>
  </div>

  <TransitionGroup ref="grid" tag="div" name="estimate-list-move" class="cards estimate-cards-compact">
    <article
      v-for="(card, index) in visible"
      :key="card.id"
      class="estimate-card estimate-card-compact"
      :style="{ '--stagger': Math.min(index, 8) }"
      :data-estimate-id="card.id"
      title="Перетащите карточку, чтобы изменить порядок"
    >
      <div
        class="estimate-card-body"
        role="button"
        tabindex="0"
        @click="handleCardClick(card.id)"
        @keydown.enter.prevent="handleCardClick(card.id)"
        @keydown.space.prevent="handleCardClick(card.id)"
      >
        <div class="estimate-card-head">
          <div class="estimate-card-head-row">
            <span class="estimate-card-title">{{ card.title }}</span>
            <span class="estimate-card-date">{{ card.date }}</span>
          </div>
          <div class="estimate-card-meta">
            <span>{{ card.customer || 'Заказчик не указан' }}</span>
            <template v-if="card.phone">
              <span class="estimate-card-sep"> · </span>
              <button
                type="button"
                class="estimate-card-phone"
                :aria-label="'Скопировать телефон ' + card.phone"
                title="Скопировать телефон"
                @click.stop="copyPhone(card.phone)"
                @keydown.enter.stop
                @keydown.space.stop
              >{{ card.phone }}</button>
            </template>
          </div>
        </div>

        <div v-if="card.tags.length || card.conflict" class="tags">
          <button
            v-for="tag in card.tags.slice(0, 3)"
            :key="tag"
            type="button"
            class="tag estimate-tag-btn"
            :title="'Открыть раздел ' + tag"
            @click.stop="openSection(card.id, tag)"
            @keydown.enter.stop
            @keydown.space.stop
          >{{ tag }}</button>
          <span v-if="card.tags.length > 3" class="tag">+{{ card.tags.length - 3 }}</span>
          <span v-if="card.conflict" class="badge card-conflict">2 версии</span>
        </div>

        <div class="estimate-card-summary-bar">
          <span class="estimate-card-summary-label">Итого по смете</span>
          <span class="estimate-card-summary-right">
            <strong class="estimate-card-summary-total">{{ card.total }}</strong>
            <svg class="estimate-card-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </div>
      </div>

      <Transition name="delete-cross">
        <button
          v-if="editing"
          type="button"
          class="section-delete-cross"
          :aria-label="'Удалить смету ' + card.title"
          title="Удалить смету"
          @click.stop="remove(card.id)"
        >
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </Transition>
    </article>

    <p v-if="!visible.length && cards.length" key="empty-search" class="empty">По вашему запросу сметы не найдены.</p>
    <button v-if="!cards.length" key="empty-create" class="new-card" @click="create">
      <span class="round">
        <svg class="blueprint-svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="7" width="30" height="34" rx="5"/>
          <path d="M15 16h18M15 23h11M15 30h8" stroke-dasharray="2.5 2.5"/>
          <circle cx="33" cy="31" r="6" fill="var(--md-sys-color-primary-container)"/>
          <path d="M33 28.5v5M30.5 31h5"/>
        </svg>
      </span>
      <strong>Новый объект</strong>
      <span class="small">Составьте смету за несколько минут</span>
    </button>
  </TransitionGroup>

  <button
    v-if="cards.length"
    type="button"
    class="estimate-list-fab"
    aria-label="Новая смета"
    @click="create"
  >
    <span v-html="icons.plus"></span>
    <span>Новая смета</span>
  </button>

  <div class="hint">
    <span v-html="icons.leaf"></span>
    <span><strong>Можно работать без интернета.</strong> Изменения сохраняются на этом устройстве. {{ localOnly ? 'Облако пока не подключено.' : 'Отправим их в облако при подключении.' }}</span>
  </div>
</template>
