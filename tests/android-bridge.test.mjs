import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as model from '../src/model.js';
import * as seed from '../src/seed.js';
import {demo} from './fixtures/estimate.mjs';
import {estimatePrintHTML} from '../src/print.js';

test('Android uses local settings, native file export and native PDF bridge',async()=>{
 const calls=[];
 const window={SmetaAndroid:{isNative:()=>true,saveFile:(...args)=>calls.push(['file',...args]),printEstimate:(...args)=>calls.push(['pdf',...args])},addEventListener:()=>{},print:()=>{throw Error('Browser printing must not run on Android');}};
 const document={querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({className:'',innerHTML:''}),body:{append:()=>{}}};
 const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window,document,location:{hostname:'appassets.androidplatform.net'},crypto:globalThis.crypto,structuredClone});
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 vm.runInContext(source,context);
 assert.equal(vm.runInContext('nativeApp && localOnly',context),true);
 const settings=vm.runInContext('settingsView()',context);
 assert.ok(settings.includes('Данные на телефоне'));assert.ok(!settings.includes('PWA'));assert.ok(!settings.includes('Установить приложение'));
 // Tapping the saved-status label on an offline APK must not show a local-version toast.
 await vm.runInContext('sync(true)',context);
 vm.runInContext("download('backup-content','smeta-backup.json','application/json')",context);
 assert.deepEqual(calls[0],['file','backup-content','smeta-backup.json','application/json']);
 vm.runInContext('revs=[revision(demo())];selected=revs[0].entity;printEstimate();',context);
 assert.equal(calls[1][0],'pdf');assert.ok(calls[1][1].includes('print-section-heading'));assert.equal(calls[1][2],'Дом в Головино');
 const nativeEstimate=JSON.parse(calls[1][3]);assert.equal(nativeEstimate.lines.length,demo().lines.length);assert.ok(nativeEstimate.sectionOrder.includes('Котельная'));assert.equal(model.total(nativeEstimate),383750);
});

test('first launch starts empty and updating preserves saved estimates',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 const saved=demo(),existing={revs:[model.revision(saved)],pending:[]};
 for(const state of [null,existing]){
  let written=null;
  const context=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener:()=>{}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},navigator:{},structuredClone,crypto:globalThis.crypto,console,loadedState:state,recordSave:s=>{written=s;}});
  vm.runInContext(source,context);
  await vm.runInContext('openDB=async()=>({});readState=async()=>loadedState;saveState=async()=>recordSave({revs:[...revs],pending:[...pending]});render=()=>{};sync=async()=>{};start()',context);
  const actual=vm.runInContext('JSON.stringify(revs)',context);
  assert.equal(actual,JSON.stringify(state?.revs||[]));
  if(state===null){assert.deepEqual(JSON.parse(JSON.stringify(written)),{revs:[],pending:[]});}else assert.equal(written,null);
 }
});

test('appearance selection persists, rejects invalid options and exposes review status',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 let saved=null;const root={dataset:{},style:{setProperty(){}}};
 const context=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){},matchMedia:()=>({matches:true,addEventListener(){}})},document:{documentElement:root,querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto,record:x=>saved=x});
 vm.runInContext(source,context);vm.runInContext('saveState=async()=>record({...appearance});render=()=>{};',context);
 await vm.runInContext("changeAppearance('mode','dark')",context);assert.equal(saved.mode,'dark');assert.equal(root.dataset.theme,'dark');
 await vm.runInContext("changeAppearance('accent','violet')",context);assert.equal(saved.accent,'violet');
 await vm.runInContext("changeAppearance('mode','bad')",context);assert.equal(saved.mode,'dark');
 assert.ok(vm.runInContext('nativeSettingsView()',context).includes('data-theme-mode'));
 assert.ok(!vm.runInContext('listView()',context).includes('data-filter="Согласование"'));
});

test('deleted sections stay hidden, catalog works are retained and existing estimates keep their sections',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 const context=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto});
 vm.runInContext(source,context);
 const before=vm.runInContext('allCatalog().length',context);
 vm.runInContext("deletedSections=['Водоснабжение','Автоматика'];customSections=['Автоматика'];customCatalog=[{id:'custom-test',name:'Термостат',section:'Автоматика',unit:'шт.',price:100}];refreshSections()",context);
 assert.equal(vm.runInContext("sections.includes('Водоснабжение')||sections.includes('Автоматика')",context),false);
 assert.equal(vm.runInContext('allCatalog().length',context),before+1);
 assert.equal(vm.runInContext("allCatalog().find(x=>x.id==='custom-test').section",context),'Без раздела');
 vm.runInContext('refreshSections()',context);assert.equal(vm.runInContext("sections.includes('Автоматика')",context),false);
 assert.ok(model.estimateSections(demo(),[]).includes('Водоснабжение'));
});

test('launch overlay dismisses and unlocks app even if storage fails',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 let removed=false,unlocked=false;const tasks=[],splash={classList:{add(){}},setAttribute(){},remove(){removed=true;}},app={innerHTML:'',removeAttribute(name){unlocked=name==='inert';}};
 const context=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}})},document:{querySelector:s=>s==='#launch-screen'?splash:s==='#app'?app:null},location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto,setTimeout:fn=>tasks.push(fn),console:{error(){}}});
 vm.runInContext(source,context);await vm.runInContext('openDB=async()=>{throw Error("storage")};start()',context);
 assert.ok(app.innerHTML.includes('Не удалось открыть хранилище'));assert.equal(tasks.length,1);tasks.shift()();tasks.shift()();assert.ok(unlocked&&removed);
});

test('estimate renders separate work sections and persists newly added empty sections',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto});vm.runInContext(source,context);
 vm.runInContext('const example=demo();example.workSections=["Подготовительные работы"];revs=[revision(example)];selected=example.id;',context);
 const view=vm.runInContext('estimateEditorState(active())',context);
 assert.ok(view.sectionControlsHtml.includes('Добавить раздел монтажных работ'));
 assert.equal(view.sections.length,5);
 assert.ok(view.sections.some(section=>section.name==='Подготовительные работы'));
 const data=JSON.parse(vm.runInContext('JSON.stringify(active().data)',context));assert.ok(model.validRevision(model.revision(data)));assert.deepEqual(data.workSections,['Подготовительные работы']);
});

test('deleting an estimate section removes only its lines and leaves catalog unchanged',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');let committed=null;const nodes={'#dialog':{close(){}},'#cancel-estimate-section':{},'#delete-estimate-section':{}};
 const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:s=>nodes[s]},location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto,record:data=>committed=data});vm.runInContext(source,context);
 vm.runInContext('const example=demo();example.workSections=["Водоснабжение"];revs=[revision(example)];selected=example.id;showDialog=()=>{};commit=async data=>record(data);render=()=>{};scheduleSync=()=>{};toast=()=>{};deleteEstimateSectionDialog("Водоснабжение")',context);const count=vm.runInContext('allCatalog().length',context);await nodes['#delete-estimate-section'].onclick();assert.ok(committed.lines.every(x=>x.section!=='Водоснабжение'));assert.ok(committed.lines.some(x=>x.section==='Отопление'));assert.equal(committed.workSections.length,0);assert.equal(vm.runInContext('allCatalog().length',context),count);
});

test('sharing sends the current estimate and section order to the native PDF bridge',async()=>{
 const calls=[];const window={SmetaAndroid:{isNative:()=>true,shareEstimate:(...args)=>calls.push(args)},addEventListener(){}};
 const document={querySelector:()=>null,querySelectorAll:()=>[]};
 const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window,document,location:{hostname:'appassets.androidplatform.net'},crypto:globalThis.crypto,structuredClone});
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');vm.runInContext(source,context);
 vm.runInContext('revs=[revision(demo())];selected=revs[0].entity;shareEstimate();',context);
 assert.equal(calls.length,1);assert.equal(calls[0][0],'Дом в Головино');const data=JSON.parse(calls[0][1]);assert.equal(model.total(data),383750);assert.ok(data.sectionOrder.includes('Котельная'));assert.equal(data.lines.length,demo().lines.length);
});

test('unassigned category reflects active catalog entries and moving a work preserves estimates',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');const buttons=[{dataset:{moveWork:'Отопление'},disabled:false}],dialog={close(){}};let saved;
 const document={querySelector:s=>s==='#dialog'?dialog:null,querySelectorAll:s=>s==='[data-move-work]'?buttons:[]};
 const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document,location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto,record:s=>saved=JSON.parse(JSON.stringify(s))});
 vm.runInContext(source,context);vm.runInContext("showDialog=()=>{};render=()=>{};toast=()=>{};saveState=async()=>record({sectionOverrides});customCatalog=[{id:'custom-one',name:'Работа',section:'Без раздела',unit:'шт.',price:100}];revs=[revision(demo())];refreshSections()",context);
 assert.equal(vm.runInContext("sections.includes('Без раздела')",context),true);vm.runInContext("moveUnassignedDialog('custom-one')",context);await buttons[0].onclick();assert.equal(saved.sectionOverrides['custom-one'],'Отопление');assert.equal(vm.runInContext("allCatalog().find(x=>x.id==='custom-one').section",context),'Отопление');assert.equal(vm.runInContext("sections.includes('Без раздела')",context),false);assert.equal(vm.runInContext('revs[0].data.lines.length',context),demo().lines.length);
 vm.runInContext("sectionOverrides={};deletedCatalog.add('custom-one');refreshSections()",context);assert.equal(vm.runInContext("sections.includes('Без раздела')",context),false);
});

test('selected accent is included in saved and shared native PDF requests',async()=>{
 const calls=[];const window={SmetaAndroid:{isNative:()=>true,shareEstimate:(...x)=>calls.push(['share',...x]),printEstimate:(...x)=>calls.push(['save',...x])},addEventListener(){}};const document={querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({className:'',innerHTML:''}),body:{append(){}}};
 const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window,document,location:{hostname:'appassets.androidplatform.net'},crypto:globalThis.crypto,structuredClone});const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');vm.runInContext(source,context);vm.runInContext("appearance.accent='violet';revs=[revision(demo())];selected=revs[0].entity;shareEstimate();printEstimate()",context);assert.equal(JSON.parse(calls[0][2]).pdfAccentHue,270);assert.equal(JSON.parse(calls[1][3]).pdfAccentHue,270);
});

test('section collapse remains specific to an estimate and preserves totals and PDF content',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto});vm.runInContext(source,context);
 vm.runInContext('const e=demo();collapsedEstimateSections.set(e.id,new Set(["Водоснабжение"]))',context);const collapsed=vm.runInContext('estimateSectionState(e,"Водоснабжение")',context),other=vm.runInContext('estimateSectionState(e,"Канализация")',context);assert.equal(collapsed.collapsed,true);assert.ok(collapsed.sum.includes('77 750'));assert.equal(other.collapsed,false);assert.equal(vm.runInContext('total(e)',context),383750);assert.ok(vm.runInContext('estimatePrintHTML(e)',context).includes('Монтаж точки ГВС/ХВС'));
});

test('editor sections expose their works and recalculate quantity and price',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');const context=vm.createContext({...model,...seed,demo,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},structuredClone,crypto:globalThis.crypto});vm.runInContext(source,context);vm.runInContext('const e=demo();e.lines=[]',context);const empty=vm.runInContext('estimateSectionState(e,"Водоснабжение")',context);
 assert.equal(empty.lines.length,0);
 vm.runInContext('e.lines=demo().lines',context);
 const filled=vm.runInContext('estimateSectionState(e,"Водоснабжение")',context);
 assert.ok(filled.lines.some(line=>line.name==='Монтаж точки ГВС/ХВС'));
 const changed=vm.runInContext(`e.lines.find(line=>line.section==="Водоснабжение").qty=2;
 e.lines.find(line=>line.section==="Водоснабжение").price=1234;
 estimateSectionState(e,"Водоснабжение")`,context);
 assert.notEqual(changed.sum,filled.sum);
 assert.equal(changed.lines[0].sum,model.money(2468));
});
