'use strict';

const { battlePresented, visibleSprite } = require('./presentation');
const { countIn } = require('./timing-count-in');

const MAX_REQUEST_MS = 48;
const SOURCE = 'battleTiming';
const HIT_NOTE_PITCH = 1;

function inPerfectWindow(progress, start, end, limit, ice = false) {
    return start < end && (ice ? progress > start : progress >= start) && progress <= end && progress < limit && progress < 1;
}

function createBattleCues(root, host, audio, preferences) {
    let owner = null;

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
        audio.retire(owner.scene, SOURCE);
        owner.scene._wqaBattleCueActive = false;
        if (owner.action) owner.action._wqaBattleCueActive = false;
        owner = null;
    }

    function endSweep(scene, action) {
        if (owner?.scene !== scene || owner.action !== action) return;
        if (!owner.open) return;
        owner.open = false;
        audio.retire(scene, SOURCE);
    }

    function emit(current, scene, action, phase, ice, config, plan) {
        current.emitted = current.open = true;
        const cue = phase === 0 ? audio.cues.battlePower : audio.cues.battleAccuracy;
        const expires = host.now() + (plan ? plan.strikeIn - plan.ticks * plan.interval : MAX_REQUEST_MS);
        const admitted = () => owner === current && current.phase === phase && current.ice === ice && current.open &&
            host.now() < expires && ready(scene, action);
        if (!plan) {
            audio.play(scene, config.hrtf, cue, config.battleTimingVolume / 100,
                [0, 0, 1], admitted, undefined, SOURCE, HIT_NOTE_PITCH);
            return;
        }
        current.countInAttempted = true;
        const failed = status => {
            if (status > 0 || owner !== current || current.phase !== phase || current.ice !== ice || !current.open) return;
            endSweep(scene, action);
            current.emitted = false;
        };
        if (!audio.play(scene, config.hrtf, cue, config.battleTimingVolume / 100,
            [0, 0, 1], admitted, failed, SOURCE, HIT_NOTE_PITCH, 0, undefined, plan)) failed(0);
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
            if (current.phase !== phase || current.ice !== ice) {
                endSweep(scene, action);
                current.phase = phase;
                current.ice = ice;
                current.emitted = false;
                current.accuracyProgress = undefined;
                current.countInFit = undefined;
                current.countInAttempted = false;
            }
            // Frozen ends the sweep at the ice edge unless that earlier band
            // receives a press. Its start is exclusive in the native branch.
            // After a real break, the native pause closes audio before the
            // later perfect band gets its own one-note ownership.
            if (ice) { start = iceStart;end = iceEnd; }
            if (blocked && current.countInAttempted) return endSweep(scene, action);
            if (current.countInAttempted && current.emitted) return;
            const config = enabled();
            if (!blocked && !current.emitted && config?.battleCountIn && !host.graphics._wqaAutomaticTimingEnabled) {
                const plan = countIn(current, host.now(), progress, start, end, limit, ice,
                    action._params?.wobbleAmount, config.battleTimingOffset || 0);
                if (plan && ready(scene, action)) return emit(current, scene, action, phase, ice, config, plan);
            }
            // The cue is observed after native input. Lead a steady accuracy
            // sweep by one measured increment so the next input check can use
            // the opening of the band's native window.
            let opening = false;
            if (phase === 1) {
                const advance = progress - current.accuracyProgress;
                current.accuracyProgress = blocked ? undefined : progress;
                opening = (ice ? progress <= start : progress < start) && advance > 0 && !action._params?.wobbleAmount &&
                    inPerfectWindow(progress + advance, start, end, limit, ice);
            }
            if (blocked || (!opening && !inPerfectWindow(progress, start, end, limit, ice))) {
                endSweep(scene, action);
                return;
            }
            // Wobble may re-enter. Each ice or perfect band gets one note.
            if (current.emitted) return;
            if (!config || !ready(scene, action)) return retire(scene);
            emit(current, scene, action, phase, ice, config);
        },
        endSweep,
        retire
    };
}

module.exports = { createBattleCues, HIT_NOTE_PITCH };
