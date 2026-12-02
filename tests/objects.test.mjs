import { storeSnapshot } from '../src/services/local-storage.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import * as model from '../src/model.js';
import {catalog,catalogSearchTerms} from '../src/seed.js';
import {demo} from './fixtures/estimate.mjs';

test('objects are rendered, edited and persisted locally while linked estimate revisions remain intact', async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 const context=vm.createContext({...model,storeSnapshot,catalog,catalogSearchTerms,defaultSections:model.sections,estimatePrintHTML:()=>'',window:{SmetaAndroid:{isNative:()=>false},addEventListener(){},scrollTo(){},matchMedia:()=>({matches:false,addEventListener(){}})},document:{querySelector:()=>null,querySelectorAll:()=>[]},location:{hostname:'localhost'},crypto:globalThis.crypto,structuredClone,console});
 vm.runInContext(source,context);
 const example=demo(),r1=model.revision(example),r2=model.revision({...r1.data,title:'Latest estimate'},[r1.id]);
 let saved;const db={transaction(){return {objectStore(){return {put(value,key){assert.equal(key,'main');saved=structuredClone(value);}}},set oncomplete(fn){queueMicrotask(fn)},set onerror(_fn){}}}};
 context.__db=db;context.__revisions=[r1,r2];context.__objects=[{id:'object-1',title:'Дом',address:'Головино',customer:'Роман',customerPhone:'+7 900 111-22-33',type:'Частный дом',area:120,description:'Осмотрен',status:'В работе',createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-02T00:00:00.000Z',estimateIds:[example.id]}];
 vm.runInContext('db=__db;revs=__revisions;objects=__objects;objectSelected="object-1";page="objects";render=()=>{}',context);
 assert.equal(vm.runInContext('validObject(objects[0])',context),true);
 const run = code => vm.runInContext(code, context);
 for(const screen of ['info','photos','notes','estimates']){
  run(`openObjectScreen('${screen}')`);
  assert.equal(run('objectScreen'),screen);
  assert.equal(run('objectSelected'),'object-1');
  if(screen==='estimates'){
   run(`page='estimates';selected='${example.id}'`);
   assert.equal(run('window.smetaNativeBack()'),true);
   assert.equal(run('page'), 'objects');
   assert.equal(run('objectScreen'), 'estimates');
  }
  assert.equal(run('window.smetaNativeBack()'),true);
  assert.equal(run('objectScreen'), 'home');
  assert.equal(run('objectSelected'), 'object-1');
 }
 run('backFromObject()');
 assert.equal(run('objectSelected'),null);
 assert.equal(run('page'),'objects');
 run('objectSelected="object-1";openObjectScreen("info")');
 await vm.runInContext('updateObjectField("address","Москва, улица 1")',context);
 assert.equal(vm.runInContext('objects[0].address',context),'Москва, улица 1');assert.ok(saved.objects.some(o=>o.id==='object-1'&&o.address==='Москва, улица 1'));assert.equal(vm.runInContext('objects[0].history[0].text',context),'Изменено поле «Адрес»');assert.ok(saved.objects[0].history.length>=1);
 assert.equal(vm.runInContext('revs.length',context),2);assert.equal(vm.runInContext(`entities(revs).find(x=>x.data.id==='${example.id}').data.title`,context),'Latest estimate');
});
