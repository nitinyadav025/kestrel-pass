# Kestrel Pass • Alder Quay build • 26 December 2026

**Latest handoff.** Start here. The player wants a realistic browser driving game that stays smooth on a low-end family PC. Priorities are 30–40 FPS or better, steering that works with a keyboard, convincing cars and places beyond the original forest. The exact target PC is still unknown. Preserve the original game while iterating.

## Start and recover

- Workspace is the project root. All source, scripts, tests, art and docs together form the game. Check git status before making changes.
- Open dist/Kestrel-Pass.html directly in a WebGL 2 browser. The file includes the new car, fonts, audio and all five roads. SHA-256 for this build is c2029857f5d0d823dff362a99c3157a345450d3ded9e8992c21957682fd92e1f. For development use npm ci on a fresh copy, npm run dev, npm test and npm run build. For a local network preview use npm run preview -- --host 0.0.0.0 --port 4173 and use the current Network address printed by Vite. Local network addresses can change. GitHub Pages deploys the production build through .github/workflows/pages.yml.
- The current checkpoint is checkpoints/kestrel-pass-alder-quay-20261226.tar.gz. Older archives predate this work. Verify with sha256sum -c checkpoints/kestrel-pass-alder-quay-20261226.tar.gz.sha256 from the project folder. Extract to an empty folder, never over newer changes. It includes source, Blender art, compact runtime data, the offline build, all license files, documentation and selected result JSON files. Selected PNG captures are included alongside the result files. Dependencies and Git data are excluded.
- Open README.md for player controls, docs/waterfront.md for current results and docs/architecture.md for the model and render pipelines. Earlier verification notes remain available as historical evidence.

## What to drive

Click a car or walk toward it, E to enter, F to start, W to accelerate. Hold S to brake then reverse. C changes camera and R recovers. Open M and select Alder Quay to drive past storefronts with the marina on the right. Both ends of this new 1.19 km connector join Hemlock Run. The full network is about 11 km. G opens model inspection, drag rotates, L previews lights, H hides controls.

Try Auto first, then Lite for weaker integrated GPUs. Settings → Graphics shows the actual WebGL renderer, current pixel dimensions, draw count and recent frame rate. Turn on Performance display for live feedback. A manual Render scale disables adaptation. Reselect any quality preset to bring it back. The previous fixed Ultra cost was a plausible contributor to the player's report. The user's browser GPU selection during that original session is unknown.

## Files changed in this pass

1. src/render/budget.ts, scene.ts, src/settings.ts and src/ui/options.ts now provide Lite plus adaptive presets, earlier response to severe slowdowns, an adjustable quality floor via effect reductions and a fixed manual scale override. Ultra no longer defaults to supersampling and MSAA. The MSAA option remains available. The browser requests high-performance graphics but the OS makes the final selection.
2. src/render/forest.ts, ground.ts and props.ts cull hidden trees, road sections and utility lines while retaining shadow and probe coverage. src/vehicles/shadow.ts and auto.ts share low-detail geometry for distant cars and reduced wet-road reflections in src/render/reflections.ts. Full reflections and inspection retain the detailed car. Layers 0, 1, 2, 3, 4 and 5 are main, probe, shadow, full reflection, studio and reduced reflection respectively.
3. src/sim/vehicle.ts, src/ui/preferences.ts, options.ts and main.ts implement Comfort, Sport and Direct steering. Sport is default. Steering response adjusts input rate between 50% and 160%. Changes are stored under kestrel.play. Existing simulation rate, suspension, wetness, drivetrain and damage remain in use. New tests cover highway taps and full steering at parking speeds.
4. Blender 5.3.1 is installed at /usr/local/bin/blender. art/Peregrine-S6.blend contains the assembled sports car with reference geometry, wheels and a new aero package. scripts/peregrine.mjs and scripts/peregrine.py reconstruct the scene from source and generate src/vehicles/aero.json. Run node --import tsx scripts/peregrine.mjs only to regenerate. Back up manual Blender edits first. The generator replaces the scene and mesh data. The output was regenerated successfully outside the sandbox after a restricted Blender process hung at shutdown. Normal players and builds do not require Blender.
5. The original green S6 now has a carbon twin-element wing, swan-neck mounts, gold inlays, hood extractors, fender vents and bronze spokes. src/vehicles/fascia.ts decodes the Blender mesh once per S6 build and batches it with the existing deformable shell. The Akari and Summit still use the original programmatic modeling system. The editable .blend includes the body reference and aero, with the animated driving interior still assembled at runtime.
6. src/world/roads.ts defines the fifth route, shared flat grade and shore limits. src/render/harbor.ts creates five blocks of shopfronts, a quay, crosswalks, lamps, boats, water and a skyline. Props, foliage masks, signs, materials, loading, minimap and full map now account for the fifth route. The marina is enclosed by collision barriers. There is no boat gameplay or traffic simulation.
7. WOFF2 files in public/fonts are compressed subsets of the bundled Adwaita fonts. Original TTFs remain. src/ui/style.css and scripts/standalone.mjs use the smaller faces. The offline game shrank from 3.01 MiB to 0.98 MiB. No new runtime dependency. See the architecture notes for FontTools commands.
8. The test harness supports --lite, --ultra and --1080 in addition to the previous GPU and scenario flags. It now visits the harbor and includes a timed drive there. Node checks cover all five roads and the new governor and steering behavior. Recordings of the production browser sessions are PNG captures and JSON telemetry.

## Latest verification

31 Node tests, production build, unused TypeScript checks and whitespace checks passed. NVIDIA offline desktop, mobile emulation and studio gallery passed with zero errors or warnings. Five Chromium benchmarks passed. At a 1366 × 768 viewport Intel UHD TGL GT1 averaged 47.9–60 FPS on Auto, 60 FPS on Lite and 38.5–54.3 FPS on Ultra. Lite rendered at 982 × 552. Intel Ultra recorded two frames longer than 50 ms during Hemlock Run and adjusted resolution. GTX 1650 Ultra averaged 60 FPS in all four samples at both 1366 × 768 and 1920 × 1080. These are short measurements. See docs/waterfront.md for frame time percentiles, internal resolution and memory checks. The LAN preview was restarted and answered on the local network at delivery.

## Further work

Try the actual family PC and physical phones. Collect renderer, viewport, preset, weather, internal resolution, FPS and camera mode before changing budgets. Compare sustained runs and real keyboard feel against the current short samples. The exact 30–40 FPS target on every computer is unverified. A functioning WebGL 2 context is required. The environment remains a bounded free-drive world. Likely next work includes better cockpit mirrors, richer storefronts and natural roadside variety, deeper Blender work for the other cars and longer performance measurements. Preserve the controls, five route joins, renderer layers and one-file packaging when making further changes.

---

<details>
<summary>Earlier playable build and original assembly notes, superseded by Alder Quay</summary>

# Kestrel Pass • 26 December 2026

**Playable build and verification complete.** This is the latest working handoff. The December 25 assembly list at the bottom is history. Its entry points, controls, vehicle models, menus, test harness and packaging are now in place. The user asked to preserve existing work, build realistic complete 3D cars, finish the driving game and leave a detailed checkpoint.

## Resume in the live workspace

1. Start in the project root. Read this section, `PRODUCT.md`, `.impeccable/brief.md`, `DESIGN.md`, `docs/architecture.md` and `docs/verification.md`. The player guide is `README.md`.
2. Check `git status --short --untracked-files=all` and compare timestamps before restoring anything. Several essential files were added during assembly, including the app entry, UI, model builders, tests, Vite configuration and packaging script.
3. For immediate play open **dist/Kestrel-Pass.html** directly in a WebGL 2 browser with hardware acceleration. No server or downloads needed. For development use Node 24 or newer (verified here with v26.9.0). On a fresh copy install from the lockfile with `npm ci`, then run `npm run dev`. This workspace already has dependencies installed.
4. Click or walk toward a car, E to enter, F to crank, W to go, S to brake then reverse, A/D to steer. Shift adds boost, Space is the handbrake. Stop and press E to leave. R recovers and repairs. C cycles cameras, V looks back, L switches lights, Z/X signal, T cycles weather, H toggles the HUD, N mutes. M opens the map, Esc or P pauses, F1 opens controls. On mobile use the on-screen prompts and pad.
5. Press G for a close inspection of the live 3D cars. Select any model, drag or use arrows to orbit, zoom with wheel or plus/minus, L previews headlights independently, H hides the UI. Return with G or Esc. This is the quickest visual check after geometry or material edits.

## What is implemented

- src/main.ts owns application startup, GPU survey before Three.js takes over WebGL, real loading stages, animation loop, input and pause state, resize, context events, Web Audio and disposal. Add ?diagnostics to enable window.kestrelStats() in a browser session.
- src/render/scene.ts builds one shared road network, obstacle grid, weather system, scenery and fleet. It warms all four roads and three cockpit views, then returns to the trailhead. The simulation advances at 120 Hz with four tire substeps. game.view interpolates presentation. Keep camera and physics changes consistent with that separation.
- src/vehicles/coachwork.ts defines longitudinal body stations, curved surfaces and material IDs. shell.ts builds body skins, returned arches, doors, sills, mirrors and underbody. greenhouse.ts supplies roofs, glass, pillars, seat geometry and windscreen surfaces. fascia.ts builds distinct bumpers, grilles, badges, optics, exhausts and aero parts. wheels.ts supplies instanced tires, spokes, hubs, rotors and calipers. paint.ts handles clear coat, metallic base, glass, lenses, trim and tire detail.
- cockpit.ts, dashboard.ts and cluster.ts provide live instruments, modeled steering, seats, center console, driver controls, interior lining and mirrors. Akari is right hand drive. wipers.ts samples both curved blades and links across each windshield. deformation.ts replays dents on body and glazing and restores original normals during repair. shadow.ts simplifies the depth pass.
- The forest uses an original procedural atlas, detailed trunks and near branches with transitions. sky.ts generates layered ridges. ground.ts stitches detail levels. ground-shader.ts tiles aggregate and moisture. The terrain query shares the outer foothill height with physics. Probes capture the environment. reflections.ts adds reflected cars on wet surfaces. studio.ts and camera.ts provide a paused orbit view of each actual vehicle.
- src/ui includes keyboard, pointer and multitouch input, editable profiles for walking and driving in each orientation, native pause dialogs, graphics and sound settings, route map, minimap, instruments, controls and licenses. Local storage keys are kestrel.play, kestrel.graphics and kestrel.layout. Preferences are local to the browser origin. Trips and damage last for the session.
- The three cars are a green Peregrine S6, blue Akari GT and pearl Summit V8. Keep the original setting and models. The user specifically wants realistic full 3D vehicles. Preserve the first person approach and three car view described in .impeccable/brief.md.

## Recent implementation and decisions

- All three vehicles are original parametric 3D models generated in TypeScript. No external model download, sprite replacement or separate asset conversion step is needed. Peregrine has a rear-biased flat-six and rear-wheel drive. Akari has a V6, AWD and the steering wheel on the right. Summit has a higher eye point, longer suspension travel and a V8 with 4WD. Keep dimensions, eye positions, wheelbase and nominal tire radius consistent between src/sim/models.ts and the mesh builders. The model ID is also used by audio and dashboard code.
- Constructed distinct front and rear bodywork, mirrors, trim, glass, rooflines, lamps, vents, exhausts, spoilers or rails, wheel arches, tire sidewalls, brake assemblies, steering and instrument panels. Light state, live gauges, brake heat, suspension, wipers and collision deformation change in game. Wheel arch tests assert compression room above 25 mm at each corner. Repair resets deformation, missing parts and glass damage.
- The simulation uses an original fixed-step solver on a finite map. Four roads share terrain, solids, map coordinates and tire contact. Hemlock Run is paved forest, Mill Creek is the logging road, Orchard Valley crosses farmland and Kestrel Pass is the mountain section. Map travel keeps the selected car. Return to parking resets the fleet and trip state.
- Improved steady frame time by using small CPU-backed, change-driven instrument canvases, culling terrain detail behind the camera, caching stationary shadow work and staggering reflection updates. Keep UI resolution separate from the governor. The GPU preference is a browser hint. Inspect actual renderer, preset, resolution, frame and draw data before tuning.
- Final touch work included simultaneous accelerator and steering contacts, separate portrait and landscape profiles, small-screen prompt clearance, repositioned trailhead sign, and the ability to edit, save, cancel or reset controls. Test walking and driving layouts independently. Settings, units, weather, touch and audio preferences persist by browser origin when storage is available. Reloading starts a new drive.
- Startup warms the routes and interiors. Engine sound uses the same original stereo DSP on the audio thread and in the compatibility fallback. Direct file mode uses an inline data URL for the worklet to avoid opaque-origin loading failures. An activation gesture is necessary. The normal hosted build uses a Blob URL.
- During forced WebGL restoration, stale Three resource listeners originally triggered invalid deletion warnings on the next graphics change. Session.lost now releases GPU allocations while preserving CPU sources and simulation. Restoration resets probes and sizing. The browser harness checks warnings across reload as well as getError. Do not replace releaseGPU with full disposal during a recoverable loss.

## Verification record and rerun order

Run these commands from the project root. The playtest scripts launch their own local production preview except in offline mode. Rebuild dist after editing the game. A fresh machine may need `npx playwright install chromium`.

```sh
npm test
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
npm run build
git diff --check
npm run playtest -- --integrated --full
npm run playtest -- --nvidia --full
npm run playtest -- --nvidia --offline --full
npm run playtest -- --nvidia --mobile
npm run playtest -- --nvidia --gallery
npm run playtest -- --integrated --benchmark
npm run playtest -- --nvidia --benchmark
```

- All 29 Node tests passed, including eight new layout and vehicle cases. The type check, build and whitespace check passed. The build creates the normal Vite site and a 3.01 MiB single-file game. Standalone SHA-256 is `853bccfcb64c40498d897408a9238b5dbc6d255c9bb7749f073861ae62cd2262` for this build.
- Both desktop runs and the network-disabled file run passed with 24 captures each, no console errors or warnings, and Worklet audio after activation. These exercise mapping, gear changes, weather, HUD, studio, settings and licenses, a high-speed collision on Hemlock Run, repair, exit and re-entry, context loss and restoration, and reload. The touch run passed with 22 captures across eight viewport sizes and all three cars. The gallery passed with seven captures.
- The final benchmark at 1366 × 768 on Auto measured parking, chase and cockpit at 51.5, 51.8 and 47.2 FPS on Intel UHD TGL GT1 with adaptive resolution. GTX 1650 maintained 60 FPS in each segment. Renderer resource counts stayed stable over 12 further route jumps on both GPUs. All seven browser test variants passed without warnings or errors.
- Linux hardware flags request local GL and PRIME offload. Remove those flags on incompatible hosts. Run benchmarks serially on an idle GPU. See `docs/verification.md` for exact measured FPS, resolution, frame times, resource counts and known limits. The high-performance preference alone cannot force a dedicated GPU.
- Each test writes `playtest-output/<variant>/results.json`. The latest JSON status takes precedence over stale images from interrupted attempts. Use `nvidia-gallery/trailhead.png`, the three named front views and `rear-0.png` through `rear-2.png` for bodywork comparisons. Use `nvidia-offline/impact.png`, `repair.png`, `weather-3.png` and `restored.png` for driving comparisons. The screenshots are local QA outputs, excluded from the source snapshot.

## Remaining watch points

No assembly steps in the older checklist are pending. Future work should begin with a specific new request or a reproducible finding. For further realism, the most visible compromises are environment-sampled mirrors, distant tree cards, simplified physical damage and the reduced internal pixel count on low-power graphics. The cars are detailed real-time models, without an engineering simulation of internal mechanical assemblies. There is no Rapier dependency or floating-origin system. Avoid replacing the simulation without covering current handling and terrain behavior in tests.

Physical Android and iOS devices, non-Chromium browsers, long thermal runs and speaker listening remain unverified. The current phone evidence is Chromium touch emulation. Sampled route and foliage transitions looked continuous in the review. A full road-length visual survey remains useful for isolated clipping. Compare the same locations and camera angles before and after any further tuning.

## Recovery without losing work

The packaged checkpoint is `checkpoints/kestrel-pass-playable-20261226.tar.gz`. It contains the project source, docs, tests, lockfile, public assets and notices, build configuration, the standalone HTML and test result JSON files. It excludes dependencies, repository metadata, older archives, editor settings and PNG captures. Prior checkpoints from December 25 and early December 26 are preserved and predate this game. Prefer the live workspace when it is newer.

To restore, run the following from the workspace root. The archive uses paths relative to the project root. Use a fresh directory and keep the live copy intact.

```sh
sha256sum -c checkpoints/kestrel-pass-playable-20261226.tar.gz.sha256
fresh=$(mktemp -d)
tar -xzf checkpoints/kestrel-pass-playable-20261226.tar.gz -C "$fresh"
cd "$fresh"
npm ci
npm test
npm run build
```

The packaged `dist/Kestrel-Pass.html` also opens before installing anything. For a handoff copy the archive together with its matching checksum file. If further edits are made, save a new versioned checkpoint and update the opening section of this file.

---

## Historical checkpoint • superseded

The following original note describes the earlier workspace only. Its pending tasks and old startup instructions are retained for context.

# Kestrel Pass checkpoint • 25 December 2026, 13:37 UTC

**Status — Engine modules implemented. The playable browser app still needs assembly.** This is an original Pacific Northwest driving sandbox. Continue with the user's chosen Kestrel Pass setting, original routes, models and branding. No VALE source or assets were imported.

## Resume here

Open this project in the main chat and ask the next session to read PROGRESS.md, PRODUCT.md, docs/architecture.md and .impeccable/brief.md. Check the live files for newer work first. Preserve changes made after the checkpoint.

The next milestone is a playable vertical slice. Create src/render/scene.ts, index.html and src/main.ts. Connect the renderer to the simulation and make walking, boarding, starting and driving work before polishing menus.

1. Create a WebGL2 canvas with high-performance power preference. Run survey(gl) before Three takes ownership. Use Tuning, dimensions and Governor for internal resolution. Keep HTML at native DPI.
2. Construct RoadNetwork, Solids, Climate and the Three scene. Add sky, Props, Woodland, Forest, Land using forest.canopy, and Flora. Build Game with the same roads and solids, one Automobile per car, then CameraRig, Probes, Effects and Film.
3. On each frame feed normalized controls to game.advance(elapsedSeconds, input). Use game.view for interpolation. Update scenery, camera, cars, climate, effects and probes before film.render. Reset probes and suppress governor samples after warps. Resume Sound on user input. Wire pause, resize, context restoration and resource disposal.
4. Show real loading stages and warm up all routes and cockpit views. Restore the on-foot trailhead spawn after warmup. If still present, /tmp/kestrel-qa/vfx.txt demonstrates the rendering sequence in the temporary offscreen harness.

## Implemented at snapshot

- src/world — Four linked roads spanning about 9.8 km. Hemlock Run, Mill Creek, Orchard Valley and Kestrel Pass share terrain queries, spatial indexes, solid obstacles and seeded tree locations.
- src/sim — Walking, boarding, exiting, ignition, reverse hold, drivetrain, four wheel contacts, suspension, tire slip, brake heat, boost, damage, loose wheels, recovery and warping. Fixed 120 Hz simulation with four tire substeps. Uses a custom solver. Rapier and explicit floating-origin rebasing remain absent.
- src/vehicles — Procedural Peregrine S6, Akari GT and Summit V8 bodies, animated wheels, lights, glass damage, dashboards, live gauges and steering.
- src/render — Terrain and roads, forest, structures, weather, reflections, shadows, film effects, cameras, skids, boost, particles and smoke flares. GPU survey and governor modules exist. src/settings.ts validates graphics preferences.
- src/audio — Stereo procedural engine DSP, worklet source and fallback. Browser playback remains untested. Adwaita Sans and license files are in public.

## What remains after assembly

- Implement keyboard, pointer and touch input, accessible prompts, HUD visibility, speed and RPM, gear, trip, signals, boost, rotating minimap, weather and camera controls.
- Build pause map with click-to-warp, route jumps and return to parking, settings, controls legend, main menu and licenses. Connect all graphics options and hardware status. Add the touch layout editor with separate walking and driving profiles for portrait and landscape. Persist preferences.
- Validate parking, collision recovery, wheel clearance, slope handling, damage, all camera modes, weather, sound and mobile layout. Verify terrain seams, foliage transitions and shader behavior. Audit outstanding fidelity requirements against the original brief.
- Add tests/playtest.mjs. The npm playtest command currently points to a missing script. Run a production build and preview, capture browser screenshots, check console, shader errors and context recovery, measure total draw calls across all passes, memory across repeated warps and sustained frame pacing on integrated and dedicated hardware. Finish README, verification notes and design review. Package a standalone HTML build if possible.

## Verification and limitations

At this checkpoint npm test passed all 21 tests and TypeScript passed with noEmit on the copied source. See tests.log in the archive. Prior Mesa software GLES renders showed the parking area, three cockpits, four routes, boost, dust and camera views. Those were offscreen renders. Browser startup and local server binding were blocked in the earlier environment. No browser performance, 45–60 FPS, automatic dedicated GPU selection or complete gameplay claim is verified. The GPU preference is a hint. dist/probe.html is an old diagnostic, not the game.

## Restore safely

The workspace had no Git repository. checkpoints/kestrel-20261225-1337-5CiwpQ.tar.gz contains source, public assets, tests, package lock, configuration, planning notes and this handoff. Dependencies, temporary QA harness and dist are excluded. To recover, extract into a fresh empty directory and enter the extracted folder. Use Node 24 or newer, run npm ci, npm test and npx tsc --noEmit. Once entry files exist, run npm run dev or npm run build followed by npm run preview. Avoid extracting over newer work.

</details>
