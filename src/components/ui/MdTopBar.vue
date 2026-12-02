<script setup lang="ts">
defineProps<{
  title: string
  backIcon: string
  badge?: string | number
}>()

defineEmits<{
  back: []
}>()
</script>

<template>
  <header class="md-topbar">
    <div class="md-topbar-left">
      <button type="button" class="round md-back-btn" aria-label="Назад" @click="$emit('back')" v-html="backIcon"></button>
      <span class="md-topbar-title">{{ title }}</span>
      <span v-if="badge !== undefined && badge !== ''" class="md-count-badge">{{ badge }}</span>
    </div>
    <div v-if="$slots.actions" class="md-topbar-actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.md-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 40px;
}
.md-topbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.md-topbar-title {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--md-sys-color-on-surface);
}
.md-topbar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.md-back-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  min-height: 40px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--md-sys-color-on-surface);
}
.md-back-btn :deep(.icon) {
  width: 22px;
  height: 22px;
}
.md-count-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container);
  color: var(--md-sys-color-on-secondary-container);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
