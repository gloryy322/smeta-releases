import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderCatalog,reorderVisible} from '../src/model.js';
test('pinned works precede unpinned works and retain manual order within groups',()=>{
 const items=['a','b','c','d'].map(id=>({id}));
 assert.deepEqual(orderCatalog(items,['d','c','b','a'],['a','c']).map(x=>x.id),['c','a','d','b']);
 assert.deepEqual(orderCatalog(items,['d','c','b','a'],[]).map(x=>x.id),['d','c','b','a']);
 assert.deepEqual(orderCatalog(items,[],['c','missing']).map(x=>x.id),['c','a','b','d']);
 const visible=['c','a','d','b'],next=reorderVisible(visible,['a','c','d','b']);
 assert.deepEqual(orderCatalog(items,next,['a','c']).map(x=>x.id),['a','c','d','b']);
});
