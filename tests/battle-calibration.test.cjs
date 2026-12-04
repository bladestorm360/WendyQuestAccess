'use strict';

const assert = require('node:assert/strict');
const { BEATS, LEAD_IN, INTERVAL_MS, beatTimes, analyse, describe } = require('../src/battle/timing-calibration');

const beats = beatTimes(100000);
assert.equal(beats.length, BEATS);
assert.equal(beats.at(-1), 100000);
assert.equal(beats[1] - beats[0], INTERVAL_MS);

// Deterministic human jitter of up to 12 ms either way.
const jitter = index => [0, 7, -5, 12, -9, 3, -12, 6, -2, 9, -7, 1, 4, -4, 10, -10][index % 16];
const pressing = (lateness, from = 0) => beats.slice(from).map((beat, i) => beat + lateness + jitter(i + from));

// Pressing 34 ms after each beat moves the strike 34 ms earlier.
let result = analyse(beats, pressing(34));
assert.equal(result.ok, true);
assert.equal(result.hits, BEATS - LEAD_IN, 'lead-in presses are not counted');
assert(Math.abs(result.lateness - 34) <= 3 && result.offset === -result.lateness);
assert.match(describe(result), /^You pressed 3\d milliseconds after the beat on average, over 12 beats\. Battle strike set 3\d milliseconds earlier\.$/);

// Pressing early moves it later.
result = analyse(beats, pressing(-20));
assert(result.ok && result.offset > 0);
assert.match(describe(result), /before the beat.*later\./);

// Pressing only after the lead-in is enough; the lead-in alone is not.
assert.equal(analyse(beats, pressing(0, LEAD_IN)).ok, true);
result = analyse(beats, pressing(0).slice(0, LEAD_IN + 3));
assert.deepEqual([result.ok, result.reason, result.hits], [false, 'few', 3]);
assert.match(describe(result), /^Only 3 of the last 12 beats were pressed\..*unchanged\.$/);

// Uneven presses are refused rather than saved.
const ragged = beats.map((beat, i) => beat + (i % 2 ? 90 : -90));
result = analyse(beats, ragged);
assert.deepEqual([result.ok, result.reason], [false, 'uneven']);
assert.match(describe(result), /uneven.*unchanged\.$/);

// A double tap on one beat counts once; a press between beats is ignored.
const doubled = pressing(15).flatMap((press, i) => i === 8 ? [press, press + 40] : [press]);
assert.equal(analyse(beats, [...doubled, beats[10] + INTERVAL_MS / 2 + 1]).hits, BEATS - LEAD_IN);

// The offset is clamped to the setting's range.
result = analyse(beats, pressing(200));
assert(result.ok && result.offset === -150 && result.clamped);
assert.match(describe(result), /the largest offset available\.$/);

console.log('Verified battle timing calibration: median lateness, sign, lead-in, few and uneven presses, double taps and the 150 ms range.');
