import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryHistory } from 'vue-router';
import { createScreenRouter } from '../src/pages/objects/router.ts';

test('object routes preserve context for deep links and browser back', async () => {
 const history = createMemoryHistory();
 history.replace('/objects/site-1/photos');
 let navigate;
 const router = createScreenRouter(route => navigate?.(route), history);
 assert.deepEqual(router.initial, {page:'objects',objectId:'site-1',section:'photos',estimateId:undefined});
 await router.sync(router.initial);
 await router.sync({page:'objects',objectId:'site-1',section:'estimates'});
 await router.sync({page:'estimates',objectId:'site-1',estimateId:'estimate-1'});
 assert.equal(history.location,'/objects/site-1/estimates/estimate-1');
 const returned = new Promise(resolve => { navigate=resolve; });
 history.go(-1);
 assert.deepEqual(await returned, {page:'objects',objectId:'site-1',section:'estimates',estimateId:undefined});
});

test('object navigation delivers the selected screen and returns through the same history', async () => {
 const history = createMemoryHistory();
 history.replace('/objects');
 const routes = [];
 const router = createScreenRouter(route => routes.push(route), history);
 await router.sync(router.initial);
 await router.navigate({page:'objects',objectId:'site-1',section:'home'});
 await router.navigate({page:'objects',objectId:'site-1',section:'notes'});
 assert.deepEqual(routes.map(route=>route.section),['home','notes']);
 await router.navigate({page:'objects',objectId:'site-1',section:'home'},true);
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(history.location,'/objects/site-1');
 assert.equal(routes.at(-1).section,'home');
});
