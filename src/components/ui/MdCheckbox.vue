<script setup lang="ts">
defineProps<{
  checked: boolean
  disabled?: boolean
  label?: string
  ariaLabel?: string
}>()

defineEmits<{
  toggle: [checked: boolean]
}>()
</script>

<template>
  <label class="md-check-row">
    <input
      class="md-native-check"
      type="checkbox"
      :checked="checked"
      :disabled="disabled"
      :aria-label="ariaLabel || label"
      @change="$emit('toggle', ($event.target as HTMLInputElement).checked)"
    >
    <span class="md-check-circle" :class="{ 'is-checked': checked }" aria-hidden="true">
      <svg v-if="checked" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 8.5 6.5 11.5 12.5 5" />
      </svg>
    </span>
    <span v-if="label !== undefined" class="md-check-text" :class="{ 'is-done': checked }">{{ label }}</span>
  </label>
</template>

<style scoped>
.md-check-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 30px;
  cursor: pointer;
  position: relative;
}
.md-native-check {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  pointer-events: none;
}
.md-check-circle {
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: 50%;
  border: 1.5px solid var(--md-sys-color-outline);
  display: grid;
  place-items: center;
  color: var(--md-sys-color-on-primary);
  transition: background-color 140ms ease, border-color 140ms ease, transform 110ms ease;
}
.md-check-circle.is-checked {
  background: var(--md-sys-color-primary);
  border-color: var(--md-sys-color-primary);
}
.md-check-circle svg {
  width: 12px;
  height: 12px;
}
.md-check-text {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.35;
  color: var(--md-sys-color-on-surface);
}
.md-check-text.is-done {
  text-decoration: line-through;
  opacity: 0.5;
}
</style>
