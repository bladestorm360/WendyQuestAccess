'use strict';
// Destination browsing reports "position of total" within the current
// category's order when Speech > Menu indexing is on.
const assert = require('node:assert/strict');
const { browse, createDestinationBrowser } = require('../src/world/destinations');
const { formatSpeech } = require('../src/services/speech-text.cjs');

const target = (id, category, x, name) => ({ id, category, x, y: 5, name });
const snapshot = { x: 0, y: 5, width: 40, height: 20, scrollType: 0, objects: [
    target(1, 'exits', 9, 'North gate'), target(2, 'exits', 3, 'Cellar'), target(3, 'exits', 6, 'Bridge'),
    target(4, 'people', 2, 'Elder Tater') ] };
const state = createDestinationBrowser();
state.category = 'exits';

// Exits rank by distance on entry: Cellar (3), Bridge (6), North gate (9).
const seen = [browse(state, snapshot, [])];
for (let i = 0; i < 3; i++) seen.push(browse(state, snapshot, ['nextDestination']));
assert.deepEqual(seen.map(r => [r.target.name, r.position, r.total]),
    [['Cellar', 1, 3], ['Bridge', 2, 3], ['North gate', 3, 3], ['Cellar', 1, 3]], 'positions follow the order and wrap');
const back = browse(state, snapshot, ['previousDestination']);
assert.deepEqual([back.target.name, back.position, back.total], ['North gate', 3, 3]);
// Another category counts its own items.
const people = browse(state, snapshot, ['previousCategory']);
assert.deepEqual([people.target.name, people.position, people.total], ['Elder Tater', 1, 1]);

// Speech: the index follows the name and precedes the offsets.
const message = { kind: 'fieldTarget', category: 'Exits', name: 'Cellar', dx: 3, dy: 0 };
assert.equal(formatSpeech(message), 'Exits, Cellar, 3 east');
assert.equal(formatSpeech({ ...message, indexed: true, position: 1, total: 3 }), 'Exits, Cellar, 1 of 3, 3 east');
assert.equal(formatSpeech({ ...message, indexed: false, position: 1, total: 3 }), 'Exits, Cellar, 3 east', 'off unless Menu indexing');
assert.equal(formatSpeech({ ...message, indexed: true, position: 4, total: 3 }), 'Exits, Cellar, 3 east', 'invalid positions are dropped');

console.log('Verified destination list positions per category, wrap-around, and "x of y" speech with Menu indexing.');
