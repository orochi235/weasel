---
packages: [core, routing, forge]
---

# 14.4 Testing

Testing an app or a package built on weasel draws on four things the kit ships or keeps: **test seams**, entry
points that let a test reset or stub the module state a package holds; in-repo **test helpers** that mount a canvas,
read back its pixels, or drive a press; the **test hook**, which a page under `?test=1` answers on `window` for an
end-to-end test; and a **perf suite** that measures what a change costs. A test seam is never app surface: each lives
on its own subpath so that reaching for one is a deliberate import, not something autocomplete offers.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/core/test-seams` | Fixtures, stub deps, and internals of core's canvas, each named `…ForTests`. | React, through core's root. Several of its names are hooks or providers. |
| `@weasel-js/routing/testing/registerAction` | `RegisterAction` and `RegisterActions`. | React, which routing takes as a peer marked optional. |
| `@weasel-js/forge/test` | `runStory`, `loadStories`, and `runAxe`. | React and a DOM. |
| `@weasel-js/forge/play` | `expect`, `screen`, `waitFor`, `within`, and `userEvent`. | A DOM, no React. |
| `@weasel-js/<pkg>/test-seams` in `editing`, `font`, `paint-kinds`, `react`, `renderer`, `stroke`, and `text` | Each package's own resets and stubs, below. | What the package needs ([§1.2](../01-orientation/02-packages.md)). |
| `@weasel-js/renderer/testing/glRecorder`, `@weasel-js/renderer/testing/vertexUploads` | The recording WebGL 2 stand-in. | See [§4.2](../04-drawing/02-the-renderer.md#testing-a-renderer). |

`@weasel-js/core` needs React, a browser, and WebGL 2; `@weasel-js/routing` needs React and a browser
([§1.2](../01-orientation/02-packages.md)).

Neighbors: the renderer's recorders are [§4.2](../04-drawing/02-the-renderer.md#testing-a-renderer), story tests
[§13.3](../13-app-frames/03-the-component-workshop.md#story-tests), labs [§13.2](../13-app-frames/02-labs.md), recorded
input, which replays a session at a canvas as a fixture, [§9.9](../09-data-in-and-out/09-recorded-input.md), and the
costs of large scenes [§4.12](../04-drawing/12-large-scenes.md). Devtools are [§14.1](01-devtools.md), traces
[§14.2](02-traces.md), and debugging aids [§14.3](03-debugging-aids.md). How this repository's own suite runs on its
build fleet is `docs/fleet.md`, outside this page.

## Test seams

A seam exists because a package keeps state at module level: a registry, a cache, a once-per-process warning, or a
browser API it calls that jsdom lacks. A test that changes one puts it back, normally in `afterEach`, or the next
test file in the same worker sees it. The names follow one pattern:

| Prefix | Meaning |
|---|---|
| `_reset…ForTests()` | Puts module state back to what the package starts with. Takes nothing. |
| `__set…ForTests(fn)` | Replaces a browser-backed step with `fn` until the matching reset. |
| `…ForTests` on anything else | An internal or a fixture, renamed on the way out so its import reads as a test's. |

### Each package's seams

| Package | Name | Does |
|---|---|---|
| `editing` | `__setImageMeasureForTests(fn: Measure)` | Replaces the bitmap measurer for pasted images; jsdom has no `createImageBitmap`. `Measure` is `(file: File) => Promise<{ width, height }>`. |
| `editing` | `__setFileToDataUriForTests(fn: ToDataUri)` | Replaces the `FileReader` embed. `ToDataUri` is `(file: File) => Promise<string>`. |
| `editing` | `__setSvgMeasureForTests(fn: Measure)` | Replaces the image-element measurer for SVG; jsdom cannot decode SVG. |
| `editing` | `_resetImageHandlerSeamsForTests`, `_resetSvgHandlerSeamsForTests` | Undo the three above. |
| `font` | `_resetFontRegistryForTests`, `_resetFallbackForTests`, `_resetDynamicFontsForTests`, `_resetFontOutlinesForTests`, `_resetDomFacesForTests` | Empty font registration, the fallback policy, the dynamic atlas, the outline registry, and the DOM faces. |
| `font` | `__setGlyphRasterizerForTests(r: GlyphRasterizer | null)` | Injects a fake rasterizer; jsdom has no canvas metrics. `null` restores the lazy default. |
| `font` | `_getPagesForTests()` | The dynamic atlas's CPU-side pages, as `readonly DynamicPage[]`. |
| `paint-kinds` | `_resetPaintKindsForTests()` | The paint-kind registry, and the renderer's draw half of it, back to the built-ins alone. |
| `react` | `__resetAdoptedCss()` | Forgets which roots hold which adopted rules. |
| `renderer` | `_resetCacheForTests`, `_resetMarkerCommandCacheForTests`, `_resetOutlineMeshCacheForTests`, `_resetOutlineStrokeMeshCacheForTests`, `_resetStrokeMeshCacheForTests`, `_resetImageCacheForTests`, `_resetPatternSpecCacheForTests` | Empty each mesh, command, image, and pattern cache. |
| `renderer` | `_resetPaintDrawKindsForTests`, `_resetProgramRegistryForTests`, `_resetTextureRegistryForTests` | Put the paint draw kinds, shader programs, and textures back to the built-ins. |
| `renderer` | `__setImageLoaderForTests(fn: ImageLoader)` | Replaces the async image loader, so a test needs no DOM image. |
| `renderer` | `_setBatchCutsForTests(renderer, on)` | Turns the batch's CPU cuts on or off, for a test that needs a stroke stenciled rather than cut. |
| `renderer` | `getMesh`, `FLOATS_PER_VERTEX`, `RENDERER_CONTEXT_ATTRIBUTES` | Internals a test reads: the cached tessellation of a path, the floats per vertex in the batch (10), and the attributes the renderer opens a canvas's WebGL 2 context with, which core's `CANVAS_CONTEXT_ATTRIBUTES` matches. |
| `stroke` | `_resetMarkersForTests()` | The stroke-marker registry back to the built-ins. core passes it on. |
| `text` | `_resetLayoutCacheForTests`, `_resetBidiWarningForTests`, `_resetShapingWarningForTests` | Empty the layout cache, and re-arm the missing-engine warnings, each of which fires once per process. |

The `font`, `text`, and `stroke` seams need no React.

### core's seams

`@weasel-js/core/test-seams` re-exports `_resetMarkersForTests` from `stroke` and adds core's own. Its names end in
`ForTests`, except `EditAnchorsStateRef`, `PathEditState`, and the option and result types listed after the table.

| Group | Names | For |
|---|---|---|
| Registries | `_resetContentHandlersForTests`, `getContentHandlersForTests` | The content-handler registry, global module state: empty it, or read what is registered. |
| Action deps | `stubDepsForTests(deps)` | An `ActionDeps` from a record holding only the slice an action reads. |
| | `createEditAnchorsDepForTests(over?)` | An `edit-anchors` dep. Anchor selection and the marquee default to a live in-memory store, since most anchor actions read back what they wrote; pass spies in `over` to assert the write instead. |
| | `useEditAnchorsDepSourceForTests`, with types `EditAnchorsStateRef` and `PathEditState` | Path edit's real dep source, for a package building on path edit. A hook. |
| | `heldPoseForTests(scene, id)` | The pose a transform drag publishes for `id` to the scene's overrides, or `null`. |
| | `moveEndForTests(translateOps?)` | What a move behavior's `onEnd` is told: unanswered, released at the world origin, with a `translateOps` that emits nothing unless one is given. |
| Fake adapters | `rootsTreeForTests(order = [], nodeOf?)` | The tree of a flat fake adapter: every id in `order` is a root, bottom first. `setChildOrder` rewrites `order` in place. |
| Fixture scenes | `makeFrameFixtureForTests(composition = RIGID_POSE_COMPOSITION)`, `FRAME_FIXTURE_IDSForTests`, `FRAME_FIXTURE_WORLDForTests`, `FRAME_FIXTURE_LOCALForTests`, types `FrameFixtureDataForTests`, `FrameFixtureLayerForTests` | A group turned a quarter turn about (50, 50), holding two children at local offsets, one turned again; with their world and local poses. |
| | `expectSamePoseForTests(actual, expected, tolerance = 1e-9)` | Throws unless two `RectPose`s describe the same box. A `null` actual fails. |
| | `pagedSceneForTests({ pasteboard? })`, `PAGE_AForTests`, `PAGE_BForTests`, `ON_PAGEForTests` | Two 100 × 50 pages in a row, 10 apart, with a rect on page `a` overhanging its right edge. Answers `{ scene, run }`. |
| | `circleForTests(cx, cy, r)`, `CIRCLE_POSE_DESCRIPTORForTests`, type `CirclePoseForTests` | A pose that is neither a rect nor a path, readable only through its descriptor. |
| Snapping | `createSnapSession2dForTests(opts)` | The session a canvas's `snap` dep begins, built straight from a scene. Throws if two sources share an id. |
| | `snapSessionDepForTests(scene, sources, scale = 1, store?)` | A `snap` dep over `scene` with an 8 px reach. |
| | `gridSnapSourceForTests(step)`, `lineSourceForTests(at, dir)`, `sceneOfPathsForTests(paths)` | A grid every `step`, one ruler line, and a scene holding one leaf per path on layer `main`. |
| Property tests | `pbtRunsForTests(n)`, `pbtTimeoutForTests(n, msPerRun)`, `pbtTallyForTests()` | `{ numRuns }`, raised by `WEASEL_PBT_RUNS` when that is higher, with a fresh `seed`; a timeout of at least 5 s for that count; a tally that lets a run whose inputs all fell through fail. |
| | `makeSceneForTests()`, `depsOfForTests(scene)`, type `TestSceneForTests` | An empty scene with layers `main` and `top`, and the deps an immediate action reads over it. |
| | `driveForTests(action, deps, gesture)`, `dragCtxForTests(deps, start, p, affordance?)`, `handleAffordanceForTests(i)`, `assertFiniteForTests(v, where)`, types `GestureForTests`, `PtForTests` | Run a press, moves, and a release through an ongoing action (the handle, or `null` when the press was declined); one point's `InvocationCtx`; the affordance of resize handle `i`; a recursive check for non-finite numbers. |
| Canvas internals | `createGestureSourceForTests`, `dispatcherInsertBoundsForTests`, `buildAffordanceAtForTests`, `chromeAffordancesForTests`, `pointRegionScreenQuadForTests`, `siteInForTests`, `legalSelectionForTests`, `settleSelectionForTests`, `targetSizesPxForTests` | Pieces of `<SceneCanvas>`'s input and selection path, callable alone. |
| | `mergeLayersWithDefaultsForTests`, `layersOverPresetsForTests`, `buildSceneLayerForTests`, `createSlopsDebugLayerForTests` | How the canvas assembles its render layers. |
| | `usePreviewGhostLayerForTests`, `useSelectionOverlayLayerForTests`, `useDispatcherOverlayLayerForTests`, `useViewHelpersForTests`, `ViewInputsProviderForTests`, `useOptionalViewInputsForTests`, `ViewRegistryProviderForTests`, `useOptionalViewRegistryForTests` | The canvas's overlay layers, view helpers, and view registry. Hooks and providers. |
| | `presetActionsForTests`, `presetAmbientForTests`, `presetBuiltinToolsForTests`, `presetChromeRulesForTests`, `presetOwnToolsForTests`, `presetToolIdsForTests`, `resolveFeaturesForTests` | What each feature preset turns on. |

The entry also exports the option and result types of those internals: `BuildAffordanceAtOptions`,
`ChromeAffordanceOptions`, `ChromeCaps`, `ViewRuleInputs`, `CreateSlopsDebugLayerOptions`, `DispatcherOverlayStyle`,
`EnabledPresets`, `HierarchicalAdapter`, `PickView`, `Selectable`, `SurfaceHandle`, `ViewRegistration`,
`ViewMarkerRegistry`, `ViewHelpersBundle`, `UseViewHelpersOptionsForTests`, `ViewRegistryForTests`,
`SurfaceViewInputsForTests`, `TargetSizesPxForTests`, and `SnapSession2dOptions`.

### Registering actions in a test { .react }

```tsx
function RegisterAction({ action }: { action: Action }): null;
function RegisterActions({ actions }: { actions: readonly Action[] });
```

From `@weasel-js/routing/testing/registerAction`. Each registers its actions with the enclosing `<ActionsProvider>`
while mounted and renders nothing; `RegisterActions` keys each by `action.id`. Actions are
[§5.3](../05-input/03-actions.md).

## Helpers inside this repository

`@weasel-js/<pkg>/testing/*` resolves to `packages/<pkg>/src/testing/` in this repository's vite and vitest aliases
(`scripts/vite-aliases.ts`) and is published by no package. It is the place for a helper the kit's own tests share; a
consumer copies what it needs.

### core

| Import | Name | Does |
|---|---|---|
| `@weasel-js/core/testing/BareCanvas` | `Canvas` | `<Canvas>` with a camera of its own (`view`, `defaultView`, `onViewChange`, `viewBounds`), for a test that mounts the primitive without `<SceneCanvas>`. Its ref is the `CanvasExtensionApi`. |
| `@weasel-js/core/testing/canvas` | `leaseCanvasRenderer`, `IMAGE_PAINTER`, `useScenePickers`, `useCanvasRenderer`, `rememberBackend` | Modules of core's canvas that no entry exports. |
| `@weasel-js/core/testing/canvasPixels` | `canvasGl(canvas)`, `readCanvas(canvas, x, y, width, height)`, `pixelAt(canvas, x, y)` | Read back what a canvas painted, in a browser test. |
| `@weasel-js/core/testing/matchMedia` | `makeMatchMedia(matches)` | A `MediaQueryList` double: `{ mm, fire(query, matches), listenerCount(query) }`. |

- **`canvasGl` opens the context the renderer will get.** A read can come before the app's first paint, and whichever
  context opens first is the canvas's, so every read goes through `canvasGl`, which opens WebGL 2 with
  `CANVAS_CONTEXT_ATTRIBUTES`. It throws when the canvas holds no WebGL 2 context or another kind.
- **Coordinates are device pixels counted from the top-left.** `readCanvas` answers RGBA bytes, bottom row first, as
  `readPixels` returns them; `pixelAt` answers one pixel's four numbers.
- `canvasPixels` needs a real browser. Its own code uses no React, but it imports core's root, which does.

### react

| Import | Name | Does |
|---|---|---|
| `renderSettled` | `renderSettled(ui, options?)` | `render` inside an async `act` that also covers the microtasks the mount queued, so a store that publishes on a microtask (every windease container) re-renders inside it. |
| | `actSettled(fn)` | An async `act` that lets animation frames run while `fn` does, holds those still due once it settles, then runs them in a sync `act`. Without it an `act` over a tree that re-renders every frame, such as a playing transport, may never return on a loaded machine. |
| `giveKeys` | `giveKeys(canvas?)`, `renderWithKeys(ui, options?)` | Give a canvas the keyboard the way a user does, by pressing in it: a middle-button press and release that starts no gesture. Keys reach the canvas last pressed or scrolled, and none before that. `canvas` defaults to the first `<canvas>`; throws when there is none. |
| `abandonRender` | `renderThenAbandon(a, b, view)`, `Hang` | Commit `view(a)`, then start a transition to `view(b)` that suspends for good, so React renders `b` and throws it away. Whatever `b` left behind is the bug. |
| `leakProbe` | `installLeakProbe(options?)`, `grownSince(before, after)`, `LEAK_KINDS` | Count what a tree registers with something that outlives it: listeners, timeouts, intervals, frames, observers, and media-query listeners. `LeakProbe` is `{ live(), flush(rounds?), watch(win), restore() }`. The ambient window is always watched; a same-origin frame or popout is watched once named in `options.windows` or passed to `watch`. |
| `domResidue` | `domResidue()` | What an unmount can leave on the document, as a value to compare before and after. |
| `stubMatchMedia` | `stubMatchMedia(initial, matches)`, `stubColorScheme(scheme)`, `stubReducedMotion(reduce)` | Stub the global `matchMedia` through `vi.stubGlobal`; the answer is a setter that fires `change` on every list whose answer changed; a value set from inside a listener takes effect after that change is delivered. Undo with `vi.unstubAllGlobals()`. |
| `baselineOf` | `baselineOf(el)` | Where an element's first text sits. Only a real browser lays text out. |

Every import is `@weasel-js/react/testing/<name>`.

## The test hook

A `<SceneCanvas>` answers `window.__weaselTest` so a test driving the page from outside, a Playwright spec, can read
the canvas's state without reaching into React. The hook is installed when all of these hold:

- the build is a development build (`isDev()`), so never in production;
- the page's URL has `?test=1`;
- the canvas's `testHook` prop is not `false` (default `true`; a kit's own chrome canvas passes `false` so it never
  stands in for the document);
- `window.__weaselTest` is not held by something other than a canvas.

With several canvases mounted, `window.__weaselTest` answers for the earliest one still mounted, and passes to the next
when that one unmounts.

| `WeaselTestHook` | Answers |
|---|---|
| `ready` | A promise that resolves once the canvas has rendered. |
| `getScene()` | The scene serialized. Throws if no scene is mounted yet. |
| `getSelection()` | The selected ids, a fresh array; empty when none. |
| `getView()` | The current `View`. |
| `getActiveToolId()` | The active tool's id, or `null`. |
| `probe(name)` | The value of a registered probe, or `undefined` when none has that name. |
| `registerProbe(name, fn)` | Registers a probe; answers a disposer, which removes it only if it is still `fn`. |

A probe is a page's own value made readable to a test: a demo calls
`window.__weaselTest?.registerProbe('curveLab', () => ({ anchors, presetId }))` in an effect. Probes live in the
canvas's map, which its `inspection` dep also hands the devtools ([§14.1](01-devtools.md)). Each getter reads the last
committed render.

## Renderer recorders

`@weasel-js/renderer/testing/glRecorder` is a WebGL 2 stand-in that records every call, and
`@weasel-js/renderer/testing/vertexUploads` reads vertex geometry back out of it; both are in
[§4.2](../04-drawing/02-the-renderer.md#testing-a-renderer).

## Browser tests

A test that needs a real browser is a `*.browser.test.ts` or `*.browser.test.tsx` file. The `browser` vitest project
collects them under `packages/` and `apps/` and runs them in headless Chromium through Playwright, launched with the
GPU on; every other project skips them. Every other file runs in jsdom, each in its own realm (`pool: 'vmForks'`).
WebGPU files run in a second instance, `browser (webgpu)`, a Chromium of its own, because a WebGPU device lost there
takes every tab of its process with it. The project raises the test timeout to 45 s and `expect.poll` to 5 s, and its
setup raises Testing Library's async timeout to 5 s.

| Needs a browser | Runs in jsdom |
|---|---|
| Layout: a box's size, where text sits, whether a container collapsed | Components, hooks, and stores, through Testing Library |
| Pixels a canvas painted, read through `canvasPixels` | The renderer's call sequence, on the GL recorder |
| WebGL 2 and WebGPU | Actions driven straight through their deps (`driveForTests`, `stubDepsForTests`) |
| Real IndexedDB | Scenes, ops, history, and geometry |
| CSS jsdom resolves none of, and a class's rule surviving | Input dispatched as DOM events, with the `PointerEvent` the setup supplies |
| Pointer capture changing where `click` lands | |

What the jsdom projects' setup (`vitest.setup.ts`) supplies: `getContext` answers a no-op 2D stub for `'2d'` and
`null` for GL, which the renderer reads as no GL; `ImageData`, `CompressionStream`, and `PointerEvent` where jsdom
lacks them; and an empty `scrollIntoView`. A test asserting on `getContext` stubs it again locally.

Traps in jsdom, from `docs/traps/testing.md`:

- **jsdom cannot see a layout collapse.** A container that renders empty passes every jsdom test.
- **An API that exists and does nothing makes a test that cannot fail.** `setPointerCapture` records the call and
  retargets nothing; assert a proxy on this side of it, and say in the test that it is one.
- **A CSS-module class proves nothing.** The proxy answers any key, so a class whose rule was deleted still reads as
  present.
- **A clone is from another realm.** `structuredClone` hands back Node's objects, so `instanceof` and `toEqual(new
  Set(…))` fail on it; use `isPlainObject` from core.
- **A store that notifies on a microtask re-renders after a sync `act` ends.** Mount through `renderSettled`.
- **A `DOMParser` document is kept for good.** A test parsing thousands of documents removes each tree when done.

Property, fuzz, and hostile-input files are named `*.pbt.test.*` and run only on demand (`npm run test:pbt`, which
sets `WEASEL_PBT=1`); no routine run collects them.

## Story tests

Every forge story is also a test: `forgeTest` from `@weasel-js/forge/vite` turns each story file into a test file under
vitest's browser mode, rendering and playing each story through `runStory`
([§13.3](../13-app-frames/03-the-component-workshop.md#story-tests)).

## Measuring cost

Every benchmark lives in `tests/perf/`. None gates a change: the specs assert only that a measurement means something,
such as a variant that paints nothing, and never that it is fast enough.

| Kind | Files | Run |
|---|---|---|
| Renderer and demo specs under real GL in headless Chromium | `tests/perf/*.spec.ts` | `npm run test:perf`, or `npm run test:perf -- <name>` for one. The name is a regular expression over each spec's absolute path. |
| A Node script that drives headless Chromium itself, and `apps/draw`'s cold dev-server start | `audio-voice-chain.mjs`, `draw-cold-start.mjs` | `node tests/perf/<script> [--rounds N] [--out <path>]` |
| Microbenchmarks of hot paths that need no GL, under vitest's `bench` mode | `tests/perf/bench/*.bench.ts`, config `vitest.bench.config.ts` | `npm run perf:bench -- [--out <path>] [--raw <path>] [<bench file>]` |
| Budget scripts that build a live scene, one vitest test each in jsdom | config `vitest.scene-bench.config.ts` | Name the file, as `npm run bench:hops` does |
| kernel3d's line bench, in a browser with the GPU on | config `vitest.kernel3d-lines.config.ts` | Its own config |
| Diagram layout under `tsx` | `*.bench.ts` files in `packages/diagram/src/` | `npm run bench:avoid`, `bench:labels`, `bench:force` |

The bench configs are their own, never projects of the root `vitest.config.ts`, so no correctness run picks a bench up.

### What a run keeps

Each run writes one JSON file, `weasel-perf-result/1`, through `startRun` in `tests/perf/lib/result.ts`: to `--out`
where a script takes one, else `$WEASEL_PERF_OUT`, else `tests/perf/results/` (gitignored). A path ending in `.json`
is the file; anything else is a directory, and the file is `<benchmark>-<timestamp>.json`. A run whose own sanity
checks fail writes nothing.

| Field | Holds |
|---|---|
| `benchmark` | The stable id, normally the file's stem. |
| `git` | `{ sha, dirty }` of the tree measured. |
| `timestamp`, `machine` | When the run started, and the fingerprint: GL renderer string, `softwareGl`, browser, CPU, cores, OS, Node, and the load average at the start. |
| `params` | The run's knobs, including any environment overrides. |
| `items[]` | `{ id, params?, metrics }`, `id` unique within a run. Each metric is `{ value, unit, stat, samples? }`; `samples` are the per-round values behind `value`. |

`startRun(benchmark, params?)` is called before measuring, since it takes the timestamp and load there. Its
`item(id, metrics)` throws on a repeated id or an empty `metrics`, and `write()` throws on a malformed result.
`WEASEL_PERF_ROUNDS` overrides a spec's round count, and `WEASEL_PERF_PORT` its dev server's port. Some measurements
also keep every raw run as JSON Lines, one record per run, and are digested afterward: `selection-highlight.spec.ts`
keeps `selection-highlight.runs.jsonl`, and `scene/trim-data-ply.bench.ts` keeps `trim-data-ply.runs.jsonl` beside
`trim-data-ply.digest.mjs`.

### Comparing and the baseline

`npm run perf:compare -- <a> <b>` prints each item's metrics side by side with `b − a` and `b / a`. Given two
directories, it pairs their files by benchmark, the latest of each. It warns in `!!` lines when the two fingerprints
differ, on a software GL backend, a changed unit or parameters, a dirty tree, or a start-up load above half the cores.
It exits 0 whatever the numbers say, 2 on bad input.

`tests/perf/bench/baseline.json` and `BASELINE.md` are one machine's run of the microbenchmarks, committed so a
change has something to be measured against; nothing fails when a row is exceeded. `baseline.json` is vitest's JSON
report, not `weasel-perf-result/1`.

| Script | Does |
|---|---|
| `npm run perf:bench:baseline` | Re-measures the whole suite and rewrites both files. |
| `node tests/perf/bench-report.mjs --merge <json>` | Replaces one bench file's rows from a `perf:bench -- --raw <json>` report, leaving the header and other sections. |

- **Compare medians, and check `min` when they disagree.** GC pauses inflate the mean of an allocating benchmark by
  an order of magnitude; `rme` is the margin of error on the mean.
- **Ratios survive a change of machine; milliseconds do not.** A regression shows as a changed ratio between rows.
- Fixtures are seeded through `mulberry32` in `bench/fixtures.ts`, so two runs on one machine compare.

Open work on costs, and the specs that measure each, is `docs/PERF.md`; how to time a frame is `tests/perf/README.md`.

## Read from

`packages/core/entries.ts`, `packages/core/src/import-shims/test-seams.ts` and the modules it re-exports
(`interactions/actions/testUtils.ts`, `pbtScene.fixture.ts`, `drag.pbt.fixture.ts`,
`core/adapters/testing/rootsTree.ts`, `core/scene/posing/frameFixture.ts`, `core/pages/pagedFixture.ts`,
`core/geometry/circlePose.fixture.ts`, `domains/snap/sceneSession2d.ts`, `domains/snap/testing/sessionDep.ts`);
`packages/core/src/testing/` (`BareCanvas.tsx`, `canvas.ts`, `canvasPixels.ts`, `matchMedia.ts`);
`packages/core/src/test-hook/` (`createTestHook.ts`, `install.ts`, `types.ts`, `useTestHook.ts`),
`packages/core/src/canvas/SceneCanvas/SceneCanvas/devProps.ts` and `SceneCanvasInput.tsx` (the `testHook` prop);
`packages/routing/src/testing/registerAction.tsx`, `packages/routing/package.json`, and `tsup.config.ts`; the
`src/test-seams.ts` and `package.json` of `editing`, `font`, `paint-kinds`, `react`, `renderer`, `stroke`, and `text`;
`packages/react/src/testing/`; `packages/forge/package.json`; `scripts/vite-aliases.ts`; `vitest.config.ts`,
`vitest.setup.ts`, and `vitest.browser.setup.ts`; `docs/traps/testing.md`; `tests/perf/README.md`, `bench.mjs`,
`compare.mjs`, `bench-report.mjs`, `lib/result.ts`, `vitest.scene-bench.config.ts`, and
`vitest.kernel3d-lines.config.ts`; `tests/e2e/fixtures.ts`; the root `package.json`'s `test:*`, `perf:*`, and `bench:*`
scripts; and `docs/PERF.md`'s opening (2026-12-13).

Not yet covered here, and still to be read from the source: the in-repo `testing/` directories of the other packages
(`labkit`'s `live` fixture among them, `ui`, `renderer`, `headless`, `audio`, and the rest); `forge-mount.mjs`; the
perf specs one by one and their findings, which `tests/perf/README.md` holds; and `tests/e2e/` and `tests/visual/`, the
Playwright suites that read the test hook.
