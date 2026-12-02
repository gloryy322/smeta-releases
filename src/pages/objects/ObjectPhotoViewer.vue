<script setup lang="ts">
import { ref } from 'vue'
const props=defineProps<{
 url:string;title:string;date:string;category:string;choices:[string,string][];
 index:number;count:number;photoIcon:string;chevronIcon:string;
 saveCategory:(category:string)=>Promise<boolean>
}>()
const emit=defineEmits<{navigate:[index:number]}>()
const category=ref(props.category), expanded=ref(false), busy=ref(false)
let start=0
function navigate(index:number){
 if(!busy.value && index>=0 && index<props.count) emit('navigate',index)
}
function swipe(event:TouchEvent){
 const touch=event.changedTouches[0]
 if(touch && Math.abs(touch.clientX-start)>45) navigate(props.index+(touch.clientX<start?1:-1))
}
async function select(value:string){
 if(busy.value) return
 busy.value=true
 try{
  if(category.value===value || await props.saveCategory(value)){
   category.value=value
   expanded.value=false
  }
 } finally { busy.value=false }
}
</script>

<template>
 <img class="object-photo-full" :src="url" :alt="title||'Фотография'" @touchstart="start=$event.touches[0]?.clientX ?? 0" @touchend="swipe">
 <p v-if="title">{{ title }}</p><p class="small">{{ date }}</p>
 <div class="photo-viewer-category">
  <button type="button" class="button photo-category-trigger" :aria-expanded="expanded" @click="expanded=!expanded">
   <i v-html="photoIcon"></i><span>{{ category||'Без категории' }}</span><i v-html="chevronIcon"></i>
  </button>
  <div v-if="expanded" class="work-condition-options" role="group" aria-label="Категория">
   <button v-for="[value,label] in choices" :key="value" type="button" class="work-condition-chip"
    :class="{selected:category===value}" :aria-pressed="category===value" :disabled="busy" @click="select(value)">{{ label }}</button>
  </div>
 </div>
 <div class="dialog-actions">
  <button type="button" class="button outline" aria-label="Предыдущее фото" :disabled="busy||index===0" @click="navigate(index-1)">←</button>
  <span>{{ index+1 }} / {{ count }}</span>
  <button type="button" class="button outline" aria-label="Следующее фото" :disabled="busy||index===count-1" @click="navigate(index+1)">→</button>
 </div>
</template>
