#pragma once

#include "spatial-cue.hpp"
#include <windows.h>
#include <AL/al.h>
#include <AL/alc.h>
#include <AL/alext.h>
#include <cstring>
#include <string>

namespace wqa::audio {
class Hrtf {
#define WQA_AL(X) X(alcGetProcAddress) X(alcIsExtensionPresent) X(alcCreateContext) X(alcDestroyContext) \
    X(alcCloseDevice) X(alcGetIntegerv) X(alcGetString) X(alGenBuffers) X(alBufferData) X(alGenSources) \
    X(alSourcei) X(alSourcef) X(alSource3f) X(alSourcePlay) X(alSourceStop) X(alDistanceModel) X(alGetError) X(alListenerf)
#define FIELD(name) decltype(&::name) name##_ = nullptr;
    WQA_AL(FIELD)
#undef FIELD
    HMODULE library_ = nullptr;
    ALCdevice* device_ = nullptr;
    ALCcontext* context_ = nullptr;
    LPALCRENDERSAMPLESSOFT render_ = nullptr;
    PFNALCSETTHREADCONTEXTPROC set_thread_ = nullptr;
    ALuint source_ = 0;
    std::array<ALuint, static_cast<int>(Cue::count)> buffers_{};
    bool available_ = false;

public:
    Hrtf() = default;
    Hrtf(const Hrtf&) = delete;
    Hrtf& operator=(const Hrtf&) = delete;
    ~Hrtf() {
        if (context_) {
            set_thread_(nullptr);
            alcDestroyContext_(context_);
        }
        if (device_) alcCloseDevice_(device_);
        if (library_) FreeLibrary(library_);
    }

    template<class Ready>
    bool open(const std::wstring& path, Ready ready) {
        if (!ready() || GetModuleHandleW(L"soft_oal.dll")) return false;
        library_ = LoadLibraryExW(path.c_str(), nullptr, LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32);
        if (!library_) return false;
#define BIND(name) name##_ = reinterpret_cast<decltype(name##_)>(GetProcAddress(library_, #name)); if (!name##_) return false;
        WQA_AL(BIND)
#undef BIND
        if (!ready() || !alcIsExtensionPresent_(nullptr, "ALC_SOFT_loopback") ||
            !alcIsExtensionPresent_(nullptr, "ALC_EXT_thread_local_context")) return false;
        const auto loopback = reinterpret_cast<LPALCLOOPBACKOPENDEVICESOFT>(alcGetProcAddress_(nullptr, "alcLoopbackOpenDeviceSOFT"));
        const auto format = reinterpret_cast<LPALCISRENDERFORMATSUPPORTEDSOFT>(alcGetProcAddress_(nullptr, "alcIsRenderFormatSupportedSOFT"));
        render_ = reinterpret_cast<LPALCRENDERSAMPLESSOFT>(alcGetProcAddress_(nullptr, "alcRenderSamplesSOFT"));
        set_thread_ = reinterpret_cast<PFNALCSETTHREADCONTEXTPROC>(alcGetProcAddress_(nullptr, "alcSetThreadContext"));
        const auto name_at = reinterpret_cast<LPALCGETSTRINGISOFT>(alcGetProcAddress_(nullptr, "alcGetStringiSOFT"));
        if (!loopback || !format || !render_ || !set_thread_ || !name_at || !ready()) return false;
        device_ = loopback(nullptr);
        if (!device_ || !alcIsExtensionPresent_(device_, "ALC_SOFT_HRTF") ||
            !format(device_, rate, ALC_STEREO_SOFT, ALC_SHORT_SOFT)) return false;
        ALCint sets = 0;
        alcGetIntegerv_(device_, ALC_NUM_HRTF_SPECIFIERS_SOFT, 1, &sets);
        ALCint builtin = -1;
        for (ALCint i = 0; i < std::min<ALCint>(sets, 64); ++i) {
            const auto name = name_at(device_, ALC_HRTF_SPECIFIER_SOFT, i);
            if (name && std::strcmp(name, "Built-In HRTF") == 0) {
                builtin = i;
                break;
            }
        }
        if (builtin < 0 || !ready()) return false;
        const ALCint options[] = {ALC_FREQUENCY, rate, ALC_FORMAT_CHANNELS_SOFT, ALC_STEREO_SOFT,
            ALC_FORMAT_TYPE_SOFT, ALC_SHORT_SOFT, ALC_HRTF_SOFT, ALC_TRUE, ALC_HRTF_ID_SOFT, builtin, 0};
        context_ = alcCreateContext_(device_, options);
        if (!context_ || !ready() || !set_thread_(context_)) return false;
        ALCint enabled = 0;
        alcGetIntegerv_(device_, ALC_HRTF_SOFT, 1, &enabled);
        const auto name = alcGetString_(device_, ALC_HRTF_SPECIFIER_SOFT);
        if (!enabled || !name || std::strcmp(name, "Built-In HRTF") != 0 || !ready()) return false;
        std::array<std::int16_t, cue_frames> mono{};
        alGenBuffers_(static_cast<ALsizei>(buffers_.size()), buffers_.data());
        for (int cue = 0; cue < static_cast<int>(Cue::count); ++cue) {
            if (!ready()) return false;
            const auto sound = static_cast<Cue>(cue);
            const auto clip = navigation_clip(sound);
            if (!clip.empty() && !wall_loop(sound)) {
                alBufferData_(buffers_[cue], AL_FORMAT_MONO16, clip.data(), static_cast<ALsizei>(clip.size_bytes()), ffpr::rate);
                continue;
            }
            if (wall_loop(sound)) {
                // Resample one full period before HRTF to keep SDL's
                // repeated spatial buffer phase-aligned at 48 kHz.
                const int frames = sample_frames(sound, 1.0);
                std::vector<std::int16_t> period(frames);
                for (int i = 0; i < frames; ++i) {
                    if ((i % 128) == 0 && !ready()) return false;
                    period[i] = sample16(cue_sample(sound, i, 1.0));
                }
                if (!ready()) return false;
                alBufferData_(buffers_[cue], AL_FORMAT_MONO16, period.data(), frames * sizeof(std::int16_t), rate);
                continue;
            }
            for (int i = 0; i < cue_frames; ++i) {
                if ((i % 128) == 0 && !ready()) return false;
                mono[i] = sample16(cue_sample(sound, i, 1.0));
            }
            if (!ready()) return false;
            alBufferData_(buffers_[cue], AL_FORMAT_MONO16, mono.data(), static_cast<ALsizei>(sizeof(mono)), rate);
        }
        if (!ready()) return false;
        alDistanceModel_(AL_NONE);
        alGenSources_(1, &source_);
        alSourcei_(source_, AL_SOURCE_RELATIVE, AL_TRUE);
        alSourcef_(source_, AL_MAX_GAIN, 4.0f);
        available_ = alGetError_() == AL_NO_ERROR && ready();
        return available_;
    }

    template<class Ready>
    bool render(Stereo& output, Cue cue, Bearing p, double gain, Ready ready, double rate_scale = 1.0,
                bool navigation = false) {
        if (!available_ || !ready()) return false;
        alSourceStop_(source_);
        // Apply FFPR's output boost only to navigation. The reused loopback
        // context may render a battle or cave cue immediately afterward.
        alListenerf_(AL_GAIN, navigation ? 2.0f : 1.0f);
        if (navigation && cue == Cue::wall_bump) gain *= 2.0;
        alSourcei_(source_, AL_BUFFER, static_cast<ALint>(buffers_[static_cast<int>(cue)]));
        alSource3f_(source_, AL_POSITION, static_cast<float>(p.right), static_cast<float>(p.up), static_cast<float>(-p.forward));
        alSourcef_(source_, AL_GAIN, static_cast<float>(gain));
        alSourcef_(source_, AL_PITCH, static_cast<float>(rate_scale));
        const bool loop = wall_loop(cue);
        const int period = sample_frames(cue, rate_scale);
        const int frames = period + (loop ? 0 : render_frames - cue_frames);
        output.resize(2 * frames);
        alSourcei_(source_, AL_LOOPING, loop ? AL_TRUE : AL_FALSE);
        if (!ready()) return false;
        alSourcePlay_(source_);
        if (loop) {
            // Discard one period so the looping PCM starts with a settled
            // spatial filter history. The SDL callback repeats exactly one period.
            for (int i = 0; i < period; i += 128) {
                if (!ready()) return false;
                render_(device_, output.data(), std::min(128, period - i));
            }
        }
        for (int i = 0; i < frames; i += 128) {
            if (!ready()) return false;
            render_(device_, output.data() + i * 2, std::min(128, frames - i));
        }
        return alGetError_() == AL_NO_ERROR && ready();
    }
};
#undef WQA_AL
}
