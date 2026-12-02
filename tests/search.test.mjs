import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchMatches} from '../src/model.js';

test('search ignores letter case and treats е and ё equally',()=>{
 assert.ok(searchMatches('Монтаж тёплого пола','ТЕПЛОГО'));
 assert.ok(searchMatches('Монтаж теплого пола','ТЁПЛОГО'));
 assert.ok(searchMatches('Дом в ГОЛОВИНО','головино'));
 assert.ok(searchMatches('Полотенцесушитель','ПОЛОТЕНЦЕ'));
 assert.equal(searchMatches('Водоснабжение','канализация'),false);
});
