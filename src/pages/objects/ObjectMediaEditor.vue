<script setup lang="ts">
import { ref } from 'vue'
const props=defineProps<{photo:boolean;title:string;body:string;category:string;choices:[string,string][];save:(data:{title:string;body:string;category:string})=>Promise<void>}>()
const title=ref(props.title), body=ref(props.body), category=ref(props.category), busy=ref(false)
async function submit(){
 if(busy.value) return
 busy.value=true
 try{ await props.save({title:title.value.trim(),body:body.value,category:category.value}) }
 finally{busy.value=false}
}
</script>

<template>
 <form id="media-edit" @submit.prevent="submit">
  <label>{{ photo ? 'Описание' : 'Название' }}<input v-model="title" :required="!photo"></label>
  <div v-if="photo">
   <span class="work-condition-label">Категория</span>
   <div class="work-condition-options" role="group" aria-label="Категория">
    <button v-for="[value,label] in choices" :key="value" type="button" class="work-condition-chip"
     :class="{selected:category===value}" :aria-pressed="category===value" @click="category=value">{{ label }}</button>
   </div>
  </div>
  <label v-else>Текст<textarea v-model="body" rows="8"></textarea></label>
  <div class="dialog-actions"><button type="submit" class="button primary" :disabled="busy">Сохранить</button></div>
 </form>
</template>
