# Kestrel Pass engineering plan

1. Build the route graph and query one heightfield for wheel contact, visible terrain, the map and roadside placement. Inspect route gradients and intersection continuity. A separate obstacle grid resolves people, cars and camera sweeps against the same locations.
2. Feed normalized driver intent through a fixed 120 Hz simulation. Test the four wheel contacts, shifts, heat transfer, surface transitions, collision damage and resets without a renderer. Interpolate the two latest states for presentation.
3. Build the world from original meshes, material shaders and a seeded forest. Separate the hardware survey from the frame governor, and keep controls and labels at screen resolution. Measure draw counts independently of the selected resolution.
4. Connect the scene, camera and DSP to simulation state. Build input and settings around walking, driving and paused states. Verify the production output with a reproducible route and camera sequence.

## Public test surfaces

* Road samples and nearest queries cover shape, joins and travel direction. Pixel seams need renders.
* Solid queries cover contact normals and unoccupied exits. Walk-through and camera behavior need play.
* Simulation ticks cover drive, slide, impacts, boost, heat, recovery and elapsed-time invariants. Steering feel needs play.
* GPU policy covers classification, fallback budgets, warm-up exclusion and governor response. Frame rate needs hardware.
* Browser interactions cover control changes, map jumps and diagnostics. They cannot establish behavior on every device.

## Running implementation • December 2026

The sequence above is implemented. Start at `src/main.ts`. The session creates a WebGL 2 context, surveys it before constructing the renderer, waits for fonts, validates local preferences and calls `prepare` in `src/render/scene.ts`. Preparation populates the world, constructs the three rigs and warms representative views before returning control on foot. Vite builds one module. The standalone script inlines that module, CSS and fonts. The same game runs from either entry point.

### Frame ownership

1. UI events set actions and continuous controls. Pause pages, the layout editor and the inspection studio prevent driving inputs. Focus loss clears held inputs. Sound starts on user activation.
2. The fixed-step accumulator advances the game at 120 Hz. Four tire substeps resolve wheel slip. Keep distance, heat, hits and ignition in simulation time. Camera and presentation consume the interpolated state. A teleport changes the game revision and invalidates temporal data.
3. Update forest, flora, camera, terrain detail, props, cars, climate and effects. Reset renderer counters once before the probes. Draw shadows and environment updates, then film passes including vehicle reflections where enabled. Collect counters after the last pass. Inspection uses a separate orbit pose and does not drive the solver.
4. The governor samples active frame times outside warmup, ignores warp spikes and can change the internal target size and scene work. UI geometry always uses CSS coordinates. Pause redraws on changes.
5. A lost WebGL context suspends input and audio. Release GPU resources while their old listeners still belong to that context. Keep CPU geometry, canvases and game state. Three recreates its caches on restoration. Reset probe capture, sizing and sampling before resuming. A loss during initialization requires a fresh load.

### Editing a car

Dimensions, drive, weight, torque and seat data live in `src/sim/models.ts`. Keep the same ID across the fleet, engine profiles, wheel arches, cockpit and vehicle surface definitions. `src/vehicles/auto.ts` coordinates the rig. Body stations feed the painted shell and the glazing. Update the glass surface and blade paths together. Check all four wheels under compression, front steering, near-plane clipping, light placement and damage restoration. The inspection studio, driver view and trailhead use the same geometry. Use the gallery for silhouette checks and test driving for suspension and contact.

### Evidence

The browser harness in `tests/playtest.mjs` only exposes telemetry via the diagnostic query. It drives the public controls, captures PNGs, checks for browser, request and GL failures, and writes results even when an assertion fails. See [verification](verification.md) for scope and measured data.

## Blender workflow

The editable scene is art/Peregrine-S6.blend. The generated model is in metres, with +Z up in Blender, +Y up in Three.js and the nose facing +Y in Blender. The source shell, glazing, cabin and four wheels provide a full scale reference. The dashboard animation, driver camera, shader effects and physics remain browser systems.

To regenerate the project from code, use Blender 5.3 on PATH and run `node --import tsx scripts/peregrine.mjs` from the root after npm ci. Save manual Blender edits to a different filename first. This generator rebuilds both the .blend file and src/vehicles/aero.json. Changes made by hand in the .blend file do not sync automatically. Make repeatable edits to the loft sections and fitting coordinates in scripts/peregrine.py.

The Node script samples the actual undamaged player shell with its aero package disabled, assembles the wheels in the contact frame, and passes mesh data through a temporary JSON file. Blender builds separate airfoils, brackets, vanes, fins and inlays. Downward ray casts locate the hood and fender surfaces. It evaluates the bevel modifiers and exports indexed triangles. Each record begins with three little endian 16 bit values for finish flags, coordinate count and index count. Bit 8 requests a second mirrored copy. XYZ coordinates use signed tenths of a millimetre. Indices are local to the object. Stay below 32768 entries per field for the current decoder. Additions are batched into the damageable body using the finish IDs in coachwork.ts.

## Runtime budgets and waterfront

The Lite, Performance, Medium, Ultra and Auto presets all adapt until an explicit render scale is chosen. In src/render/budget.ts the governor applies a shorter sampling window below 27 FPS and reduces costly passes when the resolution floor is reached. Expensive antialiasing is opt-in. Reduced wet reflections use layer 5, a tinted copy of the silhouette and tires. Full reflections and the studio use layer 3. Distant parked cars switch to the proxy beyond 50 m and switch back inside 43 m. Forest culling preserves the near shadow ring and independent capture set. The rendering code compacts road strip indices for the current view and splits overhead power lines for spatial culling.

Alder Quay is route 4. Endpoints share the Hemlock Run knots at (-104, 17) and (283, 17). Its spawn is (-120, 360). Grading in src/world/roads.ts is shared by terrain and tires. The coordinate mask keeps foliage out of the marina. Static architecture is batched by block in src/render/harbor.ts. The surface of the basin uses procedural ripples and an environment probe. Solid walls bound the basin. Street signs and storefronts share a four by five atlas in signage.ts and furnish.ts. Match any shoreline edits in src/ui/map.ts.

The bundled WOFF2 files are Latin and symbol subsets of the existing Adwaita variable fonts. They were produced with FontTools 4.69.1 and Brotli 1.2.1. To reproduce each face, run the following with the corresponding input and output names.

```sh
python3 -m fontTools.subset public/fonts/AdwaitaSans-Regular.ttf --unicodes=U+0000-00FF,U+0100-017F,U+2000-206F,U+2190-21FF,U+2212,U+25A0-25FF --flavor=woff2 --output-file=public/fonts/AdwaitaSans-Regular.woff2
```
