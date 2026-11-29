'use strict';

// Battle timing calibration, after rhythm games such as Rhythm Doctor and
// Rhythm Quest: a steady metronome of strike sounds, one press per beat.
// The median error over the counted beats becomes the count-in offset.
const BEATS = 16;
const LEAD_IN = 4;            // beats heard before presses count
const INTERVAL_MS = 500;      // 120 BPM
const START_MS = 2500;        // time for the instructions before the first beat
const MIN_HITS = 8;           // of the 12 counted beats
const MAX_SPREAD_MS = 35;     // median distance from the median press
const LIMIT_MS = 150;         // the offset setting's range

// Wall-clock times the beats are heard, given the last one.
function beatTimes(lastBeat) {
    return Array.from({ length: BEATS }, (_, i) => lastBeat - (BEATS - 1 - i) * INTERVAL_MS);
}

function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Match each press to its nearest beat; one press per beat, lead-in ignored.
// A press `lateness` ms after the beat means the battle strike must come
// that much earlier, so the offset has the opposite sign.
function analyse(beats, presses) {
    const used = new Set();
    const errors = [];
    for (const press of presses) {
        let beat = -1;
        let error = Infinity;
        beats.forEach((time, index) => {
            if (Math.abs(press - time) < Math.abs(error)) { beat = index; error = press - time; }
        });
        if (beat < LEAD_IN || used.has(beat) || Math.abs(error) > INTERVAL_MS / 2) continue;
        used.add(beat);
        errors.push(error);
    }
    if (errors.length < MIN_HITS) return { ok: false, reason: 'few', hits: errors.length };
    const lateness = median(errors);
    const spread = median(errors.map(error => Math.abs(error - lateness)));
    if (spread > MAX_SPREAD_MS) return { ok: false, reason: 'uneven', hits: errors.length, spread: Math.round(spread) };
    const wanted = -Math.round(lateness);
    const offset = Math.max(-LIMIT_MS, Math.min(LIMIT_MS, wanted));
    return { ok: true, hits: errors.length, lateness: Math.round(lateness), spread: Math.round(spread),
        offset, clamped: offset !== wanted };
}

function describe(result) {
    const counted = BEATS - LEAD_IN;
    if (result.reason === 'few') return `Only ${result.hits} of the last ${counted} beats were pressed. ` +
        'Press Confirm on every beat after the first four, then try again. The offset is unchanged.';
    if (result.reason === 'uneven') return `Presses were uneven, about ${result.spread} milliseconds apart from beat to beat. ` +
        'Try again. The offset is unchanged.';
    const { lateness, offset } = result;
    const pressed = lateness === 0 ? 'You pressed right on the beat' :
        `You pressed ${Math.abs(lateness)} milliseconds ${lateness > 0 ? 'after' : 'before'} the beat`;
    const moved = offset === 0 ? 'Battle strike offset set to 0.' :
        `Battle strike set ${Math.abs(offset)} milliseconds ${offset > 0 ? 'later' : 'earlier'}` +
        (result.clamped ? ', the largest offset available.' : '.');
    return `${pressed} on average, over ${result.hits} beats. ${moved}`;
}

module.exports = { BEATS, LEAD_IN, INTERVAL_MS, START_MS, beatTimes, analyse, describe };
