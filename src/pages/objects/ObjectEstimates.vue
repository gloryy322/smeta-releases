<script setup lang="ts">
defineProps<{
  estimates:{id:string;title:string;subtitle:string;total:string;conflict:boolean}[]
  icons:{file:string;plus:string;arrow:string;close:string}
}>()
defineEmits<{ attach:[]; create:[]; open:[id:string]; unlink:[id:string] }>()
</script>

<template>
  <section class="panel object-estimates-panel">
    <div class="object-section-heading">
      <div><p class="eyebrow">Связанные документы</p><h2>Сметы</h2></div>
      <div class="object-section-actions">
        <button type="button" class="button outline" @click="$emit('attach')"><i v-html="icons.file"></i>Прикрепить смету</button>
        <button type="button" class="button primary" @click="$emit('create')"><i v-html="icons.plus"></i>Новая смета</button>
      </div>
    </div>
    <div v-if="estimates.length" class="object-linked-estimates">
      <article v-for="estimate in estimates" :key="estimate.id" class="object-linked-estimate">
        <button type="button" class="object-linked-open" @click="$emit('open',estimate.id)">
          <span><strong>{{ estimate.title }}</strong><small>{{ estimate.subtitle }}</small></span>
          <b>{{ estimate.total }}</b><span class="linked-arrow" v-html="icons.arrow"></span>
        </button>
        <button type="button" class="object-unlink" @click="$emit('unlink',estimate.id)" aria-label="Отвязать смету" v-html="icons.close"></button>
        <span v-if="estimate.conflict" class="badge">Есть несколько версий</span>
      </article>
    </div>
    <div v-else class="object-estimates-empty">
      <p>К объекту пока не привязаны сметы.</p><p class="small">Прикрепите сохранённую смету или создайте новую здесь.</p>
    </div>
  </section>
</template>
