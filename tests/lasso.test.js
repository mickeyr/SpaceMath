import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enclosed } from '../src/lasso.js';

const square = [{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];

test('inside and outside', () =>
  assert.deepEqual(enclosed([{id:'in',x:5,y:5},{id:'out',x:15,y:5}], square), ['in']));

test('open loop is closed for him', () => {
  const open = [...square, {x:0,y:1}];
  assert.deepEqual(enclosed([{id:'in',x:5,y:5},{id:'out',x:15,y:5}], open), ['in']);
});

test('C-shaped path does not catch a point in its mouth', () => {
  const c = [{x:10,y:0},{x:0,y:0},{x:0,y:10},{x:10,y:10},{x:10,y:8},{x:2,y:8},{x:2,y:2},{x:10,y:2}];
  assert.deepEqual(enclosed([{id:'mouth',x:6,y:5},{id:'wall',x:1,y:5}], c), ['wall']);
});

test('a tap or a line encloses nothing', () => {
  assert.deepEqual(enclosed([{id:'a',x:5,y:5}], [{x:5,y:5}]), []);
  assert.deepEqual(enclosed([{id:'a',x:5,y:5}], [{x:0,y:5},{x:10,y:5}]), []);
});
