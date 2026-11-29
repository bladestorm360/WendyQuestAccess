'use strict';
// The game runs NW.js 0.48.4: Chrome 85 in the renderer, Node 14.12 in workers.
// The fixtures run on a newer Node, so a newer API passes them but throws in the
// game. Reject the APIs added after Chrome 85 / Node 14 in all runtime sources.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const UNSUPPORTED = [
    [/\.at\(/, 'Array/String.prototype.at (Chrome 92)'],
    [/\bObject\.hasOwn\(/, 'Object.hasOwn (Chrome 93)'],
    [/\.findLast(Index)?\(/, 'Array.prototype.findLast (Chrome 97)'],
    [/\bstructuredClone\(/, 'structuredClone (Chrome 98)'],
    [/\.(toSorted|toReversed|toSpliced)\(/, 'change-array-by-copy (Chrome 110)'],
    [/\bArray\.fromAsync\(/, 'Array.fromAsync (Chrome 121)'],
    [/\b(Object|Map)\.groupBy\(/, 'groupBy (Chrome 117)'],
];
const root = path.join(__dirname, '..', 'src');
const files = [];
(function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(c?js)$/.test(entry.name)) files.push(full);
    }
})(root);
const problems = [];
for (const file of files) {
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
        const code = line.replace(/\/\/.*$/, '');
        for (const [pattern, name] of UNSUPPORTED)
            if (name && pattern.test(code)) problems.push(`${path.relative(root, file)}:${index + 1}: ${name}`);
    });
}
assert.deepEqual(problems, [], 'Runtime code uses APIs the game\'s NW.js 0.48.4 lacks:\n' + problems.join('\n'));
console.log(`Verified ${files.length} runtime sources avoid APIs newer than Chrome 85 / Node 14.12.`);
