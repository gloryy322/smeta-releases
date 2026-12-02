import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validRevision,revision,estimateSections,total,approximateNote} from '../src/model.js';
import {estimatePrintHTML} from '../src/print.js';
import {demo} from './fixtures/estimate.mjs';

test('custom section and approximate flag survive revision and backup roundtrip',()=>{
 const estimate=demo();estimate.lines.push({id:'automation-1',section:'Автоматика',name:'Монтаж термостата',unit:'шт.',qty:3,price:1500,approximate:true});
 const stored=JSON.parse(JSON.stringify(revision(estimate)));
 assert.ok(validRevision(stored));assert.ok(estimateSections(stored.data).includes('Автоматика'));
 assert.equal(total(stored.data),388250);assert.equal(stored.data.lines.at(-1).approximate,true);
 stored.data.lines.at(-1).approximate='false';assert.equal(validRevision(stored),false);
});
test('printed estimate includes custom-section amounts, per-line stars and exact explanation',()=>{
 const estimate=demo();estimate.lines=[{id:'custom-1',section:'Автоматика',name:'Монтаж <термостата>',unit:'шт.',qty:3,price:1500,approximate:true},{id:'custom-2',section:'Отопление',name:'Работа с точным объёмом',unit:'шт.',qty:2,price:500}];
 const html=estimatePrintHTML(estimate);
 assert.ok(html.includes(' Автоматика</h2>'));assert.ok(html.includes('Монтаж &lt;термостата&gt; <strong>**</strong>'));
 assert.equal(html.split(approximateNote).length-1,1);assert.ok(html.includes('<td>Работа с точным объёмом</td>'));
 assert.ok(html.includes('5 500'));assert.ok(html.includes('4 500'));
 estimate.lines[0].approximate=false;assert.ok(!estimatePrintHTML(estimate).includes(approximateNote));
});
test('each printed block has its own heading, numbering restarted at one and subtotal',()=>{
 const estimate=demo();
 const html=estimatePrintHTML(estimate);
 const blocks=[...html.matchAll(/<section class="print-section"[\s\S]*?<\/section>/g)].map(x=>x[0]);
 assert.equal(blocks.length,4);
 blocks.forEach((block,i)=>{
  assert.ok(block.includes(`<span class="print-section-number">${i+1}.</span>`));
  const positions=[...block.matchAll(/<td class="print-position-number">(\d+)<\/td>/g)].map(x=>Number(x[1]));
  assert.deepEqual(positions,Array.from({length:positions.length},(_,j)=>j+1));
  assert.ok(block.includes('print-section-subtotal'));
  assert.ok(block.indexOf('<h2>')<block.indexOf('</thead>'));
 });
 assert.equal(blocks.reduce((n,b)=>n+(b.match(/class="print-work-row"/g)||[]).length,0),estimate.lines.length);
});

test('work comments survive backup and appear safely in printed estimates',()=>{
 const estimate=demo();estimate.lines[0].comment='Высота монтажа более 3 метров\nДоступ <ограничен>';const saved=JSON.parse(JSON.stringify(revision(estimate)));assert.ok(validRevision(saved));assert.equal(saved.data.lines[0].comment,estimate.lines[0].comment);const html=estimatePrintHTML(saved.data);assert.ok(html.includes('Высота монтажа более 3 метров'));assert.ok(html.includes('Доступ &lt;ограничен&gt;'));assert.ok(html.includes('print-work-comment'));assert.equal(total(saved.data),383750);saved.data.lines[0].comment='x'.repeat(2001);assert.equal(validRevision(saved),false);
});

test('additional works remain separate and are identified in PDF and backups',()=>{
 const original=demo(),extra={...structuredClone(original),id:'extra-1',parentEstimateId:original.id,lines:[{id:'extra-work',section:'Водоснабжение',name:'Дополнительный кран',unit:'шт.',qty:2,price:1500}]};
 const before=total(original),saved=JSON.parse(JSON.stringify(revision(extra)));assert.ok(validRevision(saved));assert.equal(saved.data.parentEstimateId,original.id);assert.equal(total(saved.data),3000);assert.equal(total(original),before);
 const html=estimatePrintHTML(saved.data);assert.ok(html.includes('<h1>Дополнительные работы</h1>'));assert.ok(html.includes('Дополнительный кран'));assert.ok(!html.includes('Смета на выполнение работ'));
});

test('manual section order survives backup and controls PDF order',()=>{
 const estimate=demo();estimate.sectionOrder=['Канализация','Водоснабжение','Отопление','Котельная'];
 const saved=JSON.parse(JSON.stringify(revision(estimate)));assert.ok(validRevision(saved));
 const used=estimateSections(saved.data).filter(s=>saved.data.lines.some(x=>x.section===s));assert.deepEqual(used.slice(0,2),['Канализация','Водоснабжение']);
 const html=estimatePrintHTML(saved.data);assert.ok(html.indexOf(' Канализация</h2>')<html.indexOf(' Водоснабжение</h2>'));
 saved.data.sectionOrder=['Канализация','Канализация'];assert.equal(validRevision(saved),false);
});

test('PDF hides an empty address and separates section bands',()=>{
 const estimate=demo();estimate.address='   ';const html=estimatePrintHTML(estimate);
 assert.ok(!html.includes('class="print-address"'));assert.ok(html.includes('class="print-table-gap"'));
 estimate.address='Головино';assert.ok(estimatePrintHTML(estimate).includes('Адрес: Головино'));
});
