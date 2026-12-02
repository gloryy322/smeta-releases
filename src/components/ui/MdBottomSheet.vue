<script setup lang="ts">
import { watch, onUnmounted } from 'vue'

const props = defineProps<{
  open: boolean
  title: string
  subtitle?: string
}>()

const emit = defineEmits<{
  close: []
}>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) {
    event.preventDefault()
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof document === 'undefined') return
    if (isOpen) {
      document.addEventListener('keydown', onKeydown)
      document.body.style.overflow = 'hidden'
    } else {
      document.removeEventListener('keydown', onKeydown)
      document.body.style.overflow = ''
    }
  },
  { immediate: true },
)

onUnmounted(() => {
  if (typeof document === 'undefined') return
  document.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="md-sheet-fade">
      <div v-if="open" class="md-sheet-root" role="dialog" aria-modal="true" :aria-label="title">
        <div class="md-sheet-scrim" @click="emit('close')" />
        <div class="md-sheet-panel" @click.stop>
          <div class="md-sheet-handle-wrap" @click="emit('close')">
            <div class="md-sheet-handle" />
          </div>
          <div class="md-sheet-header">
            <div class="md-sheet-titles">
              <h2 class="md-sheet-title">{{ title }}</h2>
              <p v-if="subtitle" class="md-sheet-subtitle">{{ subtitle }}</p>
            </div>
            <slot name="header-action" />
          </div>
          <div class="md-sheet-body">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.md-sheet-root {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  -webkit-tap-highlight-color: transparent;
}

.md-sheet-scrim {
  position: absolute;
  inset: 0;
  background: rgba(20, 22, 18, 0.44);
  backdrop-filter: blur(2px);
}

.md-sheet-panel {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  max-height: 86dvh;
  display: flex;
  flex-direction: column;
  border-radius: 26px 26px 0 0;
  background: var(--md-sys-color-surface-container-lowest, var(--md-sys-color-surface, #ffffff));
  color: var(--md-sys-color-on-surface);
  box-shadow: 0 -10px 34px rgba(0, 0, 0, 0.18);
  padding-bottom: max(16px, env(safe-area-inset-bottom));
}

.md-sheet-handle-wrap {
  display: flex;
  justify-content: center;
  padding: 10px 0 6px;
  cursor: pointer;
  flex: none;
}

.md-sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: 999px;
  background: var(--md-sys-color-outline-variant, rgba(120, 125, 114, 0.35));
}

.md-sheet-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 20px 12px;
  flex: none;
}

.md-sheet-titles {
  min-width: 0;
}

.md-sheet-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.25;
}

.md-sheet-subtitle {
  margin: 3px 0 0;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant);
  line-height: 1.35;
}

.md-sheet-body {
  overflow-y: auto;
  padding: 0 20px 8px;
  overscroll-behavior: contain;
}

.md-sheet-fade-enter-active,
.md-sheet-fade-leave-active {
  transition: opacity 0.22s ease;
}

.md-sheet-fade-enter-active .md-sheet-panel,
.md-sheet-fade-leave-active .md-sheet-panel {
  transition: transform 0.26s cubic-bezier(0.2, 0.85, 0.25, 1);
}

.md-sheet-fade-enter-from,
.md-sheet-fade-leave-to {
  opacity: 0;
}

.md-sheet-fade-enter-from .md-sheet-panel,
.md-sheet-fade-leave-to .md-sheet-panel {
  transform: translateY(100%);
}
</style>
