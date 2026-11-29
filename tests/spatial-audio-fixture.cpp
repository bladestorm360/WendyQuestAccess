#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#define SDL_MAIN_HANDLED
#define WQA_AUDIO_TEST
#include "../src/services/windows/audio-device.hpp"
#include "../src/services/windows/audio-hrtf.hpp"
#include <cassert>
#include <chrono>
#include <cstdio>
#include <thread>

using namespace wqa::audio;

int crossings(const Stereo& pcm, int channel) {
    int count = 0;
    for (int i = 400; i < 3000; ++i) {
        if (pcm[i * 2 + channel] > 0 && pcm[(i - 1) * 2 + channel] <= 0) count++;
    }
    return count;
}

int64_t energy(const Stereo& pcm, int channel) {
    int64_t result = 0;
    for (size_t i = static_cast<size_t>(channel); i < pcm.size(); i += 2) {
        const int32_t sample = pcm[i];
        result += sample * sample;
    }
    return result;
}

int wmain(int argc, wchar_t** argv) {
    assert(argc == 2);
    const std::wstring root(argv[1]);
    const auto ready = [] { return true; };
    Stereo front{}, rear{}, left{}, right{}, up{};
    assert(stereo_cue(front, Cue::preview, {0, 0, 1}, 0.7, ready));
    assert(stereo_cue(rear, Cue::preview, {0, 0, -1}, 0.7, ready));
    const auto front_crossings = crossings(front, 0);
    const auto rear_crossings = crossings(rear, 0);
    assert(front_crossings > rear_crossings);
    assert(energy(front, 0) == energy(front, 1) && energy(rear, 0) == energy(rear, 1));
    assert(stereo_cue(left, Cue::preview, {-1, 0, 0}, 0.7, ready));
    assert(stereo_cue(right, Cue::preview, {1, 0, 0}, 0.7, ready));
    assert(energy(left, 1) == 0 && energy(right, 0) == 0);
    assert(crossings(left, 0) == front_crossings && crossings(right, 1) == front_crossings);
    for (int i = -15; i <= 15; ++i) {
        const double angle = tau * i / 64.0;
        Stereo test{};
        assert(stereo_cue(test, Cue::preview, {std::sin(angle), 0, -std::cos(angle)}, 0.7, ready));
        assert(crossings(test, i < 0 ? 0 : 1) == rear_crossings);
    }
    int polls = 0;
    assert(!stereo_cue(up, Cue::preview, {0, 1, 0}, 0.7, [&] { return ++polls < 4; }));
    assert(polls == 4);

    Hrtf hrtf;
    const auto begin = std::chrono::steady_clock::now();
    assert(hrtf.open(root + L"\\soft_oal.dll", ready));
    const auto initialized = std::chrono::steady_clock::now();
    assert(hrtf.render(front, Cue::preview, {0, 0, 1}, 0.7, ready));
    assert(hrtf.render(rear, Cue::preview, {0, 0, -1}, 0.7, ready));
    assert(hrtf.render(left, Cue::preview, {-1, 0, 0}, 0.7, ready));
    assert(hrtf.render(right, Cue::preview, {1, 0, 0}, 0.7, ready));
    assert(hrtf.render(up, Cue::preview, {0, 1, 0}, 0.7, ready));
    const auto rendered = std::chrono::steady_clock::now();
    assert(front != rear && front != up);
    assert(energy(left, 0) > energy(left, 1) && energy(right, 1) > energy(right, 0));
    polls = 0;
    assert(!hrtf.render(up, Cue::preview, {0, 1, 0}, 0.7, [&] { return ++polls < 6; }));
    assert(polls == 6);
    Stereo bump{}, brush{}, rear_bump{}, rear_brush{};
    assert(hrtf.render(bump, Cue::wall_bump, {0, 0, 1}, 0.7, ready));
    assert(hrtf.render(brush, Cue::wall_brush, {0, 0, 1}, 0.7, ready));
    assert(energy(bump, 0) > 0 && energy(brush, 0) > 0 && bump != brush);
    assert(stereo_cue(bump, Cue::wall_bump, {0, 0, 1}, 0.7, ready));
    assert(stereo_cue(brush, Cue::wall_brush, {0, 0, 1}, 0.7, ready));
    assert(stereo_cue(rear_bump, Cue::wall_bump, {0, 0, -1}, 0.7, ready));
    assert(stereo_cue(rear_brush, Cue::wall_brush, {0, 0, -1}, 0.7, ready));
    assert(crossings(rear_bump, 0) < crossings(bump, 0) && crossings(rear_brush, 0) < crossings(brush, 0));
    Stereo pulse{}, turn{}, arrival{};
    assert(hrtf.render(pulse, Cue::beacon_pulse, {-1, 0, 0}, 0.7, ready));
    assert(hrtf.render(turn, Cue::beacon_turn, {1, 0, 0}, 0.7, ready));
    assert(hrtf.render(arrival, Cue::beacon_arrival, {0, 0, 1}, 0.7, ready));
    assert(energy(pulse, 0) > energy(pulse, 1) && energy(turn, 1) > energy(turn, 0) && energy(arrival, 0) > 0);
    assert(pulse != turn && turn != arrival && arrival != pulse);
    assert(stereo_cue(turn, Cue::beacon_turn, {0, 0, 1}, 0.7, ready));
    assert(stereo_cue(pulse, Cue::beacon_turn, {0, 0, -1}, 0.7, ready));
    assert(crossings(pulse, 0) < crossings(turn, 0));
    Stereo go{}, behind_go{};
    assert(hrtf.render(go, Cue::cave_go, {-1, 0, 0}, 0.7, ready));
    assert(energy(go, 0) > energy(go, 1) && go != arrival);
    assert(stereo_cue(go, Cue::cave_go, {0, 0, 1}, 0.7, ready));
    assert(stereo_cue(behind_go, Cue::cave_go, {0, 0, -1}, 0.7, ready));
    assert(crossings(behind_go, 0) < crossings(go, 0));
    assert(energy(go, 0) == energy(go, 1) && energy(behind_go, 0) == energy(behind_go, 1));
    Stereo west_go{}, east_go{}, hrtf_south_go{};
    assert(stereo_cue(west_go, Cue::cave_go, {-1, 0, 0}, 0.7, ready));
    assert(stereo_cue(east_go, Cue::cave_go, {1, 0, 0}, 0.7, ready));
    assert(energy(west_go, 0) > 0 && energy(west_go, 1) == 0);
    assert(energy(east_go, 1) > 0 && energy(east_go, 0) == 0);
    assert(hrtf_rate_scale(Cue::cave_go, {0, 0, 1}, 1.0) == 1.0);
    assert(hrtf_rate_scale(Cue::cave_go, {0, 0, -1}, 1.0) == route_rear_pitch);
    assert(hrtf.render(hrtf_south_go, Cue::cave_go, {0, 0, -1}, 0.7, ready,
        hrtf_rate_scale(Cue::cave_go, {0, 0, -1}, 1.0)));

    std::array<Stereo, 7> entity_cues{};
    for (size_t i = 0; i < entity_cues.size(); ++i) {
        const auto cue = static_cast<Cue>(static_cast<int>(Cue::entity_person) + i);
        Stereo back{}, spatial{};
        auto& ahead = entity_cues[i];
        assert(stereo_cue(ahead, cue, {0, 0, 1}, 0.5, ready));
        assert(stereo_cue(back, cue, {0, 0, -1}, 0.5, ready));
        assert(energy(ahead, 0) > 0 && ahead != back);
        if (!navigation_clip(cue).empty()) assert(back.size() > ahead.size());
        for (size_t earlier = 0; earlier < i; ++earlier) assert(entity_cues[earlier] != ahead);
        assert(hrtf.render(spatial, cue, {-1, 0, 0}, 0.5, ready));
        assert(energy(spatial, 0) > energy(spatial, 1));
    }

    std::array<Stereo, 4> battle_cues{};
    for (size_t i = 0; i < battle_cues.size(); ++i) {
        const auto cue = static_cast<Cue>(static_cast<int>(Cue::battle_lead) + i);
        Stereo spatial{}, back{};
        auto& ahead = battle_cues[i];
        assert(stereo_cue(ahead, cue, {0, 0, 1}, 0.65, ready));
        assert(stereo_cue(back, cue, {0, 0, -1}, 0.65, ready));
        assert(energy(ahead, 0) > 0 && crossings(back, 0) < crossings(ahead, 0));
        assert(hrtf.render(spatial, cue, {1, 0.2, 1}, 0.65, ready));
        assert(energy(spatial, 1) > energy(spatial, 0));
        for (size_t earlier = 0; earlier < i; ++earlier) assert(battle_cues[earlier] != ahead);
    }

    assert(energy(battle_cues[1], 0) == energy(battle_cues[1], 1));
    assert(energy(battle_cues[2], 0) == energy(battle_cues[2], 1));
    assert(crossings(battle_cues[2], 0) > 2 * crossings(battle_cues[1], 0));
    assert(energy(battle_cues[1], 0) > energy(battle_cues[0], 0));
    assert(energy(battle_cues[2], 0) > energy(battle_cues[0], 0));

    // The meter's approach notes change pitch through each output path.
    for (const bool spatial : {false, true}) {
        Stereo low{}, high{};
        const Bearing forward{0, 0, 1};
        if (spatial) {
            assert(hrtf.render(low, Cue::battle_lead, forward, 0.65, ready, 0.85));
            assert(hrtf.render(high, Cue::battle_lead, forward, 0.65, ready, 1.13));
        } else {
            assert(stereo_cue(low, Cue::battle_lead, forward, 0.65, ready, 0.85));
            assert(stereo_cue(high, Cue::battle_lead, forward, 0.65, ready, 1.13));
        }
        const auto rising = [](const Stereo& pcm) {
            int count = 0;
            for (int i = 600; i < 1400; ++i)
                if (pcm[i * 2] > 0 && pcm[(i - 1) * 2] <= 0) count++;
            return count;
        };
        assert(rising(high) > rising(low));
    }

    // The build runner sets SDL_AUDIO_DRIVER=dummy for this process only.
    // The real SDL driver callback consumes the pre-rendered PCM.
    volatile LONG generation[output_lanes + 1] = {1};
    Device device(generation);
    assert(device.open(root + L"\\SDL3.dll", 1));
    std::this_thread::sleep_for(std::chrono::milliseconds(20));
    assert(device.callbacks() == 0);
    assert(!device.publish(2, left));
    assert(device.publish(1, left));
    for (int i = 0; i < 40 && device.submitted() == 0; ++i) std::this_thread::sleep_for(std::chrono::milliseconds(5));
    assert(device.submitted() > 0);
    InterlockedExchange(generation, 0);
    std::this_thread::sleep_for(std::chrono::milliseconds(25));
    const auto stopped = device.submitted();
    const auto revoked = device.callbacks();
    std::this_thread::sleep_for(std::chrono::milliseconds(25));
    assert(device.submitted() == stopped && device.callbacks() == revoked && !device.publish(1, right));
    InterlockedExchange(generation, 2);
    assert(device.publish(2, battle_cues.back()));
    for (int i = 0; i < 40 && device.submitted() == stopped; ++i) std::this_thread::sleep_for(std::chrono::milliseconds(5));
    assert(device.submitted() > stopped);
    for (int i = 0; i < 80 && device.submitted() < stopped + render_frames; ++i)
        std::this_thread::sleep_for(std::chrono::milliseconds(5));
    assert(device.submitted() == stopped + render_frames);
    const auto completed = device.callbacks();
    std::this_thread::sleep_for(std::chrono::milliseconds(25));
    assert(device.callbacks() == completed);
    Stereo wall{}, foot{};
    assert(stereo_cue(wall, Cue::wall_south, {0, 0, -1}, 0.55, ready));
    assert(stereo_cue(foot, Cue::footstep, {0, -1, 0.15}, 0.55, ready));
    assert(energy(foot, 0) > 0 && foot != wall);
    assert(hrtf.render(up, Cue::footstep, {-1, -0.2, 0}, 0.55, ready));
    assert(energy(up, 0) > energy(up, 1));
    const int foot_frames = sample_frames(Cue::footstep, 1.0);
    assert(navigation_clip(Cue::footstep).size() == 551);
    assert(foot[0] == sample16(ffpr::footstep[0] / 32767.0 * 0.55 * std::sqrt(0.5)));
    assert(std::all_of(foot.begin() + 2 * foot_frames, foot.end(), [](auto value) { return value == 0; }));
    Stereo dash_foot{}, hrtf_dash{};
    assert(stereo_cue(dash_foot, Cue::footstep, {0, -1, 0.15}, 0.55, ready, 1.2));
    assert(hrtf.render(hrtf_dash, Cue::footstep, {0, -1, 0.15}, 0.55, ready, 1.2));
    assert(dash_foot.size() < foot.size());
    assert(energy(dash_foot, 0) > 0 && energy(hrtf_dash, 0) > 0);
    Stereo rear_foot{};
    assert(stereo_cue(rear_foot, Cue::footstep, {0, 0, -1}, 0.55, ready));
    assert(rear_foot.size() > foot.size());
    const auto crossings = [](Cue cue, int first, int end, double pitch = 1.0) {
        int count = 0;
        for (int i = first + 1; i < end; ++i)
            if (cue_sample(cue, i, pitch) > 0 && cue_sample(cue, i - 1, pitch) <= 0) ++count;
        return count;
    };
    assert(navigation_clip(Cue::beacon_pulse).size() == 1323);
    assert(sample_frames(Cue::beacon_pulse, route_rear_pitch) > sample_frames(Cue::beacon_pulse, 1.0));
    assert(crossings(Cue::beacon_pulse, 192, 1824, route_rear_pitch) <
        crossings(Cue::beacon_pulse, 192, 1824));
    const int first_note = crossings(Cue::beacon_arrival, 192, 1248);
    const int second_note = crossings(Cue::beacon_arrival, 1632, 2688);
    const int third_note = crossings(Cue::beacon_arrival, 3072, 4128);
    assert(first_note > 0 && first_note < second_note && second_note < third_note);
    struct WallCase { Cue cue; Bearing bearing; size_t source_frames; };
    for (const auto& [cue, bearing, source_frames] : std::array<WallCase, 4>{{
        {Cue::wall_north, {0, 0, 1}, 4425}, {Cue::wall_east, {1, 0, 0}, 4374},
        {Cue::wall_west, {-1, 0, 0}, 4388}, {Cue::wall_south, {0, 0, -1}, 4410}
    }}) {
        assert(navigation_clip(cue).size() == source_frames);
        for (const bool spatial : {false, true}) {
            assert(spatial ? hrtf.render(wall, cue, bearing, 0.55, ready) : stereo_cue(wall, cue, bearing, 0.55, ready));
            const auto frames = sample_frames(cue, !spatial && bearing.forward < 0 ? rear_pitch : 1.0);
            assert(wall.size() == 2 * frames);
            if (bearing.right > 0) assert(energy(wall, 1) > energy(wall, 0));
            if (bearing.right < 0) assert(energy(wall, 0) > energy(wall, 1));
            // The imported waveform is spatialized as a full loop.
            for (int channel = 0; channel < 2; ++channel) {
                const auto seam = std::abs(wall[channel] - wall[2 * (frames - 1) + channel]);
                int steepest = 0;
                for (int i = 1; i < frames; ++i)
                    steepest = std::max(steepest, std::abs(wall[2 * i + channel] - wall[2 * (i - 1) + channel]));
                assert(seam <= steepest * 2 + 8);
            }
        }
    }
    // Check the exact gain curve used by the callback independently of SDL
    // buffer scheduling. An extended deadline must recover without a jump.
    static_assert(wall_lease_ms == 3500 && wall_fade_frames == 24000);
    int level = wall_fade_frames;
    assert(wall_level(level, rate) == level);
    for (int remaining = wall_fade_frames; remaining >= 0; --remaining) {
        level = wall_level(level, remaining);
        assert(level == remaining);
    }
    level = wall_fade_frames / 4;
    const int raised = wall_level(level, rate * 3);
    assert(raised > level && raised - level == wall_attack_step);
    for (int i = 0; i < 256; ++i) level = wall_level(level, rate * 3 - i);
    assert(level == wall_fade_frames);

    InterlockedExchange(generation + output_lanes, static_cast<LONG>(unix_ms() + 650));
    for (const int lane : {wall_north, wall_east, wall_south, wall_west}) {
        const LONG epoch = lane + 10;
        InterlockedExchange(generation + lane, epoch);
        assert(device.publish(epoch, wall, lane));
    }
    const int beforeLoop = device.submitted();
    std::this_thread::sleep_for(std::chrono::milliseconds(160));
    assert(device.submitted() - beforeLoop > cue_frames);
    for (const int lane : {wall_north, wall_east, wall_south, wall_west}) assert(device.position(lane) > 0);
    InterlockedExchange(generation + wall_east, 0);
    InterlockedExchange(generation + player_step_begin, 4);
    InterlockedExchange(generation + player_step_begin + 1, 5);
    InterlockedExchange(generation + impact, 6);
    assert(device.publish(4, foot, player_step_begin));
    assert(device.publish(5, dash_foot, player_step_begin + 1));
    Stereo impact_samples{};
    assert(stereo_cue(impact_samples, Cue::wall_bump, {1, 0, 0}, 0.55, ready));
    assert(device.publish(6, std::move(impact_samples), impact));
    std::this_thread::sleep_for(std::chrono::milliseconds(25));
    assert(device.position(player_step_begin) > 0 && device.position(player_step_begin + 1) > 0);
    assert(device.position(impact) > 0);
    const int eastStopped = device.position(wall_east);
    const int southContinuing = device.position(wall_south);
    std::this_thread::sleep_for(std::chrono::milliseconds(35));
    assert(device.position(wall_east) == eastStopped && device.position(wall_south) != southContinuing);
    std::this_thread::sleep_for(std::chrono::milliseconds(500));
    const auto expired = device.callbacks();
    std::this_thread::sleep_for(std::chrono::milliseconds(25));
    assert(device.callbacks() == expired);
    {
        // Battle count-in: two ticks 300 ms apart, then the strike, at exact
        // frames. Ticks already in the past are dropped; a past strike fails.
        const int strike = rate * 660 / 1000, interval = rate * 300 / 1000;
        const auto onset = [](const Stereo& clip, int from) {
            for (int i = from; i < static_cast<int>(clip.size() / 2); ++i)
                if (clip[2 * i] != 0) return i;
            return -1;
        };
        Stereo clip{};
        assert(count_in(clip, Cue::battle_power, 0.65, strike, 2, interval, ready));
        assert(clip.size() / 2 > static_cast<size_t>(strike));
        const int first = onset(clip, 0), second = onset(clip, strike - interval - 8), hit = onset(clip, strike - 8);
        assert(first >= strike - 2 * interval && first < strike - 2 * interval + 8);
        assert(second >= strike - interval && second < strike - interval + 8);
        assert(hit >= strike && hit < strike + 8);
        Stereo tick_only{}, strike_only{};
        assert(stereo_cue(tick_only, Cue::battle_lead, {0, 0, 1}, 0.65 * count_in_tick_level, ready));
        assert(stereo_cue(strike_only, Cue::battle_power, {0, 0, 1}, 0.65, ready));
        const auto peak = [](const Stereo& c) { int p = 0; for (auto s : c) p = std::max(p, std::abs(int(s))); return p; };
        assert(peak(tick_only) < peak(strike_only));
        Stereo late{};
        assert(count_in(late, Cue::battle_power, 0.65, interval / 2, 2, interval, ready));
        assert(onset(late, 0) >= interval / 2 && onset(late, 0) < interval / 2 + 8);
        assert(!count_in(late, Cue::battle_power, 0.65, -1, 2, interval, ready));
        // Calibration metronome: 16 equal strikes 500 ms apart, ending 10 s out.
        const int beat = rate / 2, last = rate * 10;
        Stereo metronome{};
        assert(count_in(metronome, Cue::battle_power, 0.65, last, 15, beat, ready, true));
        for (int k = 15; k >= 0; --k) {
            const int at = last - k * beat, found = onset(metronome, at - 8);
            assert(found >= at && found < at + 8);
            const Stereo one(metronome.begin() + 2 * at, metronome.begin() + 2 * at + strike_only.size());
            assert(peak(one) == peak(strike_only));
        }
    }
    std::puts("Verified the battle count-in: two softer ticks and the strike at exact frames, past ticks dropped, and the 16-beat calibration metronome.");
    std::puts("Verified the FFPR footstep sample and four wall samples with HRTF placement and stereo rear pitch.");
    std::puts("Verified periodic stereo/HRTF seams, concurrent footstep and wall voices, the 500 ms wall fade and independent expiry.");
    std::printf("Verified built-in HRTF, full rear-pitch fallback and SDL dummy output generation. Loopback init %.1f ms, five cues %.1f ms.\n",
        std::chrono::duration<double, std::milli>(initialized - begin).count(),
        std::chrono::duration<double, std::milli>(rendered - initialized).count());
}
