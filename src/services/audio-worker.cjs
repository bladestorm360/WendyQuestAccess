'use strict';

const { parentPort, workerData } = require('worker_threads');
const { join } = require('path');
const generation = new Int32Array(workerData);
let addon;
let failed = false;

parentPort.on('message', request => {
    const { epoch, lane, hrtf, cue, right, up, forward, gain, pitch, navigation, timing } = request;
    let status = 0;
    if (epoch > 0 && Number.isInteger(lane) && lane >= 0 && lane < generation.length - 1 && Atomics.load(generation, lane) === epoch) {
        try {
            if (failed) status = -1;
            else {
                if (!addon) {
                    addon = require(join(__dirname, 'WendyQuestAudio.node'));
                    if (addon.attach(Buffer.from(workerData)) !== 1) throw Error('Audio addon attachment failed');
                }
                const args = [epoch, hrtf ? 1 : 0, cue, right, up, forward, gain, pitch, lane];
                if (navigation || timing) args.push(navigation ? 1 : 0);
                if (timing) args.push(timing.strikeAt, timing.ticks, timing.interval, timing.metronome ? 1 : 0);
                status = addon.play(...args);
                if (status !== -1 && status !== 0 && status !== 1 && status !== 2) {
                    throw Error('Invalid audio addon result');
                }
            }
        } catch {
            failed = true;
            status = -1;
        }
    }
    parentPort.postMessage({ epoch, status });
});
