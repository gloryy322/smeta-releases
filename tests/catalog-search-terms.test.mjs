import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import vm from 'node:vm';import * as model from '../src/model.js';import * as seed from '../src/seed.js';import {estimatePrintHTML} from '../src/print.js';
test('approved search terms find the correct built-in work even after renaming',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');const ctx=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},crypto:globalThis.crypto,structuredClone,console});vm.runInContext(source,ctx);
 assert.equal(vm.runInContext('catalogSearchMatches({id:"work-6",name:"Переименованная работа"},"КАНАШКА")',ctx),true);
 assert.equal(vm.runInContext('catalogSearchMatches({id:"work-14",name:"Коллектор"},"ГРЕБЕНКА")',ctx),true);
 assert.equal(vm.runInContext('catalogSearchMatches({id:"work-20",name:"Бойлер"},"бкн")',ctx),true);
 assert.equal(vm.runInContext('catalogSearchMatches({id:"work-0",name:"Точка"},"каналюга")',ctx),false);
 assert.equal(vm.runInContext('catalogSearchMatches({id:"custom-1",name:"Другая работа"},"канашка")',ctx),false);
});
