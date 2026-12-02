import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as model from '../src/model.js';
import * as seed from '../src/seed.js';
import {estimatePrintHTML} from '../src/print.js';
import {demo} from './fixtures/estimate.mjs';

test('condition snapshots remain valid and appear in PDF',()=>{
 const estimate=demo();estimate.lines[0].conditionId='concrete-1';estimate.lines[0].conditionName='Бетон';estimate.lines[0].price=1000;
 const saved=JSON.parse(JSON.stringify(model.revision(estimate)));assert.ok(model.validRevision(saved));assert.equal(saved.data.lines[0].price,1000);assert.match(estimatePrintHTML(saved.data),/ — Бетон/);
 saved.data.lines[0].conditionName='x'.repeat(101);assert.equal(model.validRevision(saved),false);
});

test('catalog condition validation and selected snapshot are stable after editing catalog',async()=>{
 const source=(await readFile(new URL('../src/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/\nstart\(\);\s*$/,'');
 const context=vm.createContext({...model,...seed,defaultSections:model.sections,estimatePrintHTML,window:{SmetaAndroid:{isNative:()=>true},addEventListener(){}},document:{querySelector:()=>null},location:{hostname:'appassets.androidplatform.net'},crypto:globalThis.crypto,structuredClone,console});vm.runInContext(source,context);
 assert.equal(vm.runInContext('validConditions([{id:"c1",name:"Бетон",price:1000}])',context),true);
 assert.equal(vm.runInContext('validConditions([{id:"c1",name:"Бетон",price:-1}])',context),false);
 assert.equal(vm.runInContext('validConditions([{id:"c1",name:"Бетон",price:1},{id:"c2",name:" бетон ",price:2}])',context),false);
 const markup=vm.runInContext('conditionOverrides={"work-1":[{id:"c1",name:"Новый бетон",price:2000}]};conditionSelect({id:"line",catalogId:"work-1",name:"Работа",conditionId:"c1",conditionName:"Бетон",price:1000})',context);
 assert.match(markup,/Бетон/);assert.doesNotMatch(markup,/Новый бетон/);
});
