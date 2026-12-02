import EstimateEditor from '../estimates/EstimateEditor.vue'
import EstimateList from '../estimates/EstimateList.vue'
import { createApp, h, nextTick, shallowRef } from 'vue'
import ObjectWorkspace from './ObjectWorkspace.vue'

export { createScreenRouter } from './router'
export { hasNativePhotoFiles, makeThumbnail, saveGalleryPhotos } from '../../services/gallery.js'

export function mountObjectWorkspace(target:Element, initial:InstanceType<typeof ObjectWorkspace>['$props']){
 const state=shallowRef(initial)
 let screen:{back?:()=>boolean}|null=null
 const app=createApp({setup:()=>()=>h(ObjectWorkspace,{...state.value,ref:(instance:unknown)=>{screen=instance as typeof screen}})})
 app.mount(target)
 return {update:(next:typeof initial)=>{state.value=next;return nextTick()},back:()=>screen?.back?.()??false,unmount:()=>app.unmount()}
}

export function mountEstimateList(target:Element,props:InstanceType<typeof EstimateList>['$props']){
 const app=createApp(EstimateList,{...props})
 app.mount(target)
 return ()=>app.unmount()
}

export function mountEstimateEditor(target:Element,initial:InstanceType<typeof EstimateEditor>['$props']){
 const state=shallowRef(initial)
 let screen:{back?:()=>boolean}|null=null
 const app=createApp({setup:()=>()=>h(EstimateEditor,{...state.value,ref:(instance:unknown)=>{screen=instance as typeof screen}})})
 app.mount(target)
 return {update:(next:typeof initial)=>{state.value=next;return nextTick()},back:()=>screen?.back?.()??false,unmount:()=>app.unmount()}
}
