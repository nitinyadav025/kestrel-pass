# Earlier Kestrel Pass verification • 26 December 2026

See [Alder Quay verification](waterfront.md) for the newer five-route game. The four-route results below are historical.

**Verdict — Playable free-drive build.** The opening, choice of three cars, four linked roads, in-car controls, collision recovery and return to the trailhead work in production Chromium. The standalone file also works with browser networking disabled. The visual target is realistic real-time rendering. Close inspection still shows procedural geometry and simplified reflections.

## Reproduce

Use the lockfile with Node 24 or newer. Run `npm test`, `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run build` and `git diff --check`. The local run passed all 29 tests, strict unused checks, build and whitespace checks. Browser tests need Playwright Chromium, WebGL 2 and permission to bind loopback for served builds. Build again after any source edit.

| Command after npm run playtest -- | Scope |
| --- | --- |
| --integrated --full | Linux GL, normal hardware path, desktop plus systems checks |
| --nvidia --full | Same flow requesting NVIDIA PRIME offload |
| --nvidia --offline --full | Standalone file, no preview server, network disabled |
| --nvidia --mobile | Emulated touch, eight viewport sizes, rotate and edit controls |
| --nvidia --gallery | 1920 × 1080 trailhead and front and rear studio captures |
| --integrated --benchmark | Frame times, scene counts and heap sampling |
| --nvidia --benchmark | Same timed sequence requesting the dedicated GPU |

Each run writes `playtest-output/<variant>/results.json` and captures to the same folder. Check the latest JSON, including the passed flag, before using screenshots. Older images can remain there. The hardware flags are for this Linux system. Browser GPU selection on other machines may differ.

## Functional coverage

- The 29 automated tests cover route continuity, grades, verge and dirt contacts, solids, steering and traction, powertrains, time stepping, thermal behavior, impacts, repair, sound generation and filtering, graphics selection, preference validation, layout and map projection. They build all three car meshes, check geometry, wheel clearance and wiper motion, and drive every model on all four routes.
- Desktop play starts on foot. Tests enter, crank, accelerate, reject a moving exit, brake and reverse, change cameras, toggle lights, signal, mute and hide the HUD. They jump by route and via the map surface, use pause and settings, inspect each model, check credits and restore parking. The extended sequence triggers damage against a real roadside object, repairs, exits and re-enters, then cycles weather.
- With a car running, the harness calls WEBGL_lose_context and restores the context. It checks the same car, ignition and continued frames and draws. It changes graphics, units and a saved option, then reloads to check storage. Tests also reject GL invalid-operation warnings raised before a reload. The offline build loads its audio worklet from inline code.
- The touch flow uses Chromium's touch events including simultaneous steering and acceleration. It checks visible controls, tap locations and overlap, enters and drives each vehicle and uses the map and layout editor. Viewports were 320 × 568, 360 × 640, 390 × 844, 768 × 1024, 1024 × 768, 568 × 320, 667 × 375 and 844 × 390 CSS pixels.

## Frame pacing

The measured run used headless Chromium, Linux ANGLE OpenGL, a 1366 × 768 viewport, Auto graphics and a warmed game. Parking ran for 8 seconds. Hemlock Run chase ran for 5.6 seconds and Orchard Valley cockpit for 5.7 seconds. FPS is the measured mean. P95 is the 95th percentile frame interval. Draw counts span all renderer passes per sampled frame. Resolution is the internal target at the end of each segment.

| GPU and segment | FPS | P95 ms | Draws | Resolution |
| --- | ---: | ---: | ---: | ---: |
| Intel UHD TGL GT1 · parking | 51.5 | 33.4 | 38–62 | 1102 × 618 |
| Intel · chase | 51.8 | 33.3 | 40–59 | 948 × 532 |
| Intel · cockpit | 47.2 | 33.4 | 32–44 | 814 × 458 |
| GeForce GTX 1650 · parking | 60.0 | 16.7 | 39–86 | 1502 × 844 |
| NVIDIA · chase | 60.0 | 16.7 | 42–72 | 1502 × 844 |
| NVIDIA · cockpit | 60.0 | 16.7 | 36–55 | 1502 × 844 |

The integrated GPU used tier 1 and reduced resolution to maintain responsiveness. NVIDIA used tier 3. These measurements were repeated on the final production build. All seven browser test variants completed with zero logged errors and warnings. These are short samples. They cannot guarantee a frame rate during loading, route changes, a long thermal soak or on other hardware.

After a warm circuit of four route jumps, the benchmark repeated twelve jumps with garbage collection at each circuit boundary. Intel stayed at 28 textures, 74 geometries and 36 programs. NVIDIA stayed at 29, 75 and 37. Used JS heap rose from 36,065,676 to 36,189,104 bytes on Intel and 36,095,672 to 36,217,108 on NVIDIA. Backing storage stayed constant on both. These measurements cover JS memory and resource counts. Driver VRAM usage was not measured.

## Finish review

The first frame puts all three cars, the forest sign and an open walking path in view. The instrument cluster appears after entry. Both studio angles show distinct rooflines, lamps, wheels, mirrors, wheel openings and exhausts. Wet roads, log stacks, orchards and pass barriers give each route recognizable cues. Sampled road views showed continuous pavement and transitions between near foliage and distant crowns. Close roadside views can still reveal the change to cards. No exhaustive pixel comparison of every seam was performed.

During the review the sign moved farther from the chase camera, narrow-screen prompts were separated from instruments, controls gained clearance, and studio light and HUD toggles were added. Check captures of the cockpit in rain, the repair sequence, both orientations and inspection whenever changing the cameras or material definitions.

No physical phone, Safari, Firefox, gamepad, long-duration heat test or subjective speaker evaluation was covered. Mirrors sample the environment and damage combines simulation penalties with mesh deformation. The custom vehicle solver and finite map have no Rapier dependency or floating-origin rebasing. Prioritize real-device testing and close-up mirror fidelity in a future pass.
