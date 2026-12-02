import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import vm from 'node:vm';import * as model from '../src/model.js';import * as seed from '../src/seed.js';import {estimatePrintHTML} from '../src/print.js';
test('new estimates retain their own copy of the preferred section order',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');const ctx=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},crypto:globalThis.crypto,structuredClone,console});vm.runInContext(source,ctx);
 assert.equal(vm.runInContext('validDefaultSectionOrder(["Отопление","Отопление"])',ctx),false);
 assert.equal(vm.runInContext('loadDefaultSectionOrder(undefined).length',ctx),0);
 assert.equal(vm.runInContext('loadDefaultSectionOrder(null).length',ctx),0);
 assert.equal(vm.runInContext('defaultSectionOrder=loadDefaultSectionOrder(undefined);orderedDefaultSections().length>0',ctx),true);
 assert.equal(vm.runInContext('defaultSectionOrder=["Отопление","Канализация"];orderedDefaultSections().slice(0,2).join("|")',ctx),'Отопление|Канализация');
 assert.equal(vm.runInContext('const savedOrder=orderedDefaultSections();defaultSectionOrder=["Водоснабжение"];savedOrder[0]',ctx),'Отопление');
});
