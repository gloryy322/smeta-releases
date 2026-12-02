<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
const props=defineProps<{
  photos:{id:string;title:string;category:string;date:string}[]
  loadPreview:(index:number)=>Promise<string>
  total:number
  filter:string
  page:number
  pageCount:number
  icons:{photo:string;chevron:string;edit:string;trash:string}
}>()
defineEmits<{ filter:[]; page:[page:number]; view:[index:number]; edit:[index:number]; remove:[index:number]; importFiles:[event:Event] }>()
const files=ref<HTMLInputElement>()
const camera=ref<HTMLInputElement>()
const previews=ref<string[]>([])
let active=true
onUnmounted(()=>{active=false})
onMounted(async ()=>{
  for(let index=0;active && index<props.photos.length;index++){
    try{
      const url=await props.loadPreview(index)
      if(active) previews.value[index]=url
    }catch{ /* The original remains available in the viewer. */ }
  }
})
</script>

<template>
  <section class="panel" id="object-photos">
    <h2>Фотографии <small>{{ total }}</small></h2>
    <div class="object-media-actions">
      <button type="button" class="button tonal" @click="files?.click()">Добавить фотографию</button>
      <button type="button" class="button outline" @click="camera?.click()">Камера</button>
      <input ref="files" hidden type="file" accept="image/*" multiple @change="$emit('importFiles',$event)">
      <input ref="camera" hidden type="file" accept="image/*" capture="environment" @change="$emit('importFiles',$event)">
    </div>
    <button type="button" class="button photo-category-trigger" aria-haspopup="dialog" @click="$emit('filter')">
      <i v-html="icons.photo"></i><span>{{ filter }}</span><i v-html="icons.chevron"></i>
    </button>
    <div class="object-photo-grid">
      <article v-for="(photo,index) in photos" :key="photo.id">
        <button type="button" :aria-label="photo.title" @click="$emit('view',index)"><img v-if="previews[index]" loading="lazy" decoding="async" :src="previews[index]" :alt="photo.title"><span v-else class="object-photo-placeholder" v-html="icons.photo"></span></button>
        <p>{{ photo.title }}</p>
        <div class="photo-tile-meta"><span class="photo-category-badge">{{ photo.category }}</span><small>{{ photo.date }}</small></div>
        <div class="object-media-item-actions">
          <button type="button" class="line-edit-icon" aria-label="Изменить фото" v-html="icons.edit" @click="$emit('edit',index)"></button>
          <button type="button" class="round card-delete" aria-label="Удалить фото" v-html="icons.trash" @click="$emit('remove',index)"></button>
        </div>
      </article>
    </div>
    <nav v-if="pageCount>1" class="photo-pagination" aria-label="Страницы фотографий">
      <button type="button" class="button outline" :disabled="page===0" @click="$emit('page',page-1)">Назад</button>
      <span>{{ page+1 }} / {{ pageCount }}</span>
      <button type="button" class="button outline" :disabled="page===pageCount-1" @click="$emit('page',page+1)">Далее</button>
    </nav>
  </section>
</template>
