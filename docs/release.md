# Release procedure

The owner authorized public source and GitHub downloads on November27. The current public mod release is **1.0.0**, tag **v1.0.0**. It corrects the owner's intended release label; the initial0.5.0 public/private assets are withdrawn after verified replacement. The reusable setup has its own version **1.0.0**. Routine fixes still use focused local deployment; rebuild setup only when its acquisition, compatibility or offline control contract changes. Publishing future releases remains a deliberate release action, rather than a build side effect.

## Source and player guide

Use the actual C: project and the owner's bladestorm360/WendyQuestAccess remote. Review current content and all newly public history for original game bodies, assets, saves, logs and credentials before changing visibility. Original mod additions, factual source locators and insertion recipes are eligible; game inputs and generated geometry stay outside every Git tree and release.

README.md is the canonical complete player guide and GitHub landing page. Keep FFPR Core's Purpose, Known Issues, Install, Keys and Credits headings. Start with a basic feature list; include every current default input and NVDA focus mode (NVDA+Space bar). Do not add named puzzles, mechanics, walkthroughs or ending details. tests/readme.test.cjs checks headings, bindings and the relevant spoiler exclusions. tools/package-release.py derives the matching accessible labeled-row ReadMe.txt; the downloaded payload installs it alongside ThirdPartyNotices.txt. No second hand-maintained guide is used.

## Clean build and dependencies

Freeze a clean committed source revision. build.ps1 takes the verified PRISM archive and audio SDK, using tools/run-build.py with one512MB enforced process tree, below-normal priority and bounded CPU. For a public release, reproduce that build from a fresh source export with VerifySpeechPipe and VerifyAudio, compare the authored bundle/data and record binary provenance. PRISM0.18.3, SDL3.4.4, OpenAL Soft1.25.2 and FFPR audio inputs remain pinned by tools/build.py. Keep licenses and corresponding-source/HRTF notices. installer/build-runtime.ps1 separately compiles the x64 static-CRT local installer utility through the same admission runner; do not nest its runner within another reserved tree.

The source-only Windows workflow checks the guide, JavaScript syntax, online metadata/archive/current-state fixtures and native installer utility compilation without game files. Full payload construction needs the pinned external SDK inputs. Real installation/bake and native game-function fixtures additionally require the owner's supported Steam installation and external originals. CI does not claim those private-input checks.

## Online setup and versioned package

From the clean checkpoint, run tools/package-release.py through tools/run-build.py, with --version1.0.0, a fresh --stage outside Git under the C: analysis workspace and --output pointing to dist/WendyQuestAccess-1.0.0-payload.zip. The owner explicitly authorized removal of the obsolete private test ZIP after V1.0 verification. The builder refuses dirty source and existing output. It never tags, uploads, publishes or launches the game.

The stage contains the standalone WendyQuestAccessSetup.exe, versioned payload bytes, canonical ReadMe.txt, ThirdPartyNotices.txt, SHA256SUMS.txt and local manifests/receipts. Publish only the setup, versioned payload ZIP, two guides/notices and checksums. The payload ZIP contains release.json, engine.cjs, bake.cjs, recipes.json, WendyQuestInstallRuntime.exe and the mod payload. It contains no original game script, map JSON, derived geometry, artwork, saves or game runtime DLLs. Copy/literal recipes retain original game ranges as references; the local baker reads the player's own pinned data.

The setup embeds only a small offline control archive (engine and utility), the baseline compatibility manifest and fallback guide. See [installer ownership](installer.md) for transport, no-download, path limits, journal and receipt contracts. Later compatible payload versions can reuse the exact same setup EXE; include it in each latest release so the permanent latest/download link keeps working. Increase minimumSetup only for an actual contract change. Do not mutate published payload bytes under an existing version/tag.

## Exact verification

Run tests/check-online-installer.ps1 with an outside-Git Output and the final Stage. Its fixture transport is compiled only into OnlineHarness.exe, never the distributed setup. Run tests/public-installer.test.py on a new isolated mirror and tests/installer-package.test.py for the final standalone controls/runtime-option isolation. Verify:

- Fresh install and upgrade from the actual previous installation; exact16 native,48 payload and241 locally generated geometry identities, with16 original recovery scripts.
- Healthy current release: one metadata check, zero payload fetches, no temporary work directory or installation writes. A missing owned file requests repair; downgrade is refused without fetching.
- A later compatible payload updates using the unchanged setup code. Verify/remove work offline with no release lookup.
- Corrupt/truncated/oversized ZIPs, duplicate/escaping/device paths, bad asset URLs/digests, wrong game/runtime and closed-game lease failures stop before mutation.
- Unknown/externally changed files are preserved. Unicode/spaces, inherited Node options isolation, canonical original recovery, save/settings sentinels and accessible keyboard controls remain correct.
- Actual abrupt mutation failure restores the full previous installation, including the root installed-release receipt, on the next run. Ordinary failures also restore before reporting. Interrupted staging and unsafe journals retain their existing checks.

Re-run affected gameplay fixtures when gameplay code changes; otherwise retain revision-matched coverage with exact unchanged-file evidence. Game execution/control and live capture require their separate permission. Fixture timing is not real-game responsiveness.

## Security and publication

Verify trusted dependency hashes/signatures and the final compiler inputs. Sign with an owner-controlled trusted certificate if available, inner binaries before the outer setup; never invent a signature. No suitable certificate is currently available, so the README discloses the unsigned installer. Scan the exact setup, payload ZIP and expanded package with current Microsoft Defender, recording scanner signature, engine/definition versions, time, hashes and results. A clean scan does not guarantee reputation acceptance. Do not disable protections or strip download-origin metadata.

Commit/push the release source and verify origin/main. Record the clean-checkout and exact-payload evidence. Create the immutable v1.0.0 source tag and a draft release; upload only the five approved assets. Download the draft assets through GitHub and compare their exact hashes before public availability. Change repository visibility under the owner's explicit authorization, publish the stable/latest release, then check anonymous release metadata, asset SHA/size, the real shipped setup download/install path and the complete rendered root README. No authentication or repository token belongs in the installer.

## Local deployment and closure

With the game closed, use the final setup at the established Steam target. Verify all installed identities, root release receipt and16 originals; compare saves and browser-backed preferences before/after. Re-run installation to prove the real endpoint's up-to-date result. Refresh only the sole optional recovery copy after success. Keep the canonical native recovery directory in the game; the root release receipt is separate from that schema.

Consolidate reproducible commands, source/asset hashes, verification limits, public URL/ref and scanner evidence in the existing release-final/verification.json and defender.txt. Update the ordered checkpoint, release/deployment records and memory. Push and verify closure. Remove disposable source exports, expanded packages, isolated mirrors, test outputs and build/stage files; keep final distribution assets and the one optional recovery. Preserve unique source/research inputs. Remove superseded0.5 public/private distribution files after the V1.0 replacement verifies. Unconfirmed physical audio/gameplay and the old intermittent cave-input issue remain separate from installer verification.

## V0.5 verified private artifact

Historical record: the owner subsequently authorized removing this obsolete private-test ZIP after V1.0 verification.

Completed November24 at frozen source58ec36400d56e2fa5ba94e42a453f0a0dd8ec202. Archive dist/Wendy Quest Screen Reader V0.5-test-build.zip is5,788,412bytes, SHA2568a582bdd4433d499862d926bb40e503effc971836713ce94ec4e14e7ae973416; metadata0.5.0-test-build, development false. README/embedded/plain guide and version resources match. The final archive, executable and expanded embedded payload pass signed Microsoft Defender scans; the original executable is unsigned, as disclosed. Its four outer files contain no game data or private logs.

Canonical bounded builds, native pipe/audio checks, full current narration/field/input and matching NW, full standalone install/update/repair/remove/interruption rollback, path/corruption/unknown protection, runtime-option isolation and keyboard accessibility checks pass. The exact distributed executable was then installed and verified at the established Steam target.46 payload/16 native/241 geometry,16 canonical originals,five save/config files and sole refreshed recovery are verified. The user's extra uninstall/failure-rollback requirement is covered by the existing Remove mod option and ordinary-error recovery; the hard process-exit case proves journal recovery to the exact prior installation.

Consolidated verification/security/local rehearsal/cleanup evidence: C:/Games/Dev/WendyQuestAccess-analysis/wendy-release-final/verification.json, privateTestV05_20261124, and its existing defender.txt. Expanded release stage/rehearsal/work/.build and obsolete0.0.0-dev ZIP were removed. The final requested ZIP and one optional latest recovery remain. Publication, uploads, a release tag and repository visibility changes were not performed. The disclosed intermittent cave-input issue and complete physical gameplay/audio confirmation remain private-test limitations, not waived success claims.


## V0.5 verified public release

Historical record: the owner subsequently corrected this label to V1.0 and requested removal of the superseded release assets.

At initial publication, stable/latest v0.5.0 was frozen at a1431561ead3f39a505c72d578b39ba057f83a18. Setup1.0.0 is207872bytes/SHA25614466e1ee9fe97948adca13949cde68815dda69b86d16161a8fe62e91c1fd130; WendyQuestAccess-0.5.0-payload.zip is5979259bytes/SHA256e711476bc8b9882a4ed8584c5a9c802b7cc75d1ea89a1f382a92d5a3daa3955f. The guide/notices/checksums accompany them. [Current replacement downloads](https://github.com/bladestorm360/WendyQuestAccess/releases/tag/v1.0.0) and complete GitHub root README are verified without authentication.

All four ordered release systems pass. The source audit covers382 commits/4,224 local blobs including unreachable objects (203367904bytes), with no suspect original game bodies/assets or credential patterns; subsequent closure changes are authored factual documentation only. The clean-source build/native checks,37 online fixture cases, full isolated updater/recovery/previous-build rehearsal, exact public installer/endpoints, matching NW smoke, current signed Defender scans and local deployment/save/settings/recovery readback pass. [Deployment and evidence](deployment.md#november27-public-github-installer-release) distinguish the unchanged gameplay implementation, exact new distribution, known input issue and physical gameplay limits. The first temporary scratch path and already-patched native input were corrected in runtime fixture invocation; its canonical-stock rerun passes. No failed fixture is counted as passing evidence.

Keep these published bytes/tag immutable. Future compatible mod versions reuse this setup and versioned payload naming; increment release metadata and include the setup asset in each latest release. Changes to compatibility/online/offline controls require a new verified setup version. Routine local fixes still do not repackage the installer. The November24 private-test ZIP was subsequently removed at the owner's explicit request during the V1.0 correction.


## V1.0 corrected public release

The owner intended V1.0. Current stable/latest v1.0.0 is frozen at71f3f1466fa47e4d974f5f1ffcac98a6b64aa405. Setup1.0.0 remains independently versioned:207872bytes/SHA256a2c30faf321009c9567551e1a9f8e1d83ae4f83ce541dea0e4c8a8a6b8e7edb4. WendyQuestAccess-1.0.0-payload.zip is5979253bytes/SHA2562793b5b34aaac3763a4339753c121a15546f3429fe1a3d3321060519957ab39f. [Current downloads](https://github.com/bladestorm360/WendyQuestAccess/releases/tag/v1.0.0) include the matching ReadMe/notices/checksums.

This is a version/guide correction. Exact inventory proves all gameplay code/190 recordings, installer engine/baker/recipes/helper, original native fingerprints/transforms and geometry match a143156; only the managed ReadMe changes. Reused binaries are verified against the installed/public hashes; no native or gameplay rebuild was needed. The README/key check, accessible installer shell, current signed Defender scans of exact setup/ZIP/expanded package, authenticated draft and anonymous public download/digest/README checks pass. The unchanged37-case/full recovery/runtime coverage remains source-matched rather than repeated unnecessarily.

The actual existing installation upgrades0.5→1.0 through the public endpoint; Verify passes, and both refreshed and previous reusable setup report1.0.0 current without package downloads or writes. Plan0565a0b7f5dc5f6957a1048d5fd891d197ec100bb6f5aed462f6dd32f4eb728b has48 payload/16 native/241 geometry,16 originals,five unchanged save/config and nine unchanged browser-settings files. The sole recovery matches. Superseded0.5 release/assets are deleted (release API404), and both old local0.5 ZIPs are deleted under explicit owner authorization. Git/source history is preserved. Only the five current V1.0 distribution assets remain.138 generated/obsolete files/56680544 logical bytes are cleaned; final readback passes. Existing release-final/verification.json v10Release20261127 and defender.txt retain all receipts, provenance, exact security and preservation evidence. Known gameplay/audio limits remain unchanged; no game was launched or controlled.


## Manual supplement procedure

With a clean checkpoint and exact published payload SHA, run tools/package-manual.py through tools/run-build.py, passing --payload, --sha256, a fresh outside-Git --stage and the versioned dist/WendyQuestAccess-1.0.0-manual.zip --output. It compiles only the shared-core console and packages the exact immutable public payload plus command files/current canonical guide/notices/checksums. No native or gameplay build is required. The manual artifact records its own source revision separately from the original payload/tag identity.

Run the shared37-case installer/guide checks and tests/manual-installer.test.py against a fresh outside-Git mirror. Confirm actual Install/Remove command quoting/prompting, exact files, compatible receipt, current/Verify without the ZIP, repair/adoption, corruption/build/launcher lease/foreign-file/downgrade protection and online Verify interoperability. Reuse exact unchanged engine/runtime/recovery evidence. Scan the final manual ZIP/extracted files/console with current verified Defender. Upload the new supplement to existing V1.0 only after checks; download/hash it through GitHub, then refresh standalone ReadMe.txt and SHA256SUMS.txt, preserving original setup/payload identities. The old online package is not rebuilt just to update documentation.

Verify anonymous supplement/downloadable guide/repository guide and original asset SHA/size. Deploy the manual distribution locally; the unchanged installed mod can be checked read-only/current with the new tool. Consolidate evidence in the existing release-final record, preserve the sole recovery and remove exact disposable staging/test outputs. Game launch/control/capture remain separate.


## Verified V1.0 manual supplement

The existing V1.0 release now includes [WendyQuestAccess-1.0.0-manual.zip](https://github.com/bladestorm360/WendyQuestAccess/releases/download/v1.0.0/WendyQuestAccess-1.0.0-manual.zip):6149133bytes/SHA256682f64af2209b71937c297811bd873d8027c379870c6ad6274a9862d6f22249c, manual source d00081921420733531466f1a170b449b9a101bf8. The console hash is86dfd87a9a89e958436fb5c9268d8799590e457c89af4e8b60aa030611b509dc. It contains eight files, including the exact original public payload, three CRLF command files, current guide/notices and its own checksums. Standalone release/repository/manual guides contain full instructions; release ReadMe SHA2569094d6061785ae592b9f92ecd67ebc3722f9434a51553dd16e2d38d46fb20e50. Original GUI installer/payload bytes and v1.0.0 source tag stay immutable. The supplement has its own source provenance; Root release checksums cover five content assets; the release page also includes the checksum file.

Exact manual stock-mirror lifecycle/protection/repair/receipt/online interoperability, shared37-case/source-only/GUI checks, current signed exact Defender scans and anonymous downloaded ZIP/guide/checksum identity pass. Downloaded manual Verify/current and existing online current at the actual target leave all managed files, canonical originals, five saves/configs and nine browser-settings witnesses unchanged. No game is launched. Existing engine/runtime/rollback coverage is reused through exact unchanged hashes, rather than rebuilding or repeating unrelated gameplay tests.

347 generated files/214849943 logical bytes are removed; six current dist assets, full consolidated evidence, reusable analysis scripts and the sole recovery remain. Post-cleanup guide/distribution/original-payload/installation/recovery checks pass. Existing release-final/verification.json manualRelease20261127 and defender.txt retain all receipts, hashes, limits and corrected fixture failures. No further required work remains.

## December 3 tester pull request review

Reviewed four open pull requests against `main` at `64454ae`. The compatibility issue warrants the first patch. The other requests can be evaluated independently of that fix.

### Crispy Ruins and the pathfinder

The V1.0 installer generates Crispy Ruins geometry from the player's game data. The archived native Map 016 matched the V1.0 input hash, and the archived `16.wqg` matched the installation plan's SHA-256 `292ed28f49941bfa6e2934d7ca0d673e3d209a9f74fe27d4760fdd3a02096f8c`. The V1.0 plugin in the verified payload contains the incompatible `Array.at()` call. [V1.0 package evidence](#v10-corrected-public-release) · [Installer and geometry ownership](installer.md)

The November 27 consumed-floor-event change reads the last branch-stack item using `Array.at()`. The game runs NW.js 0.48.4 with Chromium 85, and Chromium added that method in version 92. When a qualifying active floor page is scanned, the exception aborts the renderer's snapshot before the worker receives a route request. The field handler speaks “Map information unavailable.” Differences in mod revision or active event pages can explain why the symptom only appeared in some playthroughs. [Consumed-event scanner](../src/world/consumed-events.js) · [Field request handler](../src/world/field.js) · [NW.js version](https://nwjs.io/blog/v0.48.4/) · [V8 API support](https://v8.dev/features/at-method)

- Reproduction used archived game inputs and the production snapshot code under the bounded runner, with `Array.at()` removed in the test process. Crispy Ruins event 27, first page, triggered the reported `TypeError` during capture. Both browsing and routing snapshots failed from the entry position. The closed-door fixture and a world-map state also reproduced the exception.
- Applying only PR #3's last-item indexing change in memory restored the same snapshots as the modern-runtime baseline. The production solver returned a ready route to the beach from the open side and an unreachable result from the opposite side when the door was closed. The existing closed-door explanation still applied. [Crispy Ruins door behavior](navigation.md#closed-return-from-crispy-ruins-after-mech-double)
- With that single replacement and the API still absent, the existing consumed-event test passed 1,002 branch-state checks and captured all 239 maps. This review used offline fixtures. The PR author reports a successful in-game retest on affected maps. [Consumed-event fixture](../tests/consumed-events.test.cjs) · [PR #3 test report](https://github.com/bladestorm360/WendyQuestAccess/pull/3)

### Recommendations by PR

- **PR #3, map information unavailable** (`94fbe9e`). Take the last-item indexing change and a regression that exercises the capture path with `Array.at()` absent. The proposed static API check is a supplement to that regression. Review the expanded logging separately, since it changes diagnostics and snapshot failure handling. [PR #3](https://github.com/bladestorm360/WendyQuestAccess/pull/3)
- **PR #4, destination list positions** (`7fadafa`). When Speech → Menu indexing is on, the patch adds the position within the current category to browse announcements. Its focused ordering, wraparound and formatter checks passed in memory. Before accepting it separately, exercise filtered browsing and retained selection through the field controls. The formatter drops counts above 256, so verify that the limit covers the supported lists. [PR #4](https://github.com/bladestorm360/WendyQuestAccess/pull/4)
- **PR #1, cue loudness** (`b6a8625`). Raises cue gains broadly to match FFPR Core and adds extra gain for HRTF and wall bumps. Hold pending peak-level checks for overlapping cues at default and high volumes in stereo and HRTF. The current mixer clamps summed peaks, so single-cue checks miss clipping in the mix. [PR #1](https://github.com/bladestorm360/WendyQuestAccess/pull/1) · [Audio mixer](../src/services/windows/audio-device.hpp)
- **PR #2, battle timing** (`d306181`). Includes PR #1 and adds a rhythmic count-in, calibration, and a late accuracy cue for sweeps with no perfect window. The reported narrow-window timing problem merits separate evaluation. In an offline observer test, an early press closed cue admission, then the sweep and phase handoff skipped retiring the already submitted clip. Hold until the clip lifetime is corrected and timing can be evaluated independently of the volume changes. [PR #2](https://github.com/bladestorm360/WendyQuestAccess/pull/2)

For a patch candidate, have the tester retry the same save and destination that failed on V1.0. Confirm that browsing and Directions resume, then check the closed-door case for the existing blocker announcement. If the same failure persists, capture the exact spoken message, mod version, map, destination and story step to distinguish another capture failure from an installation problem. This entry records the review and offline evidence.

## December 4 tester follow-up

Owner scope is the narrow PR #3 compatibility fix and persistent command-owned capture retry, PR #4 indexing under the existing Speech setting, FFPR navigation cue defaults, and PR #2 as an opt-in count-in with phase retirement fixed. The optional audio guide uses actual perfect windows and retains the established default timing and native scoring. Credit to timor398 for the reports and proposals in PRs #1 through #4.

The order is map capture and field indexing, navigation audio and battle count-in, then the combined offline and security gates for the online installer and matching manual package. The production Steam target was absent. The isolated verification mirror uses 278 verified inputs, 16 original scripts, five verified NW runtime identities and the original V1.0 manual install. Both installer paths are checked there. Game launch, live testing and public publication remain separate.
