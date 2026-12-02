import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import vm from 'node:vm';import * as model from '../src/model.js';import * as seed from '../src/seed.js';import {estimatePrintHTML} from '../src/print.js';
test('custom units validate and existing estimate units remain selectable',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');const ctx=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},crypto:globalThis.crypto,structuredClone,console});vm.runInContext(source,ctx);
 assert.equal(vm.runInContext('validCustomUnits(["точка","узел"])',ctx),true);assert.equal(vm.runInContext('validCustomUnits(["шт."])',ctx),false);assert.equal(vm.runInContext('validCustomUnits(["точка","ТОЧКА"])',ctx),false);
 assert.equal(vm.runInContext('customUnits=["узел"];availableUnits("точка").includes("точка")',ctx),true);
});
