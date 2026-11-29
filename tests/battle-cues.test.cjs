'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const { createBattleCues, planCountIn, pressCentre, COUNT_TICKS, MAX_INTERVAL_MS } = require('../src/battle/timing-cues');
const { createAutomaticTiming } = require('../src/battle/automatic-timing');
const { CUE } = require('../src/runtime/audio');

const methods = JSON.parse(execFileSync('python', ['-W', 'ignore::SyntaxWarning',
    path.join(__dirname, 'battle-focus-producers.py'), process.argv[2], 'sweeps'],
{ encoding: 'utf8', timeout: 7000, maxBuffer: 64 * 1024 }));
const scene = { _active: true, _started: true, _wqaBattleStarted: true, _fadeDuration: 0, _fadeOpacity: 0 };
const battle = { _phase: 'ActionCommand', _wqaDialogueBusy: false };
const beats = [];
const diagnostics = [];
const samples = [];
let prepared = true;
let configuration = { enabled: true, hrtf: true, battleTiming: true, battleTimingVolume: 65 };
let now = 0;
let automatic = false;
let focused = true;
const automaticPresses = [];
let delta = 1 / 60;
let latest = null;
let preparedReady;
let preparedComplete;
const audio = {
    cues: CUE,
    isPrepared: () => prepared,
    prepare(_scene, _hrtf, ready, complete) { preparedReady = ready; preparedComplete = complete; return true; },
    play(_scene, hrtf, cue, gain, bearing, ready, _complete, _source, pitch, _wallUntil, _voice, timing) {
        assert(ready());
        assert.equal(hrtf, true);
        assert.equal(gain, 0.65);
        // The strike is the moment a player presses, in rhythm with the ticks.
        beats.push({ cue, at: now, progress: samples.at(-1)?.progress, bearing, pitch, timing,
            strike: now + (timing?.strikeIn || 0) });
        latest = ready;
        return true;
    },
    retire() { latest = null; }
};
const c = vm.createContext({
    ActionCommandRadial: function () {},
    a0_0x453a8f() { throw Error('Unresolved action property'); },
    SceneManager: { _scene: scene }, Graphics: { app: { stage: scene } }, BattleManager: battle,
    $gameMessage: { isBusy: () => false }, $gameTroop: { _interpreter: {} },
    Time: { GetDeltaTime: () => delta, GetGameTime: () => now / 1000 },
    AudioManager: { resumeSound() {}, pauseSound() {}, playSe() {} }, ScreenShake: { CreateImpulse() {} },
    Noise2D: (_x, _y, time) => ({ x: Math.sin(time * 25) }), EaseFunction: { None: value => value },
    GraphicsArc() {}, RandomRange: (lower, upper) => (lower + upper) / 2,
    Clamp1: value => Math.max(0, Math.min(1, value)),
    InverseLerp: (start, end, value) => (value - start) / (end - start),
    Lerp: (start, end, amount) => start + (end - start) * amount
});
const cues = createBattleCues(c, { manager: c.SceneManager, graphics: c.Graphics, hasFocus: () => true,
    screenFading: () => false, now: () => now }, audio, () => configuration, (_scene, row) => diagnostics.push(row));
c.WendyQuestAccessBattleCueSample = (scene, action, phase, progress, start, end, limit, blocked, frozen, iceStart, iceEnd) => {
    samples.push({ phase, progress, start, end, limit, blocked, frozen, iceStart, iceEnd, at: now });
    cues.sample(scene, action, phase, progress, start, end, limit, blocked, frozen, iceStart, iceEnd);
};
const automaticInput = createAutomaticTiming(c, { manager: c.SceneManager, graphics: c.Graphics,
    hasFocus: () => focused, screenFading: () => false }, () => ({ automaticTiming: automatic }));
c.WendyQuestAccessAutomaticTiming = (...sample) => {
    const accepted = automaticInput(...sample);
    if (accepted) automaticPresses.push(now);
    return accepted;
};
c.WendyQuestAccessBattleCueEndSweep = cues.endSweep;
c.WendyQuestAccessBattleCueLeaving = cues.retire;
for (const method of methods) vm.runInContext(method, c, { timeout: 100 });

function run(method, scenario, play) {
    cues.retire();
    now = 0;
    automaticPresses.length = 0;
    c.Graphics._wqaAutomaticTimingEnabled = automatic;
    delta = scenario.delta || 1 / 60;
    beats.length = samples.length = 0;
    const press = [...scenario.press];
    let cuePress = 0;
    const actualPresses = [];
    const action = battle._currentActionCommand = Object.assign(new c.ActionCommandRadial(), {
        _spriteBase: { parent: scene }, _hitZoneSize: 0.1,
        InputPressed() {
            // Confirm is an edge: one physical response per heard cue.
            if (scenario.followCue && beats.length > cuePress &&
                now - beats[cuePress].strike >= (scenario.cueDelay || 0)) { cuePress++;actualPresses.push(now);return true; }
            if (!press.length || now < press[0]) return false;
            press.shift();actualPresses.push(now);
            return true;
        },
        CreateFrozenIceShards() {}
    });
    action._backing = { parent: action._spriteBase, worldVisible: true, worldAlpha: 1, bitmap: { isReady: () => true } };
    action._params = action.BarParams(scenario.settings);
    if (play) cues.begin(scene, action);
    const stage = action[method]({ ...scenario, duration: 0.8 / action._params.timeScale,
        ice: { x: 0, y: 0, destroy() {} },
        marker: { setText() {}, clear() {}, lineStyle() {}, moveTo() {}, lineTo() {} }
    });
    const started = performance.now();
    for (let frame = 0; frame < 300; frame++) {
        now += delta * 1000;
        const tick = stage.next();
        if (tick.done) return { outcome: [...tick.value], beats: [...beats], samples: [...samples], presses: actualPresses, elapsed: performance.now() - started };
    }
    throw Error('Native fixture sweep exceeded its update bound');
}


function check(method, scenario, cue) {
    const result = run('observed' + method, scenario, true);
    assert.deepEqual(result.outcome, run('native' + method, scenario, false).outcome);
    if (cue === undefined) {
        assert.equal(result.beats.length, 0);
        return result;
    }
    assert.equal(result.beats.length, 1);
    const [beat] = result.beats;
    assert.deepEqual([beat.cue, beat.bearing, beat.pitch], [cue, [0, 0, 1], 1]);
    const { start } = result.samples.at(-1);
    assert(beat.progress < start, 'the count-in is scheduled before the band opens');
    assert.equal(beat.timing.ticks, COUNT_TICKS);
    assert(beat.timing.interval >= 120 && beat.timing.interval <= MAX_INTERVAL_MS);
    return result;
}

const ordinaryPower = { settings: {}, press: [790], lower: 0.9, upper: 1, iceStart: 0.4, iceEnd: 0.55 };
diagnostics.length = 0;
const ordinary = check('Power', ordinaryPower, CUE.battlePower);
const accuracy = { ...ordinaryPower, press: [760] };
check('Accuracy', accuracy, CUE.battleAccuracy);
// The diagnostics record each sweep's band, first samples and decision.
{
    const rows = diagnostics.filter(row => row.decision?.kind);
    assert(rows.some(row => row.phase === 0 && row.decision.kind === 'count-in'));
    assert(rows.some(row => row.phase === 1 && row.decision.kind === 'count-in'));
    assert(rows.every(row => row.samples.length > 0 && row.band.length === 3));
    // Pressed rows carry where the bar was and the distance from the strike.
    const pressed = rows.filter(row => row.press);
    assert(pressed.length >= 2 && pressed.every(row => Number.isFinite(row.press.progress) && Number.isFinite(row.press.fromStrike)));
}
const mid = { ...accuracy, lower: 0.45, upper: 0.58, press: [690] };
check('Accuracy', mid, CUE.battleAccuracy);

for (const [method, scenario] of [['Power', ordinaryPower], ['Accuracy', mid]]) {
    const following = run('observed' + method, { ...scenario, press: [], followCue: true }, true);
    assert.equal(following.beats.length, 1);
    const [progress, accepted, frozen] = following.outcome;
    const { start, end, limit } = following.samples.at(-1);
    assert(accepted && !frozen && progress >= start && progress <= end && progress < limit && progress < 1);
}

// A player pressing on the strike lands in the perfect band, even
// 15 ms early or late. The sweep is 800 ms and a press is read next update.
// An 800 ms sweep read every 1/60 s from 0.5: the 94-100% power band holds
// the updates at 0.9583 and 0.9792, so a press counts after the 0.9375
// update and by the 0.9792 one. Aim at their middle, 366.7 ms ahead.
assert.equal(Math.round(pressCentre(0.5, 1 / 800, 0.94, 1, 1, false, 1000 / 60)), 367);
assert.deepEqual(planCountIn(660, 0), { strikeIn: 660, ticks: 2, interval: 300 });
assert.deepEqual(planCountIn(200, 0), { strikeIn: 200, ticks: 0, interval: 0 }, 'too little time for ticks');
assert.equal(planCountIn(-5, 0), null);
for (const [method, scenario] of [['Power', ordinaryPower], ['Accuracy', accuracy], ['Accuracy', mid],
    ['Accuracy', { ...accuracy, lower: 0.897, upper: 0.947 }]]) {
    for (const cueDelay of [-15, 0, 15]) {
        const pressed = run('observed' + method, { ...scenario, press: [], followCue: true, cueDelay }, true);
        const [progress, accepted] = pressed.outcome;
        const { start, end } = pressed.samples.at(-1);
        assert(accepted && progress >= start && progress <= end,
            `${method} ${scenario.lower}-${scenario.upper} pressed ${cueDelay} ms off the strike reached ${progress}`);
        assert.deepEqual(pressed.outcome, run('native' + method, { ...scenario, press: pressed.presses }, false).outcome);
    }
}

// Blandhawk has a five-percent band. This legal roll ends at 94.7%.
// A wobbling meter still gets a count-in, aimed at its average sweep.
for (const method of ['Power', 'Accuracy']) {
    const wobble = { ...(method === 'Power' ? ordinaryPower : accuracy), settings: { Wobble: 0.35 }, press: [], followCue: true };
    const result = run('observed' + method, wobble, true);
    assert.equal(result.beats.length, 1);
    assert.equal(result.beats[0].timing.ticks, COUNT_TICKS);
    assert.deepEqual(result.outcome, run('native' + method, { ...wobble, followCue: false, press: result.presses }, false).outcome);
    const { start, end } = result.samples.at(-1);
    console.log(`Wobble ${method}: a press on the strike reached ${(result.outcome[0] * 100).toFixed(1)}% (band ${(start * 100).toFixed(1)}-${(end * 100).toFixed(1)}%).`);
}
// A press just before the strike ends the sweep but must not silence the
// count-in; otherwise the strike is only heard after late presses.
{
    let retired = 0;
    const retire = audio.retire;
    audio.retire = () => { retired++; retire(); };
    const early = run('observedPower', { ...ordinaryPower, press: [], followCue: true, cueDelay: -30 }, true);
    assert.equal(early.beats.length, 1);
    assert.equal(retired, 0, 'the early press leaves the count-in playing');
    audio.retire = retire;
}
// Pressing on its strike is checked with the other bands above.
const narrow = { ...accuracy, lower: 0.897, upper: 0.947, press: [], followCue: true };
const narrowAccuracy = run('observedAccuracy', narrow, true);
assert.equal(narrowAccuracy.beats.length, 1);
assert(narrowAccuracy.beats[0].progress < narrow.lower, 'the count-in precedes the narrow band');

const frozen = { ...ordinaryPower, settings: { Frozen: true }, press: [410, 1290] };
// Frozen has two independent presses: break the ice, then the ordinary band.
// The old observer produced no first note, so following cues alone failed.
for (const [method, cue] of [['Power', CUE.battlePower], ['Accuracy', CUE.battleAccuracy]]) {
    const scenario = { ...frozen, press: method === 'Power' ? [410,1290] : [410,1280] };
    const result = run('observed' + method, scenario, true);
    assert.deepEqual(result.outcome,run('native' + method,scenario,false).outcome);
    assert.equal(result.beats.length,2);
    assert(result.beats.every(beat => beat.cue === cue));
    const broken = result.samples.find(sample => !sample.frozen);
    assert(broken && result.beats[0].at < broken.at && result.beats[1].at >= broken.at + 450);
    assert(result.samples.some(sample => sample.blocked && sample.at > broken.at && sample.at < broken.at + 450));
    const missed = run('observed' + method,{...frozen,press:[]},true);
    assert.equal(missed.beats.length,1,'missing the ice press never produces a misleading normal cue');
    assert(missed.outcome[2]);
    for (const cueDelay of [0,30]) {
        const following = run('observed' + method,{...frozen,press:[],followCue:true,cueDelay},true);
        assert.equal(following.beats.length,2);
        assert(following.outcome[1] && !following.outcome[2]);
        assert.deepEqual(following.outcome,run('native' + method,{...frozen,press:following.presses},false).outcome,
            'Following ice and perfect notes preserves exact native scoring');
        const start = method === 'Power' ? battle._currentActionCommand._params.powerCritZoneAmountStart : frozen.lower;
        const end = method === 'Power' ? battle._currentActionCommand._params.powerCritZoneAmountEnd : frozen.upper;
        assert(following.outcome[0] >= start && following.outcome[0] <= end,
            method + ' following both Frozen cues must reach its native perfect window');
    }
}
// Use the shipped state data rather than assuming the three statuses send
// the same settings. Frosty slows the sweep and Spicy changes the native sound.
const states = JSON.parse(fs.readFileSync(path.join(process.argv[2], 'package.nw/data/States.json'), 'utf8'));
for (const [stateId, name, flag] of [[39, 'Frosty', 'Frosty'], [11, 'Spicy', 'Spicy'], [23, 'Spicy+', 'Spicy']]) {
    const state = states[stateId];
    assert.equal(state.name, name);
    const settings = JSON.parse(state.note.slice(state.note.indexOf('{'))).ACSettings;
    assert.equal(settings[flag], true);
    for (const [method, cue] of [['Power', CUE.battlePower], ['Accuracy', CUE.battleAccuracy]]) {
        const scenario = { ...mid, settings, press: [1060] };
        const result = check(method, scenario, cue);
        const normal = check(method, { ...scenario, settings: {} }, cue);
        if (flag === 'Frosty') assert(result.beats[0].strike > normal.beats[0].strike + 100);
        else assert.equal(result.beats[0].strike, normal.beats[0].strike);
        // The narrow power band can close two updates after its first sample.
        const cueDelay = method === 'Accuracy' ? 30 : 0;
        const following = run('observed' + method, { ...scenario, press: [], followCue: true, cueDelay }, true);
        assert.equal(following.beats.length, 1);
        const [progress, accepted, frozen] = following.outcome;
        const { start, end, limit } = following.samples.at(-1);
        assert(accepted && !frozen && progress >= start && progress <= end && progress < limit,
            name + ' ' + method + ' accepts an input following the cue');
    }
}
const actualFrozen = JSON.parse(states[37].note.slice(states[37].note.indexOf('{'))).ACSettings;
assert.equal(states[37].name,'Frozen');assert.equal(actualFrozen.Frozen,true);
for (const extra of [{}, {Frosty:true}, {Spicy:true}]) {
    for (const method of ['Power','Accuracy']) {
        const scenario={...frozen,settings:{...actualFrozen,...extra},press:[],followCue:true};
        const result=run('observed'+method,scenario,true);
        assert.equal(result.beats.length,2);assert(result.outcome[1] && !result.outcome[2]);
        assert.deepEqual(result.outcome,run('native'+method,{...scenario,followCue:false,press:result.presses},false).outcome);
    }
}
const soggyIce=run('observedPower',{...frozen,settings:{Frozen:true,Soggy:true},press:[],followCue:true},true);
assert.equal(soggyIce.beats.length,1,'breaking ice does not invent an unavailable Soggy perfect band');
assert(!soggyIce.outcome[2]);
check('Power', { ...ordinaryPower, settings: { Soggy: true, Wobble: 0.35 }, press: [] });
check('Power', { ...ordinaryPower, settings: { Bland: true }, press: [] });
// Accuracy after a non-perfect power hit has no band: the score is the bar's
// position. The count-in aims at 93 percent, clear of the 35 percent timeout.
for (const cueDelay of [-15, 0, 15]) {
    const open = { ...accuracy, lower: 1, upper: 1, press: [], followCue: true, cueDelay };
    const result = run('observedAccuracy', open, true);
    assert.equal(result.beats.length, 1);
    assert.equal(result.beats[0].timing.ticks, COUNT_TICKS);
    const [progress, accepted] = result.outcome;
    assert(accepted && progress >= 0.9 && progress < 0.97, `an open accuracy press ${cueDelay} ms off the strike reached ${progress}`);
    assert.deepEqual(result.outcome, run('nativeAccuracy', { ...open, followCue: false, press: result.presses }, false).outcome);
}
{
    // An early press ends the sweep; it retires the count-in already scheduled.
    const early = { ...ordinaryPower, press: [120] };
    const result = run('observedPower', early, true);
    assert.deepEqual(result.outcome, run('nativePower', early, false).outcome);
    assert(result.beats.length <= 1);
    assert(!latest || !latest(), 'an early press stops admission of the count-in');
}

const lastAction = battle._currentActionCommand;
cues.begin(scene, lastAction);
now = 0;
beats.length = 0;
cues.sample(scene, lastAction, 0, 0.94, 0.94, 1, 1, false);
assert(latest());
now = 49;
assert(!latest(), 'unsent audio requests expire before another native update');
cues.sample(scene, lastAction, 0, 0.93, 0.94, 1, 1, true);
assert(latest && !latest(), 'a blocked sweep stops admission but lets the sound finish');
cues.sample(scene, lastAction, 0, 0.95, 0.94, 1, 1, false);
assert.equal(beats.length, 1, 'wobble re-entry does not replay the note');
cues.endSweep(scene, lastAction);
cues.sample(scene, lastAction, 1, 0.58, 0.45, 0.58, 1, false);
assert.equal(beats.length, 2, 'the inclusive accuracy upper bound and independent phase are honored');
const accuracyNote = latest;
cues.sample(scene, lastAction, 1, 0.58, 0.45, 0.58, 1, true);
assert(latest === accuracyNote && !latest(), 'accepted input stops admission; the playing note is not cut');
cues.retire(scene);

// The native ice start is exclusive; queued old-band audio cannot survive
// the actual break/pause or become valid when the later perfect band opens.
beats.length=0;now=0;cues.begin(scene,lastAction);
cues.sample(scene,lastAction,0,0.4,0.94,1,1,false,true,0.4,0.55);
assert.equal(beats.length,0);
cues.sample(scene,lastAction,0,0.42,0.94,1,1,false,true,0.4,0.55);
assert.equal(beats.length,1);const iceReady=latest;assert(iceReady());
cues.sample(scene,lastAction,0,0.43,0.94,1,1,true,false,0.4,0.55);
assert(!iceReady());
cues.sample(scene,lastAction,0,0.95,0.94,1,1,false,false,0.4,0.55);
assert.equal(beats.length,2);assert(!iceReady());
cues.sample(scene,lastAction,0,0.96,0.94,1,1,false,false,0.4,0.55);
assert.equal(beats.length,2,'one note for each band, including after ice-breaking');
cues.retire(scene);

let nativeTotal = 0;
let observedTotal = 0;
for (let repeat = 0; repeat < 20; repeat++) {
    nativeTotal += run('nativePower', ordinaryPower, false).elapsed + run('nativeAccuracy', accuracy, false).elapsed;
    observedTotal += run('observedPower', ordinaryPower, true).elapsed + run('observedAccuracy', accuracy, true).elapsed;
}
configuration = { ...configuration, battleTiming: false };
assert.equal(run('observedPower', ordinaryPower, true).samples.length, 0);
configuration = { ...configuration, battleTiming: true };
prepared = false;
assert.equal(run('observedPower', ordinaryPower, true).samples.length, 0);
battle._phase = 'input';
scene._wqaBattleStarted = false;
cues.prepare(scene);
assert.equal(preparedReady, undefined);
scene._wqaBattleStarted = true;
cues.prepare(scene);
assert(preparedReady());
cues.retire(scene);
assert(!preparedReady());
preparedComplete(2);
assert.equal(scene._wqaBattleCueActive, false);

console.log('Verified Frozen ice-first cues, exact native scoring after both cue responses, exclusive start, pause/stale-audio retirement and real Frozen/Frosty/Spicy state combinations.');
console.log('Verified native power and accuracy outcomes, one note per eligible window, next-frame confirm, early confirmation, frozen pause, both Frosty and Spicy meters, and Soggy cutoff.');
console.log('Throttled observed sweep wall time', ordinary.elapsed.toFixed(2), 'ms across', ordinary.samples.length, 'samples.');
console.log('Throttled 20 complete power and accuracy pairs', nativeTotal.toFixed(2), 'ms native,',
    observedTotal.toFixed(2), 'ms enabled.');

// Replay the actual native confirm branches, including Frozen ice breaks.
// These must score exactly like native presses at the same accepted frames.
{
battle._phase = 'ActionCommand';
automatic = true;
let observedTotal = 0, nativeTotal = 0, measuredSweeps=0;
const nativeVariants = [39, 11, 23].map(id => JSON.parse(states[id].note.slice(states[id].note.indexOf('{'))).ACSettings);
for (const settings of [{}, ...nativeVariants, actualFrozen,
    ...nativeVariants.map(variant=>({...variant,...actualFrozen})), { Soggy: true }]) {
    for (const method of ['Power', 'Accuracy']) {
        const scenario = { ...narrow, settings, press: [], followCue: false };
        const result = run('observed' + method, scenario, false);
        const presses = [...automaticPresses];
        if (settings.Soggy && method === 'Power') {
            assert.equal(presses.length, 0, 'Soggy cuts power off before a perfect band exists');
            assert.deepEqual(result.outcome, run('nativePower', scenario, false).outcome);
            continue;
        }
        assert.equal(presses.length, settings.Frozen ? 2 : 1, method + ' ' + JSON.stringify(settings) + ' ' + JSON.stringify(result.outcome));
        // With audio disabled there are no cue samples: native power/accuracy
        // outcomes themselves must be inside their current authored band.
        const start = method === 'Power' ? battle._currentActionCommand._params.powerCritZoneAmountStart : scenario.lower;
        const end = method === 'Power' ? battle._currentActionCommand._params.powerCritZoneAmountEnd : scenario.upper;
        assert(result.outcome[1] && !result.outcome[2] && result.outcome[0] >= start && result.outcome[0] <= end);
        const baseline = run('native' + method, { ...scenario, press: presses }, false);
        assert.deepEqual(result.outcome, baseline.outcome);
        observedTotal += result.elapsed; nativeTotal += baseline.elapsed;
        measuredSweeps++;
    }
}
const current = battle._currentActionCommand;
const sample = () => automaticInput(scene, current, 0.93, 0.9, 0.95, 1, false, 0.4, 0.55, 0);
assert(sample());
for (const [object, key, value] of [[scene, '_wqaSettingsActive', true], [scene, '_fadeDuration', 1],
    [scene, '_active', false], [scene, '_wqaPreloads', new Set([1])], [scene, '_wqaPreloadOverflow', true], [battle, '_phase', 'input'], [battle, '_currentActionCommand', {}],
    [c.SceneManager, '_nextScene', {}], [c.Graphics, '_wqaResize', true],
    [current._backing, 'worldVisible', false]]) {
    const prior = object[key];object[key] = value;assert.equal(sample(), false, key);object[key] = prior;
}
focused = false;assert.equal(sample(),false);focused = true;
automatic = false;assert.equal(sample(),false);automatic = true;
assert.equal(automaticInput(scene,current,0.96,0.9,0.95,1,false,0.4,0.55,0),false);
assert.equal(automaticInput(scene,current,0.93,0.9,0.95,1,false,0.4,0.55,0.2),false);
assert.equal(automaticInput(scene,current,NaN,0.9,0.95,1,false,0.4,0.55,0),false);
assert.equal(automaticInput(scene,current,0.4,0.9,0.95,1,true,0.4,0.55,0),false);
console.log('Verified automatic native perfect timing, Frozen ice breaking, all meter variants, exact native scoring parity, disabled/manual behavior and lifecycle gates.');
console.log('Throttled '+measuredSweeps+' complete native/automatic sweeps',nativeTotal.toFixed(2),observedTotal.toFixed(2),'ms.');

}
