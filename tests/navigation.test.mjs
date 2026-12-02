import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
test('bottom navigation retains capture through consecutive tab changes in one gesture',async()=>{
 const src=await readFile(new URL('../src/app.js',import.meta.url),'utf8');let captured=null,target=null;const visits=[];
 const buttons=['home','estimates','catalog','settings'].map(page=>({dataset:{page},classList:{toggle(){}},setAttribute(){},closest(){return this;}}));
 const nav={children:[{}],dataset:{},querySelectorAll:()=>buttons,setPointerCapture:id=>captured=id,hasPointerCapture:id=>captured===id,releasePointerCapture:()=>captured=null};
 const ctx=vm.createContext({positionBottomIndicator(){},$:()=>nav,page:'home',document:{elementFromPoint:()=>target},navigatePage:next=>{visits.push(next);vm.runInContext('ensureBottomNav()',ctx);}});
 vm.runInContext(src.slice(src.indexOf('function ensureBottomNav()'),src.indexOf('function navItem(')),ctx);vm.runInContext('ensureBottomNav()',ctx);
 const event={pointerId:3,pointerType:'touch',button:0,clientX:0,clientY:0,preventDefault(){}};target=buttons[0];nav.onpointerdown(event);assert.equal(captured,3);
 for(target of buttons.slice(1)){nav.onpointermove(event);assert.equal(captured,3);}
 nav.onpointerup(event);assert.equal(captured,null);assert.deepEqual(visits.slice(0,4),['home','estimates','catalog','settings']);
});
