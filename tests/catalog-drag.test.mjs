import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
test('touch drag retains capture when original handle is hidden and saves new order',async()=>{
 const source=await readFile(new URL('../src/app.js',import.meta.url),'utf8');
 const handles=[],rows=[];let capture=null,saved=null;
 const cls={add(){},remove(){}};
 const list={querySelector:()=>null,querySelectorAll:s=>s==='.catalog-drag-handle'?handles:rows,getBoundingClientRect:()=>({left:0,right:400,top:0}),setPointerCapture:id=>{capture=id;},hasPointerCapture:id=>capture===id,releasePointerCapture:()=>{capture=null;},insertBefore(row,before){rows.splice(rows.indexOf(row),1);rows.splice(before?rows.indexOf(before):rows.length,0,row);}};
 for(let i=0;i<3;i++){
  const row={dataset:{catalogId:'work-'+i},offsetHeight:100,classList:cls,get offsetTop(){return rows.indexOf(row)*110;},get nextElementSibling(){return rows[rows.indexOf(row)+1]||null;},getBoundingClientRect:()=>({left:0,top:row.offsetTop,width:400,height:100}),cloneNode:()=>({removeAttribute(){},classList:cls,setAttribute(){},style:{},remove(){}})};
  rows.push(row);handles.push({closest:()=>row,focus(){}});
 }
 const document={querySelector:s=>s==='.catalog-list'?list:null,body:{append(){},classList:cls},addEventListener(){},removeEventListener(){}};
 const context=vm.createContext({document,$:s=>document.querySelector(s),window:{matchMedia:()=>({matches:true}),innerHeight:900},requestAnimationFrame:()=>1,cancelAnimationFrame(){},savingCatalogOrder:false,saveCatalogOrder:async ids=>{saved=ids;}});
 vm.runInContext(source.slice(source.indexOf('function bindCatalogDrag()'),source.indexOf('function validCatalogId')),context);
 vm.runInContext('bindCatalogDrag()',context);
 handles[0].onpointerdown({button:0,pointerId:7,clientX:25,clientY:50,preventDefault(){}});
 assert.equal(capture,7);
 document.onpointermove({pointerId:7,clientX:25,clientY:280});
 assert.deepEqual(rows.map(r=>r.dataset.catalogId),['work-1','work-2','work-0']);
 assert.equal(capture,7);assert.equal(handles[0].onlostpointercapture,undefined);
 await document.onpointerup();
 assert.equal(capture,null);assert.deepEqual(Array.from(saved),['work-1','work-2','work-0']);
});
