'use strict';

const { battlePresented, visibleSprite } = require('./presentation');

const MAX_REQUEST_MS = 48;
const SOURCE = 'battleTiming';
const HIT_NOTE_PITCH = 1;
// Count-in: two ticks, then the strike on the centre of the perfect band.
// The player presses on the strike by rhythm instead of reacting to it.
const COUNT_TICKS = 2;
const MEASURE_MS = 100;       // steady sweep measured before predicting
const WOBBLE_MEASURE_MS = 250; // a wobbling sweep averages over its swing
const DISPATCH_MS = 60;       // worker hand-off and rendering before the first tick
const MAX_INTERVAL_MS = 300;
const MIN_INTERVAL_MS = 120;
// Without a perfect band (accuracy after a non-perfect power hit), the score
// is the bar's position, and reaching the limit times out at 35 percent.
// Aim late but keep about 40 ms of a normal sweep before the timeout.
const OPEN_TARGET = 0.93;
const OPEN_MARGIN = 0.07;

function inPerfectWindow(progress, start, end, limit, ice = false) {
    return start < end && (ice ? progress > start : progress >= start) && progress <= end && progress < limit && progress < 1;
}

// Centre of the reachable perfect band, or null when it cannot be reached.
function bandCentre(start, end, limit) {
    const top = Math.min(end, limit, 1);
    return start < top ? (start + top) / 2 : null;
}

// Milliseconds from now to the middle of the presses that score perfect.
// The game reads a press on its next update, so a press counts when it falls
// after the last update before the band and by the last update inside it.
// With a known update cadence, aim at the middle of that span; otherwise
// aim at the band's centre. A narrow band may hold only two updates.
function pressCentre(progress, rate, start, end, limit, ice, frameMs) {
    const top = Math.min(end, limit, 1);
    if (frameMs > 0) {
        const step = rate * frameMs;
        const inside = value => (ice ? value > start : value >= start) && value <= end && value < limit && value < 1;
        let first = Math.max(1, Math.ceil((start - progress) / step));
        while (first > 1 && inside(progress + (first - 1) * step)) first--;
        while (!inside(progress + first * step) && progress + first * step <= top) first++;
        if (inside(progress + first * step)) {
            let last = first;
            while (inside(progress + (last + 1) * step)) last++;
            return ((first - 1) + last) / 2 * frameMs;
        }
    }
    return start < top ? ((start + top) / 2 - progress) / rate : null;
}

// Plan the count-in for a strike due in `centreMs`.
function planCountIn(centreMs, offsetMs) {
    const strikeIn = centreMs + offsetMs;
    if (!(strikeIn > 0)) return null;
    const interval = Math.min(MAX_INTERVAL_MS, (strikeIn - DISPATCH_MS) / COUNT_TICKS);
    return interval >= MIN_INTERVAL_MS ? { strikeIn, ticks: COUNT_TICKS, interval } : { strikeIn, ticks: 0, interval: 0 };
}

function createBattleCues(root, host, audio, preferences, diagnose) {
    let owner = null;
    const round = value => Math.round(value * 10000) / 10000;

    // Diagnostics: one record per sweep, written when it ends, with the
    // decision and the accepted press (where the bar was, and its distance
    // from the strike in milliseconds; positive is after the strike).
    function decide(current, decision) {
        if (current?.trace && !current.trace.decision) current.trace.decision = decision;
    }
    function report(scene, current, decision) {
        const trace = current?.trace;
        if (!trace || trace.written || !diagnose) return;
        trace.written = true;
        if (!trace.decision) trace.decision = decision;
        try { diagnose(scene, { ...trace, written: undefined }); } catch { /* Diagnostics never affect timing. */ }
    }

    function enabled() {
        const config = preferences();
        return config.enabled && config.battleTiming && config.battleTimingVolume > 0 ? config : null;
    }

    function ready(scene, action) {
        const battle = root.BattleManager;
        if (!battlePresented(root, host, scene)) return false;
        if (!action) return battle._phase === 'input' ||
            (battle._phase === 'ActionCommand' && battle._currentActionCommand?._wqaTimingWaiting);
        return battle._phase === 'ActionCommand' && battle._currentActionCommand === action &&
            action._spriteBase?.parent === scene && visibleSprite(action._spriteBase, action._backing);
    }

    function retire(scene) {
        if (!owner || (scene && owner.scene !== scene)) return;
        if (owner.trace) report(owner.scene, owner, 'none');
        audio.retire(owner.scene, SOURCE);
        owner.scene._wqaBattleCueActive = false;
        if (owner.action) owner.action._wqaBattleCueActive = false;
        owner = null;
    }

    // One note per band. A plan turns it into the count-in clip; without one
    // it is the immediate note used when the sweep cannot be measured in time.
    function emit(current, scene, action, phase, ice, plan) {
        const config = enabled();
        if (!config || !ready(scene, action)) return retire(scene);
        current.emitted = current.open = true;
        const cue = phase === 0 ? audio.cues.battlePower : audio.cues.battleAccuracy;
        // The request must reach the output before its first sound is due.
        const expires = host.now() + (plan ? Math.max(MAX_REQUEST_MS, plan.strikeIn - plan.ticks * plan.interval) : MAX_REQUEST_MS);
        audio.play(scene, config.hrtf, cue, config.battleTimingVolume / 100,
            [0, 0, 1],
            () => owner === current && current.phase === phase && current.ice === ice && current.open &&
                host.now() < expires && ready(scene, action), undefined, SOURCE, HIT_NOTE_PITCH, 0, undefined,
            plan || undefined);
    }

    // Measure the native progress rate, then schedule the count-in so the
    // strike lands on the centre of the perfect band. A least-squares line
    // through the sweep's samples is exact for a steady meter and averages
    // out a wobbling one, which measures for longer.
    function countIn(current, scene, action, phase, ice, progress, start, end, limit) {
        const time = host.now();
        const previous = current.last;
        current.last = { progress, time };
        if (current.emitted) {
            // Past the band: stop admitting the request but let the strike ring out.
            if (progress > end || progress >= limit || progress >= 1) current.open = false;
            return;
        }
        // An open accuracy sweep has no band: count in to a late target instead.
        const open = phase === 1 && !ice && bandCentre(start, end, limit) === null;
        const target = open ? Math.min(OPEN_TARGET, Math.min(limit, 1) - OPEN_MARGIN) : null;
        const centre = open ? (target > 0 ? target : null) : bandCentre(start, end, limit);
        if (centre === null) return;
        const fit = current.first ??= { time, n: 0, t: 0, p: 0, tt: 0, tp: 0 };
        const t = time - fit.time;
        fit.n++; fit.t += t; fit.p += progress; fit.tt += t * t; fit.tp += t * progress;
        const spread = fit.n * fit.tt - fit.t * fit.t;
        const rate = spread > 0 ? (fit.n * fit.tp - fit.t * fit.p) / spread : 0;
        const immediate = why => {
            if (!inPerfectWindow(progress, start, end, limit, ice)) return;
            emit(current, scene, action, phase, ice, null);
            current.strikeAt = host.now();
            decide(current, { kind: 'immediate', why, t: Math.round(t), progress: round(progress), rate: round(rate * 1000) });
        };
        if (!(rate > 0)) return immediate('no rate');
        // The fitted position, not the raw sample, carries the wobble's average.
        const fitted = (fit.p - rate * fit.t) / fit.n + rate * t;
        if (fitted > centre) return immediate('past centre');
        // A steady meter stops measuring early when waiting would only shorten
        // the beat. A wobbling one needs its whole swing for a usable average.
        if (action._params?.wobbleAmount ? t < WOBBLE_MEASURE_MS :
            t < MEASURE_MS && (centre - fitted) / rate > DISPATCH_MS + COUNT_TICKS * MAX_INTERVAL_MS) return;
        const offset = enabled()?.battleTimingOffset || 0;
        const frameMs = previous ? time - previous.time : 0;
        // A press is read on the next update: aim half an update before the target.
        const due = open ? (target - fitted) / rate - frameMs / 2 : pressCentre(fitted, rate, start, end, limit, ice, frameMs);
        const plan = planCountIn(due, offset);
        if (!plan) return immediate('no plan');
        emit(current, scene, action, phase, ice, plan);
        current.strikeAt = time + plan.strikeIn;
        decide(current, { kind: plan.ticks ? 'count-in' : 'strike only', target: open ? target : undefined, t: Math.round(t), fitted: round(fitted),
            rate: round(rate * 1000), frameMs: Math.round(frameMs * 10) / 10, offset, strikeIn: Math.round(plan.strikeIn),
            interval: Math.round(plan.interval) });
    }

    function endSweep(scene, action) {
        if (owner?.scene !== scene || owner.action !== action) return;
        if (!owner.open) return;
        owner.open = false;
        audio.retire(scene, SOURCE);
    }

    return {
        prepare(scene) {
            const config = enabled();
            if (!config || audio.isPrepared(config.hrtf) || owner?.scene === scene || !ready(scene)) return;
            if (owner) retire(owner.scene);
            const prep = owner = { scene, action: null };
            scene._wqaBattleCueActive = true;
            const started = audio.prepare(scene, config.hrtf, () => owner === prep && ready(scene), () => {
                if (owner === prep) retire(scene);
            }, SOURCE);
            if (!started && owner === prep) retire(scene);
        },
        begin(scene, action) {
            const config = enabled();
            if (owner) retire(owner.scene);
            if (!config || !audio.isPrepared(config.hrtf) || !ready(scene, action)) return;
            owner = { scene, action, phase: 0, emitted: false, open: false };
            scene._wqaBattleCueActive = action._wqaBattleCueActive = true;
        },
        sample(scene, action, phase, progress, start, end, limit, blocked, frozen = false, iceStart, iceEnd) {
            const current = owner;
            if (current?.scene !== scene || current.action !== action || (phase !== 0 && phase !== 1) || phase < current.phase) return;
            const ice = frozen === true;
            if (!current.trace || current.phase !== phase || current.ice !== ice) {
                if (current.trace) report(scene, current, current.emitted ? undefined : 'none');
                const params = action._params || {};
                current.strikeAt = undefined;
                current.trace = { phase, ice, timeScale: params.timeScale, wobble: params.wobbleAmount,
                    frosty: !!params.Frosty, band: [round(ice ? iceStart : start), round(ice ? iceEnd : end), round(limit)], samples: [] };
            }
            if (current.trace.samples.length < 10) current.trace.samples.push([Math.round(host.now()), round(progress), blocked ? 1 : 0]);
            if (current.phase !== phase || current.ice !== ice) {
                endSweep(scene, action);
                current.phase = phase;
                current.ice = ice;
                current.emitted = false;
                current.first = current.last = undefined;
            }
            // Frozen ends the sweep at the ice edge unless that earlier band
            // receives a press. Its start is exclusive in the native branch.
            // After a real break, the native pause closes audio before the
            // later perfect band gets its own one-note ownership.
            if (ice) { start = iceStart;end = iceEnd; }
            // Accepted input and the Frozen pause block the sweep. Stop admitting
            // the request and measure again once it moves, but let a playing
            // count-in finish: a press just before the strike must not silence
            // it, or the strike is only ever heard after a late press.
            if (blocked) {
                if (current.trace && !current.trace.press && current.trace.samples.length) {
                    current.trace.press = { progress: round(progress), band: inPerfectWindow(progress, start, end, limit, ice),
                        fromStrike: current.strikeAt === undefined ? undefined : Math.round(host.now() - current.strikeAt) };
                    report(scene, current, 'none');
                }
                current.first = current.last = undefined;
                current.open = false;
                return;
            }
            countIn(current, scene, action, phase, ice, progress, start, end, limit);
        },
        endSweep,
        retire
    };
}

module.exports = { createBattleCues, HIT_NOTE_PITCH, planCountIn, pressCentre, COUNT_TICKS, MAX_INTERVAL_MS };