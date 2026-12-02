<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import ObjectList from './ObjectList.vue'
import ObjectHome from './ObjectHome.vue'
import ObjectInfo from './ObjectInfo.vue'
import ObjectNotes from './ObjectNotes.vue'
import ObjectEstimates from './ObjectEstimates.vue'
import ObjectGallery from './ObjectGallery.vue'

const props=defineProps<{screen:string;objectId?:string;config:Record<string,any>;leave:()=>void;backIcon:string}>()
const screenRef=ref<{back?:()=>boolean}>()
const notes=shallowRef<any[]>(), notesError=ref(false)
const screens:Record<string,any>={list:ObjectList,info:ObjectInfo,notes:ObjectNotes,photos:ObjectGallery,estimates:ObjectEstimates}
watch(()=>[props.screen,props.objectId],async(_,__,onCleanup)=>{
 let current=true
 onCleanup(()=>{current=false})
 notes.value=undefined;notesError.value=false
 if(props.screen!=='notes')return
 try{
  const data=await props.config.notes.load()
  if(current)notes.value=data
 }catch{if(current)notesError.value=true}
},{immediate:true})
function back(){return screenRef.value?.back?.()??false}
defineExpose({back})
</script>

<template>
 <div v-if="objectId" id="object-detail-route">
  <div v-if="screen==='estimates'||(screen==='notes'&&!notes)" class="object-detail-toolbar">
   <button type="button" class="round" aria-label="Назад" @click="leave" v-html="backIcon"></button>
   <span>{{screen==='notes'?'Заметки':'Сметы'}}</span>
  </div>
  <p v-if="screen==='notes'&&notesError" role="alert">Не удалось открыть заметки</p>
  <component v-if="screen!=='home'&&(screen!=='notes'||notes)" :is="screens[screen]" :key="objectId+':'+screen"
   ref="screenRef" v-bind="screen==='notes'?{...config.notes,notes}:config[screen]" />
 </div>
 <div v-if="objectId" id="object-home-component" :key="objectId" :hidden="screen!=='home'">
  <ObjectHome v-bind="config.home" :active="screen==='home'" :leave="leave" :back-icon="backIcon" />
 </div>
 <ObjectList v-else ref="screenRef" v-bind="config.list" />
</template>
