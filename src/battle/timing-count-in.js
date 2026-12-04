'use strict';

const TICKS = 2;
const DISPATCH_MS = 60;
const MIN_INTERVAL_MS = 120;
const MAX_INTERVAL_MS = 300;
const OFFSET_LIMIT_MS = 150;
const MAX_SAMPLES = 240;

function pressTime(progress, speed, frameMs, start, end, limit, ice) {
    const upper = Math.min(end, limit, 1);
    if (!(start < upper && frameMs > 0 && frameMs <= 50)) return null;
    const increment = speed * frameMs;
    if (!(increment > 0)) return null;
    const inside = position => (ice ? position > start : position >= start) &&
        position <= end && position < limit && position < 1;
    // Native Confirm is sampled on the next frame. Centre the interval
    // between the frame before the first eligible sample and the last one.
    let first = Math.max(1, Math.ceil((start - progress) / increment));
    if (first > 1 && inside(progress + (first - 1) * increment)) first--;
    if (!inside(progress + first * increment)) first++;
    let last = Math.floor((upper - progress) / increment);
    if (inside(progress + (last + 1) * increment)) last++;
    if (!inside(progress + last * increment)) last--;
    if (!inside(progress + first * increment) || first > last) return null;
    return (first - 1 + last) * frameMs / 2;
}

function countIn(current, time, progress, start, end, limit, ice, wobble, offset) {
    if (current.countInAttempted || !(start < Math.min(end, limit, 1))) return null;
    const fit = current.countInFit ??= { at: time, previous: time, n: 0, t: 0, p: 0, tt: 0, tp: 0 };
    if (fit.n >= MAX_SAMPLES) return null;
    const t = time - fit.at;
    const frameMs = time - fit.previous;
    fit.previous = time;
    fit.n++;
    fit.t += t;
    fit.p += progress;
    fit.tt += t * t;
    fit.tp += t * progress;
    const spread = fit.n * fit.tt - fit.t * fit.t;
    if (spread <= 0) return null;
    const speed = (fit.n * fit.tp - fit.t * fit.p) / spread;
    if (!(speed > 0)) return null;
    const fitted = (fit.p - speed * fit.t) / fit.n + speed * t;
    const due = pressTime(fitted, speed, frameMs, start, end, limit, ice);
    if (due === null || due <= 0) return null;
    if (wobble ? t < 250 : t < 100 && due > DISPATCH_MS + TICKS * MAX_INTERVAL_MS) return null;
    const strikeIn = due + offset;
    const interval = Math.min(MAX_INTERVAL_MS, (strikeIn - DISPATCH_MS) / TICKS);
    if (interval < MIN_INTERVAL_MS || strikeIn > 2000) return null;
    return { strikeIn, ticks: TICKS, interval };
}

module.exports = { countIn, OFFSET_LIMIT_MS };
