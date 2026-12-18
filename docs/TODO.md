# canvas-kit / weasel TODO

Backlog for the canvas-kit framework (published as `@weasel-js/core`). The
kit aims to be a generic scene-graph foundation: 2D in core, 3D in
`@weasel-js/kernel3d` beside it. Items here are evaluated for cross-app reuse,
not consumer-app value.

For history of completed work, see `git log` and the dated specs under
`docs/superpowers/specs/`. Plans are deleted when their work merges.

When work merges, retire its entry here in the same change.

Performance work (runtime costs, and test-suite and dev-server speed) is in `docs/PERF.md`.

Priority tags:
- **(P1)** — foundational genericity gap; the kit can't do this today
- **(P1.5)** — ranked between P1 and P2
- **(P2)** — broad reuse, or friction-likely
- **(P3)** — specialized, or resting on a foundation not built yet

Owner tags, after the priority (2026-10-26):
- **[agent]** — an agent can take it alone, making any engineering call inside it itself
- **[maintainer]** — needs the maintainer: a look, name, feel or saved-output change he reserved,
  hands-on tuning, a ruling he made to revisit, or hardware or an account only he has
- **[recheck]** — unsure which; the next pass settles it, asking if it has to
- **[scour]**, beside an owner tag — a scour optimization: a structural change that the skulkr defect data says
  would end a recurring cluster of defects, with the count to re-read once the areas have delved the changed code
- **[waiting]** — nothing to do until something outside happens: a second sighting, CI history, a
  consumer's own run, a backend no node has

---

## Tools & gestures

- **(P1) [maintainer] Give capability nouns a source instead of a hand-written list** (2026-12-13). Tags are
  `noun.verb` since branch `capability-verb-noun`, and the nouns are `SHIPPED_NOUNS` in
  `packages/modes/src/nouns.ts`, written by hand and tied to nothing: matching reads the string, and no check
  asks whether a tag's noun is registered. Three tangles: some nouns are node kinds (`path`, `text`) and some
  are families routing names separately (`shape` covers rect, ellipse, star, and others); `node.select` and
  `selection.transform` read as two names for one thing; and the pseudokinds (`anchors`, `selection`, `scene`,
  `page`, `view`, `color`, `fill`) follow no stated rule. Core's shape-kind table (`core/shapeKinds.ts`) already
  groups kinds into families, but modes sits below core, so node-kind nouns would be registered into the noun
  registry by core rather than read by modes. Closes when every shipped tag's noun comes from a stated source (node
  kinds and families registered by the package that owns them, each pseudokind defined in §5.19 by what it
  denotes), the selection naming is settled, and a check fails on a shipped tag whose noun nobody registers.

- **(P3) [human] Should a `tools` patch tool at a preset's own id skip the insert-builds check?**
  `resolveToolRegistry` (`packages/core/src/canvas/SceneCanvas/toolRegistry.ts`) leaves out a caller's
  `tools={{ rect: myRectTool }}` when its `insert` binding names a kind nothing on the canvas builds, but mounts
  the same tool unchecked under any other id. d35ead741d made the check read the patch tool on purpose, and
  `toolRegistry.test.ts` "says once that a preset's own tool is left out" holds it. Scour defect
  core.canvas.SceneCanvas.part2_1 D15 asks for the opposite. Closes on a ruling either way.

- **(P3) [human] How long should the `actions` prop wait before warning that a partial entry has no default?**
  `useActionsPropResolver` warns after one microtask, so an action a contribution registers in a later commit
  (after the handle is `ready`, or after a viewport config change) draws a false "no default with this id"
  warning before the merge applies. Any fixed wait is a guess; warning only at unmount or on a dev-only timer
  are the other shapes. Scour defect core.canvas.SceneCanvas.part2_1 D4.

- **(P3) [maintainer] External-content ingestion — the drag ghost seen in a real OS drag.** While a drag
  hovers, the dispatcher calls the drop action's `preview`, and `ingest` draws a placeholder box per claimable
  file (or one for text) through `previewPaths` (`packages/core/src/domains/ingestion/ghost.ts`). No test can
  start a real OS drag, so the ghost has not been seen: check that it follows the pointer, clears on Esc, on
  leave and on drop, and looks right in WeaselDraw. A handler-supplied ghost (a handler naming its own
  preview size or shape per MIME) is not built.
  Closes when the maintainer has watched a real OS drag in WeaselDraw and the ghost follows the
  pointer, clears on Esc, on leave and on drop, and looks right.

- **(P3) [maintainer] Long-press: the native `contextmenu` a touch hold sends is unseen on a real device.**
  `useGestureDispatcher` treats a `contextmenu` that arrives while a touch or pen hold is in
  progress as that hold's long-press, so a `contextMenu` binding runs once. Tested only in jsdom
  with a hand-sent event (`useGestureDispatcher.nativeLongPress.test.tsx`). Left: hold a finger on
  a canvas with a `contextMenu` binding in Android Chrome and confirm one menu, and that the event
  really arrives while the pointer is still held rather than after a `pointercancel`.
  Closes when a held finger on a canvas with a `contextMenu` binding in Android Chrome opens exactly
  one menu, with the event arriving before any `pointercancel`.

- **(P3) [maintainer] AltGr matching is unchecked in a real browser.** The keyboard channel
  (`packages/routing/src/interactions/dispatcher/channels/keyboard.ts`) dispatches the chord as
  reported, and when nothing takes it and `getModifierState('AltGraph')` holds, dispatches again
  without Ctrl and Alt. Only jsdom has seen it. Left to check on Windows, with a layout that has
  AltGr: that Chrome and Firefox both report AltGraph for it, and that a plain Ctrl+Alt+letter, for
  which Firefox reports AltGraph too, is still read as a chord.
  Closes when, on Windows with an AltGr layout, Chrome and Firefox both type the AltGr character and a
  plain Ctrl+Alt+letter still runs its chord binding.

### Cursor package follow-ups

- **(P3) [maintainer] Cursor rasterization is unmeasured in Safari.** Chrome and headed Firefox are measured
  (`packages/cursor/scripts/probe/README.md`, "Measured browser behavior"); the
  baker's plain SVG `url()` is right for both. `node probe.mjs <dir> --browser safari` in
  `packages/cursor/scripts/probe/` is the instrument, and its readings cannot be trusted yet: its
  first run drew the arrow control and then the crosshair for every case after it, and every later
  run drew the crosshair even for the arrow — with the page frontmost, over HTTP (`--page http`) as
  well as `data:`, stepping by reload as well as by hash. Safari's cursor is not following the page
  under this driver, and why is the open question. A finding lands in `bake.ts`.
  Closes when two Safari probe runs in a row draw each case's own cursor and the reading is recorded in
  the probe README and `bake.ts`, or on 2027-01-31 with no driver Safari's cursor follows, delete it.

---

## Paths & booleans

- **(P3) [design] A tween's `autoAlign` start search grows with the square of the outline's size** (scour
  geom.paths.part2_3 D29). `prepareTween` tries every start of a closed contour in both directions, rotating,
  re-subdividing and rescoring it each time (`tweenPaths.ts`). The replacements both change the starts chosen: an exact
  FFT cross-correlation over every start (the second contour subdivided once, before rotating) or a coarse-then-refine
  search (approximate). Decide whether that change is acceptable and which to take. Closes when a large outline's
  alignment costs near-linear time, proven by a test on a contour of thousands of segments.

### Path editing tricks

- **(P2) [maintainer] Tune Poise hands-on, with the maintainer driving.** First-draft behavior: a
  grip drag scales both handles by one factor, read off the pointer's projection onto the line the
  grip slides along, and a length lock (`handleLock.length`, or Mod) holds it still
  (`packages/geom/src/paths/poiseHandles.ts`, `packages/path-tools/src/poise/poiseHandles.ts`). Its look: a purple
  line between the handle tips and a 4px hollow grip, drawn under the anchor markers and beaten by
  them on a press (`packages/path-tools/src/poise/poiseMarks.ts`). Off by
  default under `path-edit.poise`, with no key to show it, and Equalize handles has only the
  grip's double-click (`apps/site/demos/PoiseLabDemo.tsx`).
  Closes when the maintainer has driven Poise hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune handle locks hands-on, with the maintainer driving.** Which locks deserve keys, and
  whether a lock holds through a modifier drag (`handleLock.*`, `packages/path-tools/src/handleLocks/handleLocks.tsx`).
  Closes when the maintainer has driven handle locks hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune anchor selection along the path hands-on, with the maintainer driving.**
  First-draft behavior and keys: `]` grows and `[` shrinks by one anchor, Alt+N selects every Nth
  (N defaults to 2, counted from the first selected anchor, with no UI for N outside the lab's
  `tune`), Alt+C corners, Alt+M smooth anchors, and Alt+I the complement; grow and shrink stay
  within a subpath, and none of them is an undo step
  (`packages/path-tools/src/anchorSelect/anchorSelect.ts`, `packages/geom/src/paths/anchorSelection.ts`).
  Closes when the maintainer has driven anchor selection along the path hands-on and the defaults and
  keys he picks are committed.
- **(P2) [maintainer] Tune Resample hands-on, with the maintainer driving.** First-draft behavior: no key,
  run as a command whose params are adjusted afterward in the last-operation panel; a count of 0 keeps
  the path's anchor count, corners are held by default, the refit tolerance is 0.5 and a piece that
  misses it is halved up to six times, so the result can hold more anchors than asked for (`packages/path-tools/src/resample/resample.ts`,
  `packages/geom/src/paths/resamplePath.ts`).
  Closes when the maintainer has driven Resample hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune Fillet hands-on, with the maintainer driving.** First-draft behavior and keys:
  a widget sits 14 screen px inside each corner anchor, past the middle of its cut, and is hit
  within 6px; anchors within 0.05 rad of straight get none. A widget drag sets the radius from the
  pointer's travel along the bisector, every selected corner's when its anchor is selected, and a
  corner with no spec takes `round` (Shape for sharp corners in the last-operation panel after a drag). Giving a
  sharp corner a shape cuts a quarter of its room (`DEFAULT_FILLET_TRIM_SHARE`, Size for sharp corners in the panel
  after Next fillet shape). `cycleFillet` has no key of its own (its lab tunes K onto it, the
  Slice tool's key elsewhere), `setFillets` is reached only through the panel, the
  panel's curvature slider spans -4 to 4, and the widgets show by default under
  `path-edit.fillets` with no key to hide them (`packages/path-tools/src/fillet/`,
  `packages/geom/src/paths/cornerShape.ts`, `apps/site/demos/FilletLabDemo.tsx`).
  Closes when the maintainer has driven Fillet hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune Tween, Bend along a path, and Repeat along a path hands-on, with the maintainer
  driving.** First-draft step counts, spacing, and turn defaults, their keys, and how an effect is
  re-edited and expanded (`packages/path-tools/src/pathEffects/`, and core's `domains/pathEffects/`).
  Closes when the maintainer has driven Tween, Bend along a path, and Repeat along a path hands-on and
  the defaults and keys he picks are committed.
- **(P2) [maintainer] Tune Tug hands-on, with the maintainer driving.** First-draft behavior and keys: the
  path-edit tool (`useTugTool`) has no key; a plain drag grows along the end tangent and Shift along the end
  curvature (the `mode` param, Shape in the last-operation panel after a drag, flips which, and `'eased'` makes the
  plain drag ease out of the bend as Reach does, Shift then going straight); a curvature arc stops at a full turn, and a trim always
  leaves a thousandth of the subpath (`packages/geom/src/paths/tugPathEnd.ts`); an end is
  pressed within 8 screen px, the cursor is the pen with an `add` mark, nothing previews where a drag will land
  before it starts, and the end anchor is left selected after a drag
  (`packages/path-tools/src/tug/tugPath.ts`). Its toolbar glyph, `path-tools:tug`, has
  not been proofed large.
  Closes when the maintainer has driven Tug hands-on, the defaults and keys he picks are
  committed, and `path-tools:tug` has been proofed large.
- **(P2) [maintainer] Tune Knead hands-on, with the maintainer driving.** First-draft brush radius
  (40 screen px) and strength (0.6) (`DEFAULT_KNEAD_RADIUS_PX`, `DEFAULT_KNEAD_STRENGTH` in
  `packages/path-tools/src/knead/knead.ts`), the falloff `(1 − (d/r)²)²` and the subdivision threshold of a
  third of the radius (`packages/geom/src/paths/kneadPath.ts`), the size and strength steps (`[` `]` and
  Shift+wheel ×1.25, `Shift+[` `Shift+]` ±0.1) and their bounds (`KNEAD_PARAMS` in `knead.ts`; draw's options row draws
  them, and the last-operation panel after a stroke, which replays it and writes back to the row), that it pushes
  every unlocked, shown path and text node while nothing is selected (only the selection otherwise, a ruling of 2026-10-31), that text converts to outlines the moment the brush's disc meets
  its drawn box, the conversion and the knead landing as one undo entry (ruled 2026-10-31;
  `packages/path-tools/src/shared/outlineSession.ts`). Its key is U, and Reach moved to Shift+U (ruled 2026-11-12).
  Closes when the maintainer has driven Knead hands-on and the defaults he picks are committed.
- **(P2) [maintainer] Tune path constraints hands-on, with the maintainer driving.** First-draft behavior and
  keys: `constrainAnchors` and `unconstrainAnchors` have no default keys (the lab binds C and
  Shift+C through `tune`); WeaselDraw binds Alt+Shift+H, V, L, P, C and F to horizontal, vertical,
  parallel, perpendicular, coincident and fixed, Alt+Shift+U to remove, and lists every kind in a
  Constraints menu (`apps/draw/src/constraintKeys.ts`, `apps/draw/src/surfaces/assets.tsx`); the two
  actions' glyphs (`packages/path-tools/icons/constraints.mjs`); the marks' look, their 12 px offset and 8 px click
  reach, and their teal and red (`packages/path-tools/src/constraints/constraintGlyphs.ts`,
  `packages/path-tools/src/constraints/constraintsExtension.ts`); a drag frame the constraints cannot hold in is dropped, so
  the path sticks rather than giving way (`edit-anchors/action.ts`); how far a dragged anchor
  yields to the rest (`HELD_MOBILITY` in `packages/geom/src/constraints/solve.ts`); and that the
  whole-path commands drop the list rather than keep what still applies
  (`pathCommands/pathNodes.ts`).
  Closes when the maintainer has driven path constraints hands-on and the defaults and keys he picks
  are committed.
- **(P2) [maintainer] Tune Plane warp hands-on, with the maintainer driving.** First-draft
  corner handles (8 screen px squares, 8 px hit reach, `packages/path-tools/src/warp/warpHandles.ts`), that a
  new plane warp starts Free rather than Perspective, the refit tolerance (0.5,
  `DEFAULT_WARP_TOLERANCE` in `packages/path-tools/src/warp/warpTargets.ts`; Mode and Tolerance are in the
  last-operation panel after a drag, which replays it, `warpParams.ts`), that a selected group warps as
  one under a single quad around its paths, and that selected text converts to outlines when the drag begins,
  conversion and warp one undo step (both ruled 2026-10-31; `warpSelection.ts`,
  `packages/path-tools/src/shared/outlineSession.ts`), that the selection's resize and rotation handles hide
  while a warp tool is active (`hides` in `useWarpTool.ts`), and its tool key, F
  (`KEYS` in `packages/path-tools/src/warp/useWarpTool.ts`).
  Closes when the maintainer has driven Plane warp hands-on and the defaults and keys
  he picks are committed.
- **(P2) [maintainer] Tune Cloth warp hands-on, with the maintainer driving.** First-draft 3 by 3 Bicubic
  mesh (`DEFAULT_CLOTH_SIZE`, `packages/path-tools/src/warp/warpTargets.ts`), the grid lines drawn
  between mesh points (`packages/path-tools/src/warp/warpHandles.ts`), that Rows and Columns change through
  `configureWarp` or the last-operation panel after a drag, which resamples the mesh the drag bent, and its tool
  key, Shift+F beside Plane Warp's F, since draw's crop mode holds C (`packages/path-tools/src/warp/useWarpTool.ts`).
  Closes when the maintainer has driven Cloth warp hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune Pin warp hands-on, with the maintainer driving.** First-draft mesh density (about
  400 vertices, `pinWarpMesh` in `packages/geom/src/warp/pinWarpMesh.ts`), the solve's round caps
  (`ARAP_ROUNDS` and `ARAP_INJECTIVE_ROUNDS` in `packages/geom/src/warp/arap.ts`), that a click on the
  selection adds a pin and Alt-click on a pin takes it out, the pin dots (5 screen px radius,
  `packages/path-tools/src/warp/warpHandles.ts`), the refit tolerance (in the last-operation panel after a pin
  drag), and its tool key, B
  (`packages/path-tools/src/warp/useWarpTool.ts`).
  Closes when the maintainer has driven Pin warp hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune draw's Symmetry toggle hands-on, with the maintainer driving.** Its key, the default
  kind and copy count, and where a new group's center lands (`toggleSymmetry`,
  `apps/draw/src/useSymmetry.ts`).
  Closes when the maintainer has driven draw's Symmetry toggle hands-on and the defaults and keys he
  picks are committed.
- **(P2) [maintainer] Tune the Measure tool hands-on, with the maintainer driving.** First-draft behavior and
  keys: its tool key, M, which moved Cloth warp off it when the two met in draw; the Shift angle
  step; that Move by and Rotate by fall back to the newest measurement when none is picked; and the
  readout's look (`packages/measure/`, its `<MeasureReadout>` included).
  Closes when the maintainer has driven the Measure tool hands-on and the defaults and keys he picks
  are committed.
- **(P2) [maintainer] Tune path start and direction hands-on, with the maintainer driving.** First-draft
  behavior and keys: `setPathStart` and `reversePath` have no default keys, an open subpath's
  interior anchor cannot become its start, and the direction marks' look (a 9 px orange arrow per
  segment and an 8 px start ring, `DIRECTION_DEFAULTS`), off by default under
  `path-edit.direction`, switched by the `pathEdit.show.direction` toggle, which draw keeps as a View
  preference (`packages/path-tools/src/pathStructure/`, `apps/draw/src/usePathOverlays.ts`).
  Closes when the maintainer has driven path start and direction hands-on and the defaults and keys he
  picks are committed.
- **(P2) [maintainer] Tune segment type hands-on, with the maintainer driving.** First-draft behavior and keys:
  a curved segment's handles start at its thirds, Shift+C with no `to` flips the lot by whether
  any is straight, and Shift+double-click flips one segment
  (`packages/path-tools/src/segmentType/convertSegments.ts`). Shift+C is also what the path
  constraints lab tunes onto `unconstrainAnchors`.
  Closes when the maintainer has driven segment type hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune anchor fields hands-on, with the maintainer driving.** First-draft behavior: the
  panel shows X and Y for any selection and handles only for a lone anchor, a typed handle mirrors
  on a smooth anchor, `+=`/`-=` offsets each anchor by its own amount, and draw shows it at the
  top of Properties in points (`packages/ui-canvas/src/components/inspector/AnchorFields/`,
  `packages/geom/src/paths/anchorFields.ts`, `apps/draw/src/RightSidebar.tsx`).
  Closes when the maintainer has driven anchor fields hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune the Girth tool hands-on, with the maintainer driving.** First-draft behavior and
  keys: Shift+W in draw; how near an edge a press must land to grab it (6 px, Grab reach in the last-operation
  panel after a drag); Alt moving one edge alone (One edge only in that panel flips it) and Alt-click clearing a
  width point; and whether a press between anchors should insert one
  (`packages/path-tools/src/girth/`).
  Closes when the maintainer has driven the Girth tool hands-on and the defaults and keys he picks are
  committed.
- **(P2) [maintainer] Tune snapping hands-on, with the maintainer driving.** First-draft behavior: one
  `targets.snapPx` reach of 8; every canvas snapping point gestures to other nodes' anchors through
  a default `'path-snap'` source; every path kind on, `nearest` included, once a consumer registers
  `pathSnapSource()`; the readout's glyphs, its fixed orange, and where a label sits; Ctrl to
  suspend; and that draw turns on the grid, measurement ends and anchors but not the other path kinds
  ([`docs/snapping.md`](./snapping.md), `packages/core/src/domains/snap/`,
  `packages/core/src/domains/paths/pathSnap/`).
  Closes when the maintainer has driven snapping hands-on and the defaults and keys he picks are
  committed.
- **(P3) [design] A round or square line cap shows inside hollow marker heads and past open ones** (scour stroke_2
  D12 D14). `triangle-hollow` and `diamond-hollow` cut the line at their back edge, so the cap reaches into the
  hollow; `arrow-open` and the crow's feet cut at or near the tip, so it pokes past (`strokeMarkerShapes.ts`). Cutting
  a marker-bearing end back by the cap's reach too means SVG's `markerDefs`/`seatedHeads`/`readMarkers` and PDF's
  `strokeOps` writing and reading that cut, since SVG places the head by the same inset it cuts the line by. Closes
  when no cap shows inside or past a head, proven by stroke, SVG and PDF round-trip tests for each cap.
- **(P3) [design] Outline Stroke drops a stroke's per-anchor colors** (scour path-tools.part2_1 D10).
  `applyOutlineStroke` (`outlines/outlineStroke.ts`) keeps the paint and drops `vertexColors`, which ramp by arc
  length along the ribbon; the outline's anchors don't line up with the stroke's, and a fill's vertex colors blend
  over its triangulation. Needs a way for a filled region to carry a ramp along the stroke (each outline anchor's
  source arc length, or a gradient fill). Closes when an outlined stroke shows the colors it showed as a stroke.

## Animation import

Animated SVG and Lottie come in as scene nodes plus an animator `Clip` whose tracks name what they move, with a
`ClipBinder` returned beside them for `bindClip`. SMIL and CSS animation import go in `@weasel-js/svg`, not a
package of their own (2026-11-25). Whatever an importer cannot map (SMIL syncbase `begin`, Lottie expressions) is
reported to the caller, never dropped silently.

**A timing or curve capability lands in blits first (2026-11-25).** blits (`@msb235/blits`, `~/src/blits`) is
the innermost kernel and animator runs on it; weasel's share of each entry below is carrying the capability in
`Clip` and binding it to the scene, never a parallel implementation in animator. Each names the blits entry it
waits on.

**Imported tracks bind through one general node-data target in core (2026-11-25)**: a `Target` over any field of
a scene node's data, shown through the same hold mechanism as the pose target with no ops per frame, rather than a
registry per property. Trim keeps its paint-context registry: measured 2026-11-25, a trim shown through node data
builds a frame's commands 2.2× slower at 100 and 1,000 nodes (`tests/perf/scene/trim-data-ply.bench.ts`). An animated `transform` moves each shape's pose by the change from the transform the
import baked, and animated geometry attributes are re-lowered each sample (`svgClipBinder`, built 2026-11-25).

- **(P3) [agent] An imported `rotate="auto"` faces the way the keys travel where its `keyPoints` run back along the
  path or jump** (2026-12-14). SMIL turns the target to the path's own direction there (Chromium:
  `PointAndNormalAtLength`); blits' keys `face` follows the keys' direction of travel, so the import warns
  (`smilMotion.ts`). Wants a blits face that follows the path a pace measures rather than the keys' order. Closes
  when a backward `keyPoints` run with `rotate="auto"` matches Chromium in `smilChromium.browser.test.ts`.

- **(P3) [agent] Position tracks move in straight lines between keys** (2026-11-25). Each axis lerps on its own, so
  a curve shapes timing only. Lottie gives position keys spatial in/out tangents apart from the timing ease,
  "roving" keys retimed for constant speed, and auto-orient along the path (blits: "Keys on a vector channel
  travel a curve"). Closes when `Clip` carries spatial tangents, constant speed and orient-along-path.

### Animation export follow-ups

Left open when the CSS, SMIL and Lottie writers landed (2026-11-26).

- **(P3) [maintainer] Should a paused svgClipBinder timeline at its end commit its end state?** Spot fix batch 1
  (`38a0f22e70`, 2026-11-30, scour D11) holds a paused timeline at its end until it plays, and changed three
  svgClipBinder tests to resume first. Closes on a ruling, with another fix of D11 if it should commit.

## Audio

- **(P3) [maintainer] Decide whether audio's scheduling runs on blits** (2026-12-13, from the guide's Chapter 44).
  CLAUDE.md makes blits the kernel for voices, clocks, and mixing, and says a timing capability is built there
  first. `packages/audio` imports neither blits nor `@weasel-js/clock`: its own lookahead scheduler wakes on a
  Worker timer and books onto `AudioContext.currentTime`, with its own voice pool. Closes when it runs on blits, or
  when CLAUDE.md says audio's clock stands apart and why.

- **(P3) [maintainer] Nobody has listened to the side-scroller's music bed.** `MUSIC_GAIN`
  in `usePlatformerAudio.ts` is set by measurement, to the RMS of the render
  the bed replaced, and `platformerBed.browser.test.ts` holds it there. What is
  left is the bus gain chosen by ear, or `createCompressorEffect` on the music
  bus in its place.
  Closes when the maintainer has listened to the side-scroller and set the music bus by ear, as a gain or
  a compressor.

- **(P3) [maintainer] Nobody has listened to the generative score.** Every number
  `resolveScoreMood` maps a mood through was chosen from descriptions of the four
  cues and is tested as structure only. Whether dread reads as dread is for
  ears: the `score` demo (`apps/site/demos/ScoreDemo.tsx`) plays each cue with
  its parameters beside the sliders.
  Closes when the maintainer has listened to all four cues in the `score` demo and kept or retuned their
  `resolveScoreMood`.

---

## Selection, actions & UI panels

- **(P3) [design] A preset has no role for resize behavior, and the `resizePolicy` dep can't be written without a
  cast** (2026-12-13, seen in the guide's Chapter 48 example). `FeaturePreset` folds `moveBehaviors` into every move
  (`SceneCanvas/features.ts`), but a resize reads its constraints only from the `resizePolicy` dep, so a packaged
  feature publishes it from a preset component calling `useResizePolicyDepSource`; and that dep is typed
  `ResizePolicy<unknown>` (`engineDeps.ts`), whose `constraints` resolve to `never[]`, so a contribution's `deps`
  can't hold one. Closes when a preset carries resize constraints in a role of its own, merged across presets as
  `moveBehaviors` are, and Chapter 48's `MinSize` component is deleted for it.

- **(P3) A viewer cannot be made from a `SceneCanvas`** (2026-12-13, read from source; the guide's Chapter 38).
  Every canvas registers undo and redo with their keys whatever its presets (`BASELINE_ACTIONS`,
  `packages/core/src/canvas/SceneCanvas/presets/baseline.ts`), and an editing session has no read-only form, so a
  canvas meant only to show a document can still undo it; only `<SceneViewCanvas>` never writes. Chapter 51's
  skeleton plans a viewer as a canvas with `presets.view`, which would undo. Closes when a canvas or a session can
  be made read-only (undo and redo included) and Chapter 38's viewer section uses it.

- **(P3) The minimap marks and moves one view only** (2026-12-13, read from source; the guide's Chapter 37).
  `createMinimapContribution` draws its outline from `rootView` and every action in `packages/minimap/src/actions.ts`
  moves `rootView`; `<MinimapCanvas>` takes one `mainView`. A `<ViewMarker>` added inside the contribution's view
  cannot be dragged, since its view-scoped bindings outrank `view-marker.drag`. So Chapter 37's split view builds its
  minimap from a third `SceneCanvas` and a `ViewMarker` per pane. Closes when both forms take more marker sources
  (`AimSource[]`) and a grab on a marker outranks `minimap.center` and `minimap.pan`, and the chapter's example
  uses the package.

- **(P3) `usePageFit` cannot fit below 10%** (2026-12-13, read from source; the guide's step 36).
  `fitViewToBounds` takes `minScale` (default 0.1, `packages/core/src/core/viewport/fitViewToBounds.ts`), but
  `usePageFit` (`packages/editor/src/usePageFit.ts`) passes none through, so a page wider than ten views is
  never fitted whole; step 36 splits its 50,000 boxes over ten pages for it. Closes when `usePageFit` takes
  `minScale` and passes it on.

- **(P2) [maintainer] Design the UI and schema for a job queue** (2026-12-10). Long-running work (exports,
  renders, imports, batch ops) has no shared way to queue, report progress, cancel or retry. The logic
  presumably becomes a new package with no React in it (job record, states, progress, cancel, persistence
  through `storage`), so a player can run jobs without the panel; the queue panel lives apart in ui. Closes
  when a spec under `docs/superpowers/specs/` settles the schema and the panel's design.

- **(P2) [maintainer] prefs: the store and the condition reader disagree on a `{ $by, $in }` value** (2026-12-06).
  Guided fix 295 (prefs-schema.kinds D1, D24) made the strict call, recorded in `docs/unruled.md` under "Audit scour
  fix 295": the condition reader takes `{ $by, $in }` as split by each stored scope's selector, except on an object,
  map, union, or app-defined leaf with no `scopes`. The prefs store still reads that shape as split on those leaves, so
  the two disagree there. Closes when the call is ruled and the store follows it.

- **(P3) ui MenuBar: a handle, so a `ToolbarDock` can move it** (2026-12-13, found drafting the guide's Chapter 30).
  A movable dock moves a bar by the lead its `Bar` draws, which spreads `useDockHandle()`'s props
  (`Bar/barLeadHandle.tsx`). `MenuBar` draws no lead and never calls the hook, so a menu bar passed as a `DockBar`
  sits in its row and cannot be dragged, moved by Alt+arrows, or floated; an app has to wrap it in a bar of its own
  with a hand-made handle. Stoat's step 30 keeps its menu bar outside the dock for this reason. Closes when a
  `MenuBar` inside a movable dock shows a handle and moves as a `Bar` does, pinned by a test beside
  `useDockDrag.keys.test.tsx`.

- **(P3) [agent] ItemList's cut bars and group heads sit outside its ARIA structure** (ruled 2026-12-06).
  `useListCuts` (`packages/ui/src/components/ItemList/listCuts.tsx`) puts each `CutBar` (a focusable `separator`) and
  `renderGroup` head directly in the `grid`, `listbox`, or `list` container, none of which may own them, so grid or
  listbox navigation in a screen reader has no place for a focusable cut. Each mode needs its own valid shape (a bar
  inside a `row` and `gridcell`, or groups as `role="group"` labeled by `cutLabel`), and nesting rows changes the flat
  sibling DOM that reorder, row navigation, and the cut drag rely on. Scour defect ui.components.ItemList D27. Closes
  when every mode with cuts passes an axe check with a focused bar still moving by key.

- **(P3) [human] When a HUD contribution detaches, should the presses its window holds open be canceled?**
  `createOpenPresses().watch`'s unwatch (`packages/hud/src/openPresses.ts`) clears a release's queued sweep and
  sends nothing, and `openPresses.test.ts` "unwatching drops a sweep its release had queued" holds that on purpose
  (c8c694973d). Scour hud D15 asks the opposite: a long-pressed stepper chip whose release sweep is pending when the
  contribution re-attaches (a theme change re-memos `useHudContribution`) stays lit and keeps repeating, since the
  HUD outlives the attachment. Closes when unwatch's doc says which, with a test.

- **(P3) [maintainer] The loupe can magnify only the canvas, not the window around it** (2026-11-22). Wanted: a
  ring toggle, `Canvas | Window`, where Window magnifies everything in the tab, toolbars, panels and the lens itself
  included. A page can read those pixels only through `getDisplayMedia`; in Chromium, `preferCurrentTab` makes that a
  one-click "Share this tab" prompt, and the browser shows its sharing bar while capture runs. Firefox and Safari
  can share only a window or screen the user picks, which doesn't map back to page coordinates. Proposed shape: a
  `source` axis on `@weasel-js/loupe`'s model beside `mode`; a `windowReadback.ts` implementing `PixelReadback` from
  the tab's video track, its `pixel()` serving the eyedropper; a third ring track; Vector dimmed while Window is
  on; Window disabled without `preferCurrentTab`. Waits on whether the share prompt is acceptable. Closes when
  draw's loupe has the toggle, or the prompt is ruled out.

- **(P2) [maintainer] A lab cannot choose whether its trials share one undo history.** Each trial keeps its own
  history (`useTrialUndo`), so an edit spanning trials, such as restyling marks selected in two of them, takes an Undo
  in each. Mike (2026-12-06): let a lab's implementer choose per-trial or shared history. Until then the Select
  palette restyles only the focused trial's marks (scour labkit.annotations.panels D15, ruled fix). Closes when a lab
  can declare one shared history and a cross-trial edit undoes in one step.

- **(P3) [maintainer] Trials in one labkit workspace have no way to share params.** Each trial owns its own
  settings, so two trials meant to show one setting from different angles each get their own copy, and editing it
  in one leaves the other behind. Wants a way for trials to declare that a param is shared, and a decision on where
  the shared value lives, how undo records an edit to it, and which panel shows it (2026-11-16). Closes when two
  trials in one workspace can declare a shared param and an edit in either reaches both.

- **(P2) [maintainer] labkit's `DragDropCapability.pickUp` is declared and never called.** Its doc promises
  dragging an existing item back out of the canvas, but nothing in labkit reads it, and its `HitResult` argument
  has no producer: a trial's canvas dispatcher (`CameraInput`) mounts no `affordanceAt` or `classifyTarget`, so
  nothing hit-tests the instrument's items. Wiring it means passing a world point (or a real hit-test) instead,
  claiming the press through an affordance so the pick-up outranks the trial's pan (registration order between
  them is not stable), carrying the item with the palette's ghost and `onDragOver` feedback, and recording the
  pick-up and its drop as one undo step; removing it is a breaking change (round 50 audit, 2026-11-20). A trial warns in development when an
  instrument declares it (round 74). Closes
  when a declared `pickUp` starts a drag from the canvas, or the option and `HitResult` are gone.

- **(P3) [maintainer] A labkit tile drag shows its node's UUID as the ghost.** `<Workspace reorderable>` mounts
  windease's `DragProvider` with its default overlay, which labels the chip with the node's `meta.title` and falls
  back to its id; labkit sets no title, so dragging a trial by its title bar shows a UUID in an unthemed blue chip
  (seen 2026-11-11). Closes when the ghost shows the trial's title, or labkit draws its own.

- **(P3) [maintainer] Shift+F10 / the ContextMenu key may open the menu twice in Chrome on Windows/Linux.**
  The `menu.context` key binding opens it at the selection, and those platforms also send a
  native `contextmenu` event to the focused canvas, which would reopen it at that event's point.
  Headless Playwright sends no such event, so this is unverified. Check on a real Windows or
  Linux Chrome; if it reproduces, the likely fix is for the keydown to suppress the native event.
  Closes when Shift+F10 on a real Windows or Linux Chrome opens the menu once.

- **(P3) [waiting] Nothing in an app animates a selector's weights yet.** `createWeightAxes` gives an
  animator target the axes, and nothing yet asks for a transition.
  Closes when an app animates a selector's weights through `createWeightAxes`, or on 2026-12-31 with none,
  delete it.

- **(P3) [maintainer] Some site demos still draw a dark look in light mode.** Every demo now sits under a
  theme in the reader's mode, and a scene reads a theme color with `useColorHex`
  (`ViewportDemo`'s background). Left after the 2026-10-21 pass through every demo in light mode:
  `Kernel3dDemo`'s room, `ScoreDemo`'s roll and `EffectChartDemo`'s ground stay dark in both
  modes, which may be the look they want; undecided. Separately, the `.ckd-canvas` stage is
  `#6a6a6a` in both modes, and the scene labels drawn on it (`#a89878` in `AudioDemo`,
  `RigDemo` and `EasingsDemo`, `#1a130d` in `StrokeMarkersDemo`) are hard to read in either;
  whether the stage follows the mode is undecided, and the labels follow from that. The code
  panel's header still darkens with `rgba(0, 0, 0, 0.18)`: it sits on a sunken panel, and the
  theme's step toward `fg` would lighten it in dark mode.
  Closes when the maintainer has ruled on the three dark scenes and on whether the stage follows the
  mode, and the stage's labels and the code panel's header read in both modes.

- **(P3) [maintainer] Confirm Safari's trackpad pinch in real Safari.** `useGestureDispatcher`
  dispatches WebKit `gesturechange` as a `pinch` gesture, which `viewport.zoom`
  binds, and swallows ctrl+wheel while a claimed gesture is live. All of it is
  tested in jsdom against a stand-in event. Unverified: that Safari fires
  `gesturestart` before the first ctrl+wheel copy (if it does not, that first
  sample zooms once through the wheel binding), and that preventing
  `gesturestart` / `gesturechange` stops the page zoom in the Safari versions
  that send both channels.
  Closes when the maintainer has pinched a canvas in real Safari and seen it zoom once per sample with no
  page zoom.

- **(P3) [maintainer] `<SegmentedBar>` polish.** Visual still needs polish — literally, polish this, by eye in a
  browser. Measured in Chromium 2026-10-13, three text segments, each variant at `md` and `sm`:
  every segment sits inside its track at one height, none clips its label, and a focused segment
  draws a 2px outline, so nothing measured is known to be off. Since then `minimal` takes its font
  size from `size`, where both sizes drew at the `sm` font; nobody has looked at its `md`. The per-item `after`
  slot (2026-11-30) adds two: an icon-only segment inside a cell gets text padding, and the slot on a curved
  `Along` row is unchecked.
  Closes when the maintainer has looked at every variant at `md` and `sm` in a browser and called it
  done.

- **(P3) [maintainer] Nobody has looked at the desktop themes' bevels.** Under `win9xTheme` and
  `platinumTheme` (`@weasel-js/theme/themes/*`), every control in `@weasel-js/ui` that draws a
  raised face, a well, or a button that stays down reads the `--wzl-bevel-*` hooks;
  `packages/theme/src/hooks.ts` says which takes which. Each was chosen from computed values
  and one headless screenshot per theme, not by eye. Drawn with no bevel: a status `Bar`, a
  `minimal` segmented control, a mixed segment, and a notched slider thumb, whose clip path a
  box shadow ignores. The checkbox, radio, switch, overlays, flat segment cells, and toolbar
  strips keep their own 1px border inside the bevel, where the field frame drops its border
  through `--wzl-field-border`. The systems' own faces are named in the font stacks and not
  bundled; a bundled lookalike needs a face whose license allows it.
  Closes when the maintainer has looked at every beveled control under both themes and kept or retuned
  its hooks.

- **(P3) [agent] A plaque's muted and subtle text drop below 4.5:1 on midtone fills** (2026-12-06). Scour
  ui.components.MotifFrame_1 D12, ruled filed. plaque.module.css draws `--wzl-fg-muted` and `--wzl-fg-subtle` as the
  ink mixed 78% and 60% with the fill, and on a fill near the black-or-white switch, where the ink alone barely clears
  4.5:1, those mixes fall short (a PropertyGroup note on oklch(57% 0 0) reads about 3.8:1). Holding 4.5:1 means mixing
  by the fill's measured contrast or giving up the muted step near the switch, which is the theme's open call on muted
  text (docs/unruled.md, 2026-11-18 accessibility sweep). Deferred to that call.

- **(P3) [agent] A frame's black-or-white ink ignores what shows through a translucent tint** (2026-12-06). Scour
  ui.components.MotifFrame_1 D15, ruled filed. `inkOn` (packages/ui/src/components/inkOn.module.css) picks the ink
  from the tint's own color, so a plaque tinted `rgb(0 0 0 / 0.1)` on white gets white ink on a light gray fill.
  Choosing right needs the tint composited over the surface behind it, which a relative-color declaration cannot
  express with one origin color. Options: require an opaque tint (warn on a translucent `ColorSource` in
  `useAppearance`), composite in JS where the tint is a known color, or paint the fill opaque over the frame's surface
  and composite there. Deferred: it sets what a translucent tint means for every tinted frame.

- **(P3) [agent] A radio choice disabled with a reason is skipped by the keyboard** (2026-12-06). Scour
  ui.components.part7 D22, ruled filed. `Radio`'s `disabledReason` sets React Aria's native disabled, so arrows never
  reach the choice or its reason, against the kit's promise that a control held with a reason stays focusable. Making
  it reachable means the group lets focus land on the choice without selecting it (arrow keys select in a radio
  group), with the reason announced. This is the same call docs/unruled.md leaves open for `useRovingTabIndex`
  skipping `aria-disabled` items in ToggleBar, Bar, and ToolPalette; deferred so both land on one ruling.

- **(P3) [agent] Replaying a mix clock whose history does not reach its opening starts partway** (2026-12-06). Scour
  labkit.clock_1 D15, ruled filed. `transportControl.play` (packages/labkit/src/clock/transportControl.ts) resets a
  played-out seekable clock and seeks to 0, but `seekTransport` (packages/clock/src/clock.ts) stops at the history's
  horizon, so a 10 s mix with `keep: 1000` replays from 9 s. A reset that cannot reach its opening through history
  should rebuild the mix from the spec's factory on a fresh transport. Deferred to land with the decision on how a
  clock reopens its mix (the entries 'How should a clock learn that its mix changed?' and 'ClockFrames over a clock
  that is not seekable replays the run from 0'). Closes when that replay starts at 0.

- **(P3) [human] How should a clock learn that its mix changed?** (2026-12-02) `sameDeclaration`
  (`packages/labkit/src/clock/HeldClock.tsx`) and the trial clock's reopen key (`useTrialClockSetup.ts`) leave `mix`
  out because an inline factory is a new function each render, so a config that picks a different mix keeps playing
  the old one in the trial, `HeldClock` and `ClockFrames` (scour labkit.clock_1 D2). Either a declared key on the mix
  or a rule that `mix` is a stable reference; both change the public `ClockSpec`. Closes when a changed mix reopens
  every clock, with a test.

- **(P3) [agent] `ClockFrames` over a clock that is not seekable replays the run from 0 for every frame**
  (2026-12-02). Each frame's `HeldClock` (`packages/labkit/src/clock/HeldClock.tsx`) opens its own clock and runs it
  to its time (`runTo.ts`), so N frames cost O(N²) steps (scour labkit.clock_1 D1). One run carried forward across the
  frames needs a way to hand each frame a clock at that moment, and a reopened `ClockPosition` drops a mix's history.
  Measured 2026-12-16 over a 2,000 ms run in 10 ms steps, 5 frames 500 ms apart: 500 steps, where one pass is 200;
  with no `mix` it is now 0, since such a clock opens at its time. A mix still costs the 500: blits 1.11.0 has no way to
  copy a transport with the mixes on it as they stand (`project` only reads one back), which each frame needs.
  Closes when the frames of one run cost one pass over it.

- **(P3) [human] Should a Live lens copy get a document of its own?** (2026-12-02) An unframed root is cloned into the
  trial's own document under `.lk-lens-copy` (`packages/labkit/src/loupe/lens/cloneSource.ts`, `CloneCell.recopy`), so
  `stillCopy` strips ids and `#id` rules miss (D1), styles from the root's ancestors are lost (D2), `cloneNode` copies
  no shadow root, which blanks `Along`'s bent text (D3), and custom elements upgrade and connect on every recopy (D4)
  (scour labkit.loupe.lens_1). The framed path already copies into a frame that runs no script (`copyFrameDocument`);
  doing that for every root, with the page's stylesheets and empty copies of the root's ancestors, fixes D1, D2 and
  D4, and D3 then needs open shadow roots serialized. Closes when an unframed root's copy keeps its ids, ancestor
  styles and open shadow content and runs none of its elements' code.

- **(P3) [human] At commit, does a text edit's style win over one changed outside the edit, or merge?** (2026-12-02)
  `useTextEdit` dresses its overlay from `getStyle` once, at open, and once the edit rewrites the node's style
  (`restyleNode`, `packages/text-dom/src/heldNodeStyle.ts`) it holds a full `TextStyle` snapshot that commit writes
  back through `setStyle`, overwriting a change a scene action, collaborator or script made meanwhile; the overlay
  never shows it (scour text-dom_5 D1). Either answer, and redressing the overlay on an outside change, needs a
  node-changed signal `UseTextEditOptions` lacks. Closes when commit's behavior here is documented and tested in
  `useTextEdit.commit.test.ts`.

### WeaselDraw app follow-ups (defer)

- **(P3) [maintainer] draw's SVG Save drops the measurements.** A saved file keeps pages, title, groups,
  names and locks under the kit's `wzs:` namespace (`packages/svg/src/sceneMeta.ts`), but no layer list and
  no layer id on a shape, which it reports where shapes are on more than one, and `exportDocumentSvg` (`packages/svg/src/documentSvg.ts`) leaves out everything on
  an annotation layer as it leaves out a hidden one. Draw keeps its measurements on the `annotations` layer (`drawDocument.ts`), so a drawing saved and
  opened again has none, though a reload keeps them. Closes when the maintainer rules whether a saved file
  carries its measurements (and so the layer each shape is on), and Save and Open do what was ruled.

- **(P2) [maintainer] Tune draw's surface assets hands-on, with the maintainer driving.** Which groups form which
  asset, each one's default surface, and where switching lives were picked without anyone using
  them (`apps/draw/src/surfaces/assets.tsx`). Today Arrange (reorder, align, distribute, flip),
  Pathfinder, and Path (path, anchors) default to toolbars in the dock row under the command row; a panel's header
  switches it from a menu button showing its surface, and a toolbar or menu button switches from its
  context menu and, for a menu, from the menu's last rows. Preferences lists every asset with its
  surface and flags.
  Closes when the maintainer has driven a tuning session through draw's surface assets and their groups,
  defaults, and switching are what he settled on.

---

### d3 integration plugin

- **(P3) [maintainer] `d3-zoom` / `d3-drag` adapters — parked.** Both duplicate kit systems
  (the `viewport.zoom` / `viewport.dragPan` / `viewport.wheelPan` actions, `useHandTool`,
  `useViewAnimation`; `useDragGesture`).
  Worth building only for d3 semantics the kit genuinely lacks, not for parity —
  none identified yet.
  Closes when a d3 zoom or drag behavior the kit lacks is named and adapted, or on 2026-12-31 with none,
  delete it.

---

- **(P3) [maintainer] Which modifier-click on a Tree twisty folds more than one row?** Proposed (2026-12-01, not
  confirmed): Option-click folds that branch at every level, as Finder, Xcode, and DevTools do; Cmd/Ctrl-click folds
  every branch in the tree. Today `TreeRowLead.tsx` returns early on any modifier. Hook points: `fold()`,
  `bindRowPointer` (`treeRowPointer.ts`), and `useTreeFold` (`treeUtils.ts`). Closes when the keys are confirmed and
  it lands.
- **(P2) Canvas chrome follows the theme** (2026-12-13, found drafting the guide's Chapter 31). What the kit
  paints on a canvas is literal colors, so switching `data-wzl-mode` changes none of it: the selection outline
  (`#f0e0a8`, `packages/editing/src/chrome/overlay.ts:49`), the resize handles (`#d4c4a8` and `#1a130d`,
  `packages/editing/src/chrome/handleCommands.ts:23`), the grid's lines (`rgba(128, 128, 128, …)`,
  `packages/guides/src/grid/layer.ts:71`), and the overlay role strokes
  (`packages/core/src/canvas/overlayRoleStrokes.ts:7`). `ChromeState` carries no theme and an affordance's paint takes
  a literal, so an app that themes its own chrome keeps the resolved colors beside the canvas and asks for a frame
  through `PresetBuildContext.requestRedraw`, which is documented for a tool preview (Stoat's step 31 does this in
  `handle.ts` and `HandleTheme.tsx`). Core does not depend on `@weasel-js/theme`, so the seam is a record of resolved
  chrome colors a host hands a canvas (and a 3D host its own), with the repaint on change. Closes when the kit's
  chrome reads that record, a mode switch repaints it, and Stoat's step drops its `WeakMap`.


## forge

`@weasel-js/forge` is the component workshop built on labkit: each story renders
in the workshop page as a lab trial with controls. A story that sets `isolate`
renders in an iframe ("frame") instead; that path is frozen, kept for as long
as any story needs it, and `check:forge-isolate` holds the count. It is the
only story runner in the repo.

- **(P2) [human] Should a hash change to a forge story with no `t` take a paused playhead to its start?**
  (2026-11-30; scour area forge.timeline, D7.) Today `RoutePlayhead` leaves the clock where it stands, and
  `timeline.test.tsx` "leaves the clock alone when the hash holds none" holds that. The scour reads it as a bug:
  going Back to an entry with no `t` leaves the playhead paused off its start, and `toUrl` writes the old `t` back
  into that entry. A fix was tried and reverted on `inline-spot-fixes-2` because it breaks that test. Decide which
  rule holds; then fix or rule D7 dismissed in skulkr.

- **(P3) [design] The lab header's shortcuts do nothing while a story's iframe has focus** (scour
  forge.shell.part1_4 D10). Key events stay in the frame's document, so ⌘I (Info) and every other header item's
  `keys` miss once a click lands in an isolated story; forge's frame protocol (`protocol/messages.ts`) carries no
  keys. Fixing it means the frame posting the modified keydowns it does not handle to the shell, which runs them
  through the header's bindings, without stealing keys a story binds itself. Closes when ⌘I opens Info with an
  isolated story focused, proven by a browser test.

- **(P3) [waiting] What holds `fseventsd` when macOS file events stop arriving is not known.** Measured
  2026-10-13 with `fseventsd` at 98% CPU and 2.6 GB: a write in a temp directory reached neither
  `fs.watch` on that directory nor the `fsevents` module in 12 seconds, while a watch on the file
  itself fired at once, and a dev server served none of three edits. Every dev server in the repo
  now warns when it starts in this state (`watchProbe`, `packages/forge/src/vite/watchProbe.ts`),
  and the one test that needs a real watcher skips. Since 2026-10-30 the symptom is covered: dev
  servers find unreported edits by modification time (`watchRecovery`, beside `watchProbe`), so a
  page gets the edit within seconds rather than never. The cause needs the machine in that state.
  Closes when a capture of `fseventsd` in that state (a `sample` or `spindump`) names what holds it, or
  on 2026-12-31 with no sighting, delete it.

---

- **(P3) [maintainer] Icons for the package pages.** Said to be specced (gray and blue React icons, an orange
  window, and three others), but no spec has been found in the repo or in either account's weasel transcripts.
  It lives in the "Packages page icons prototype" Remote Control session (said 2026-11-07).
  Closes when the icons are on the package pages.

## Demos & visual regression

- **(P3) [maintainer] Ten published packages have no badge on the site's Releases chips:** `export`, `lottie`,
  `paint-kinds`, `prefs-editor`, `prefs-schema`, `replay`, `scale`, `text-tools`, `tiles`, and `ui-canvas`. `PACKAGE_ICONS`
  (`apps/site/releaseIcons.ts`) has no entry for them, so their chips draw no glyph; the badges are drawn in
  `apps/site/icons/packages.mjs` and need the maintainer's sketch first. `releaseIcons.test.ts` holds the list
  and fails on a new package without one. Closes when every one has one.

- **(P3) [waiting] `watchRecovery.test.ts`'s "pushes an unreported edit to a stylesheet another one imports once it
  has been quiet" fails on the fleet some of the time.** On 2026-12-13 it failed on two nodes (the batch run of
  f51daa2abd and a lone run on studio) and passed in the batch run of 6425f8a516 and alone on this machine. Each
  failure had a push with no `[watch] part.css changed with no file event` warning, so vite's own watcher seems to have
  reported the edit to `part.css`, which the test tells it to ignore; read from the log, not confirmed. The ledger held
  no fleet pass for the file between 2026-12-06 and that batch, though the test landed on 2026-12-11 (c496409424).
  Closes when a failure's pushed payload is logged and names its source, which makes it a fix, or on 2027-01-31 with no
  further failure, delete it.

- **(P3) [waiting] `segmentsAlong`'s first "a lit end segment fills the well round its cap" case failed
  intermittently** (full fleet run of `main` at `437648aa4`, 2026-10-26). Since ac92a714c the test waits
  for `document.fonts.ready` after a first frame; that the face was the cause is inferred, not
  reproduced. Delete the entry if the next full runs pass it.
  Closes when 10 full fleet runs after 2026-10-26 pass it, or at its next failure, which makes it a fix.
- **(P3) [waiting] `LabFit.browser.test.tsx`'s "sidebar fits a medium viewport" failed once in a full fleet
  run.** At 5aad5f94b on 2026-10-21 (onto job fe292e77, 2791 ms) the browser project failed it; the
  same file passed 15 of 15 in three runs alone on the fleet at the same commit. 2791 ms is the
  test's 2 s `waitFor` running out, so whatever was wrong held for 2 s. Its assertion is lost
  because `onto logs` keeps only stdout, and vitest's failure report goes to stderr (checked
  2026-10-21 with a test failing on purpose); the test now prints to stdout each problem it saw
  and when, plus `document.fonts.status`, so the next sighting names the cause. Ruled out on
  2026-10-21, on teitou: CPU slowness — the sidebar fixture settled within 412 ms at every
  viewport under 20× CDP CPU throttling (36 runs) — and six tabs of contention, where 12 copies
  of the file at 4× throttling settled all 540 cases within 321 ms. The lab has no `storageKey`
  here, so no persisted sidebar width carries between tests or files.
  Closes when the next failure's stdout names the problem it saw, which makes it a fix, or on 2026-11-30
  with no second sighting, delete it.

- **(P3) [waiting] `MenuTextValue.browser.test.tsx`'s "commits it on Enter without closing" closed the menu once under load.**
  In the full fleet run of 7168695bf (2026-11-03) `close` was called once, with no arguments, by the time Enter
  had committed `Nested`; the file passed alone on the fleet minutes later, and in about 45 other full runs. The failure
  screenshot (still on studio, under `.vitest/attachments/failure-screenshots/`) shows the menu whole, Name highlighted,
  `Nested` in the field and the field's focus border mid-fade, so focus had just left it. `close` was a mock, so it
  could have been called any time after render. Read from the code (2026-11-03), no path reaches it from the test's
  own input: the controller closes only on Escape, Tab or choosing an item, and the field's keys never reach it; the
  dismiss closes on a window `blur`, a `resize`, or a press or wheel outside the panel. Ruled out by reading vitest
  5.1 and Playwright, not by a run: a `blur` from another tab (Playwright emulates focus per page), from another frame
  (each tab holds one test iframe, and the orchestrator focuses nothing), a `resize` from the next file's viewport
  reset (it lands before `execute`), and a command left running by an earlier file (no test timed out in that run, and
  every `userEvent`/`commands` call is awaited). The test now records the event each `close` and `set` call ran
  in, and requires that Enter's keydown wrote the row, so the next failure names its trigger.
  Also ruled out by reading (2026-11-05): the fading focus border is Enter handing focus to the panel, which every
  pass does; the click's own events (its bubbled press opens a text row, its pointerup is disarmed, and vitest's
  `focusIframe` calls `window.focus()` only with focus on `body`); and an earlier file's frame, which vitest
  removes before it creates the next.
  Closes when the cause is found and fixed, or after 20 fleet full runs with the file green.

- **(P3) [waiting] `effect-chart.spec.ts`'s `maxDiffRatio` of 0.004 was copied from `diagram.spec.ts`.** Its
  baselines were first captured on 2026-10-26 (CI run 40266349908); once a few CI runs have compared
  against them, set the ratio from the diffs they report.
  Closes when `maxDiffRatio` in `tests/visual/effect-chart.spec.ts` is set from the largest diff five CI
  runs report against these baselines.

- **(P3) [waiting] A dev server on orochi has missed a file write.** A site dev server there served a file
  as it was before an edit on 2026-10-12, and a `touch` did not wake it. Seen once and not
  reproduced. `forge/src/vite/plugin.test.ts` lost file events for its temp directory the same way,
  7 of 26 tests in one run on 2026-10-13, and polls since. Every dev server now recovers from a
  missed event (2026-10-30): `watchRecovery` (`packages/forge/src/vite/watchRecovery.ts`, in
  `devWatch()` and forge's plugin) compares each served file's modification time with the one vite
  read, on each request and after two quiet seconds, and logs `[watch] <file> changed with no file
  event` when it fixes one. What is left is the cause: the next time that line appears for a file in
  a checkout, note the server, the file, and whether `fseventsd` was busy, here.
  Sighting (2026-11-22): dev:draw, edits to `packages/hud/src/**` with `fseventsd` at 103% CPU and 2.9 GB.
  The server logged that it had fallen back to modification times, but the edits never reached the page:
  draw loads `@weasel-js/hud` from the workspace pre-bundle (`scripts/vite-prebundle.ts`), and recovery checks
  only files the server serves itself, so the stale bundle stood until `emilia restart dev:draw`. Recovery
  covering the pre-bundle's inputs is the fix for that half.
  Closes when such a line is recorded here with its server, file, and `fseventsd` state, or on 2026-12-31
  with none, delete it.

---

## Text & fonts

- **(P3) [design] A player that draws text nodes installs editing: `TEXT_PAINTER` ships only from
  `@weasel-js/text-tools`** (2026-12-13, seen in the guide's Chapter 48 example). The painter imports nothing from
  editing (`text-tools/src/node/textPainter.ts`), but the package depends on `@weasel-js/editing` and exports it from
  its root, so a viewer showing a document with labels installs the authoring side (CLAUDE.md, "Plan for two
  consumers"). The same split as plot's entry under "Release-gate & build hygiene". Closes when the text painter and
  what it reads come from a package with no editing dependency, and Chapter 48's runtime half imports it from there.
- **(P2) The debug overlay's text is set in a font nothing registers** (2026-12-13, seen in the guide's step 36
  test log on the fleet). `createDebugOverlayLayer.ts` (id labels) and `overlayPanels.ts` (`MONO`) in core's `debug/`
  ask for `ui-monospace, Menlo, monospace`, and an app that has not registered that family gets "weasel: no metrics
  for …" and the overlay's text lays out as nothing. Closes when the overlay sets its text in a face the kit
  registers itself (or registers its own), and step 36's debug-sink test logs no "no metrics" line.

## Scale

Arcs toward scenes far larger than a screen (2026-11-19, from comparing pezlie's wall, which pans a
1.1M-cell corpus at 60 fps). Render-time visibility landed on 2026-11-19, and level of detail, tile
pyramids and streaming on 2026-11-21 (`docs/concepts.md`, "Visibility index" and the sections after it);
these entries are what is left of them.

- **(P3) [human] Does a repeat null from a pyramid's `bake` do work?** `TilePyramid.run` counts every null
  answer against `budget.tiles` (`packages/tiles/src/pyramid.ts`, `run`), so an async baker that answers null
  until its worker finishes bakes only `tiles` keys at a time (scour tiles D7). Core's `tileSplit` baker does
  part of a tile on each repeat call, so its nulls are work; and it throws the part away when an edit meets it,
  while the pyramid assumes a null bake keeps its pre-edit work and marks the finished tile stale, costing one
  extra bake per edit that meets a tile mid-bake (scour tiles D14). Decide the contract: whether a repeat null
  counts against the cap, and whether an edit restarts a bake in flight (`dirty` would then clear its
  in-flight record). Closes when `TileBudget` and `bake`'s doc say which and both follow it.
- **(P3) [human] Past exact tile indices, should a plane pyramid draw live instead of coarse?** The plane
  scheme's `levelFor` (`packages/tiles/src/scheme.ts`) caps the level where tile indices stay exact, so a view
  1e18 units out zoomed to level 3 draws tiles of a far coarser level, blurred (scour tiles D10). Answering a
  non-finite level there would make `run` draw live, as past `maxLevel`, but `scheme.test.ts` "keeps the level
  where every tile index on screen is an exact integer" asserts a finite clamped level on purpose (b095133f3b).
  Closes when the scheme's doc says which and a test holds it.

## Backends (WebGL future)

- **(P3) A layer's `effects` cannot depend on the view** (2026-12-13, read from source; the guide's Chapter 39).
  `RenderLayer.effects` is a fixed list (`packages/core/src/core/layers/render.ts`), while `LayerGroup.effects` also
  takes `(view, dims) => Effect[]` (`layerGroup.ts`), so an effect sized in CSS pixels on one layer needs `dims.dpr`
  and Chapter 39's page shadow builds its group by hand inside `draw`. Closes when `RenderLayer.effects` takes the
  same function form and the example uses it.

- **(P3) [waiting] Gradient ramp resolution at print scale** — 1×256 LINEAR ramps verified adequate for 8-bit
  output (interpolation error < 1/255 per channel); revisit only if >8-bit output lands.
  Closes when output deeper than 8 bits lands and the ramp's error is measured under one step of it, or
  on 2027-01-01 with none, delete it.

- **(P3) [design] `colorAt` under `<SceneCanvas worker>` samples the default draw, not the worker's** (scour
  core.canvas.SceneCanvas.part2_2 D1). `useSceneColorAt` paints the kit's `defaultDrawOne` on the main thread, so a
  custom `drawOne` in the worker, and the page ghosts, sample wrong. A true answer comes from the worker, which makes
  `colorAt` asynchronous. Closes when worker-mode `colorAt` returns the worker's pixels, proven by a browser test with a
  custom `drawOne`.

- **(P3) [design] An isolated group tests its children's pick ids before its alpha and color matrix map them**
  (scour renderer.draw_2 D9 D13). Inside the buffer, `idDrawn` (`idFrame.ts`) holds each child to `minAlpha` under
  the identity `pushIsolated` puts on the stack, so a child that qualifies only after the group's mapping loses its id
  to the group's, or to none when the group has none (`idComposite.ts`). Lowering the inner threshold would let a faint
  child over an opaque sibling take the pick. Closes when an isolated child picks as it would un-isolated, proven by
  `idComposite` tests with a mapping that raises alpha.
(WebGL1 fallback explicitly rejected — WebGL2 only.)

---

## Release-gate & build hygiene

- **(P3) [agent] Move the property tests to fast-check 5** (2026-12-17). 610 files import fast-check, held at 4.11 by the
  dependency update because in 5 `assert` always returns a promise: an unawaited one lets its test pass before the property
  has run, and neither the typecheck nor the suite reliably says so. `sample` is async too, the default export is gone,
  `infiniteStream` is renamed, and `timeout` is no longer an `assert` parameter. Wants a codemod that awaits every `assert` and
  `sample`, and a check that fails on an unawaited one. Closes when fast-check is on 5 with that check in the gate.

- **(P3) [design] Split `@weasel-js/plot`'s authoring half (`PlotView`, editing integrations, structure setters) from
  its compiler entry, so a player installs neither editing nor text-tools** (2026-12-05). Scour plot.part1_3 D13, ruled
  filed: CLAUDE.md ("What gets its own package") puts a feature's runtime and authoring halves in separate packages or
  subpaths, and plot's one entry exports `compilePlot` and `plotSpecs` beside `PlotView` and the editing integrations,
  with `@weasel-js/editing` a dependency and `@weasel-js/text-tools` a peer. A subpath stops the import but not the
  install, so the fix is a package split, which breaks the 2.0 entry. Closes when the scour defects' scenarios pass, with tests.
- **(P3) [design] A player that loads connectors installs editing: `withDiagramRegistry` and the edge derive-path
  registry ship only from `@weasel-js/diagram`'s root** (2026-12-13, seen in the guide's Chapter 51 example). The
  diagram package depends on `@weasel-js/editing`, so a viewer of any document with connectors installs the authoring
  side (CLAUDE.md, "Plan for two consumers"); Chapter 51's viewer file holds no connector for this reason. The same
  split as plot's entry above. Closes when the derive-path registry comes from an entry with no editing dependency.

- **(P3) [maintainer] Consider a check that a player's packages never reach authoring ones** (2026-11-25). CLAUDE.md
  ("What gets its own package") says package lines are drawn so a distributable player installs only runtime
  packages, never the composer's editing, tools, chrome, prefs or devtools; nothing enforces it. Likely shape: a
  `weasel.role` (`runtime` / `authoring`) in each manifest beside `weasel.tier`, and `check:tiers` (or a sibling)
  failing a `runtime` package whose dependency closure reaches an `authoring` one. Needs the maintainer to rule on
  whether to build it and how each package is classed. Closes when the check runs in the gate, or the maintainer
  rules it out.

- **(P3) [maintainer] Without rolldown's native binding, vite 8.3.8 writes a lazy import's preload list as `[]`
  and a stray hash, and the bundle does not parse** (2026-11-21). Not weasel's: nothing here installs without
  optional dependencies; it showed up building skulkr's dashboard with `npm ci --omit=optional`, which drops
  `@rolldown/binding-darwin-arm64`. Reproduction, on teitou (rolldown 1.2.19):

  ```sh
  mkdir r && cd r && echo '{"type":"module","devDependencies":{"vite":"8.3.8"}}' > package.json
  echo '<script type="module" src="./main.js"></script>' > index.html
  echo "(async () => (await import('./lazy.js')).x)().then(console.log);" > main.js
  echo 'export const x = 1;' > lazy.js
  npm install --omit=optional && npx vite build && grep -o '},\[\][0-9a-f]*)' dist/assets/*.js
  # },[]ef065ca479353b7f1dbfaa9906aadf54)   with a plain `npm install`: },[])
  ```

  Closes when the maintainer has decided whether to report it upstream to vite and has done so, or has ruled it
  not worth reporting.

- **(P2) [maintainer] Make the changelogs something a reader can use** (2026-11-21). The audit rounds write
  a changeset per fix, so 3,827 were pending before 2.0.0 and `packages/core/CHANGELOG.md` was already
  13,131 lines: a reader deciding whether to upgrade gets thousands of one-line fixes with a few real
  changes buried in them, in every package's `CHANGELOG.md`. The site's Releases page lists fixes only when asked
  (2026-12-01: 203 of the 2,677 pending entries are listed). Needs
  a design for what a release's notes are (grouping, rollups of fixes by area, what gets its own entry,
  what the per-package files hold) and the maintainer's ruling on it. Closes when the ruled design ships
  in `scripts/release/` and the next release's notes are written that way.

- **(P3) A CSF argType's `if` reads the trial's config, not the frame-local args the story renders with**
  (2026-11-21, `packages/forge/src/csf/argsToSchema.ts` `conditionOf`). An `updateArgs({ mode: undefined })`, or a
  `mode` set to a function, stays in the story's `Scoped` state (`csf/shims/preview-api.ts`), so a control gated on
  `mode` still answers by the config's or the story's own `mode`, where Storybook answers by the args the story
  renders with. Two things are missing underneath: which render's local args count, since a trial and each of its
  Live lens copies hold their own, and a way to have the in-page panel's predicates rerun on a change that is not
  the config's (the frame path can resend its answers for the same config key). Closes when a control gated by `if`
  shows and hides by a frame-local value, in page and isolated.

- **(P3) A story test mounts no icon registry, though the workshop does** (2026-12-13, the guide's step 35). The
  workshop's root wraps every story in `kitIcons` plus the frame config's tables (`kitIcons.tsx`), but `runStory`
  renders into a plain React root (`test/runStory.tsx`), so a story drawing a glyph logs "no icon … is registered"
  under `forge-stories` unless its meta brings a registry decorator, as `Inspector.stories.tsx` in step 35 does. Read
  from source, not run without the decorator. Closes when `runStory` mounts the same registry the workshop does and
  that decorator goes.

- **(P3) forge's axe sweep skips `ClockFrames.stories.tsx`, and knows `Field`'s unnamed slider thumbs** (2026-11-20,
  `apps/forge/a11y.known.ts`). Both failed every full run from 2026-11-19 on. ClockFrames throws "usePlayhead: this
  story declares no timeline" in the browser sweep though it declares one, and renders under `runStory` in jsdom, so
  the cause is in the browser runner's setup. Closes when the sweep renders ClockFrames and its `UNSWEPT` entry goes,
  and when `Slider` names its thumbs so Field's `aria-input-field-name` entry goes.

- **(P3) forge's focus-ring sweep (`npm run test:a11y`) reports portal stops with no ring** (2026-12-09, guided fix
  590, apps.forge D10 at bcc390c01c). With that fix the on-demand sweep reaches stops it skipped: labkit `LensOverlay`'s
  "Lenses" `role="application"` div (`tabIndex` 0, `outline: none`) in several stories, and the "resize trial 1/2"
  separators. The sweep already failed on axe rules before (e.g. `dlitem` in Counts). Closes when `npm run test:a11y`
  passes, or lists each remaining stop in `apps/forge/a11y.known.ts` with a reason.

- **(P3) [waiting] The gate's `npm run lint` step failed in 93 ms with no output** in the full run of
  `0852e33894` (2026-11-18), while `npm run lint` alone on the same commit on the fleet linted the repo and exited
  0. 93 ms is too short for eslint to have linted anything, so it died starting up, printing nothing. The gate
  now reports a failed step's exit code and signal. Closes when it fails that way again and those say why, or
  after five more full runs without it.

- **(P3) [waiting] `typedoc/headerComments.test.mjs` "open no file with a doc comment on an export list" failed
  under the full suite** on studio at `c38ba3732` (2026-11-15), its retry too, taking 11.9 s against 1.3 s alone.
  It passed alone here and on studio's tree at the same commit, and passed in the next full run. It reads every
  `packages/*/src` file, so the likely cause is a file another project writes there mid-run; none was found, and
  the log omits which files it flagged. Closes on a second sighting with the flagged paths printed (fix the
  writer) or when 2026-12-15 passes without one.

- **(P3) [waiting] `diagram/src/avoid/avoid.scene.test.ts` "previews a drag frame without writing the scene"
  got an empty preview once under the full suite** on teitou at `4d760ec147` (2026-11-17), then passed 6 of 6
  runs alone here, 3 of 3 alone on teitou, and the next full run. The router keeps no time budget, so load
  alone should not change its answer. Closes on a second sighting (find the order-dependent state) or on
  2026-12-17 with none, delete it.

- **(P3) [waiting] `workerRender.browser.test.tsx` "dims a node by the alpha the page computes" read a null pixel
  once under the full suite** at `b7ed8c10f` (2026-11-11), then passed 3 of 3 runs alone. Waiting on a second
  sighting under load.

- **(P3) [waiting] typedoc's own minimatch 10 carries GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4 (both
  moderate, dev only).** Neither is reachable: the first needs an attacker's glob pattern and ours come from our
  own typedoc configs, and typedoc never calls `escape`, which the second is about. The root overrides minimatch
  to 11 under eslint, typescript-eslint, and ts-morph; typedoc 0.28.20 calls `matchOne`, which minimatch 11
  removed (`build:forge` exited "mini.matchOne is not a function", 2026-11-07), so it keeps 10.2.6. The upstream
  fix is TypeStrong/typedoc#3151, open with no maintainer review on 2026-12-18. Closes when a typedoc release takes
  minimatch 11.0.8 or later, leaving `npm audit` at 0.

- **(P2) GitHub CI's `test:browser` step fails on every push to `main`** (since 2026-11-29; worked 2026-12-05).
  Run 47599313867 failed six files. Fixed from its log, unconfirmed until a push runs CI:
  `PrefSchemaEditor.multi` clicked with `metaKey`, which is not Linux's multi-select key; `ThemePrefs.narrow` read
  the rail before the lab laid out its panes; the whole-sheet `calibration` cases outran their 45 s cap on the
  runner (one passing case took 90 s). `tiledLayer` now waits for the tiles to match rather than 30 frames, but
  a mean difference of 22 may be software GL rather than slowness. Open: `tileBake`'s seams differ by up to 23
  on CI (at most 2 on the fleet), likely SwiftShader's filtering at the gutter, unread. CI now uploads failure
  screenshots (`browser-failure-screenshots`). Not gating (compat checks never do), but a red CI hides a real
  failure behind them, and skips every post-build check after it. Closes when a push to `main` passes CI, or
  when `ci.yml` drops the step with the reason written beside it.

- **(P3) [human] What does the icons plugin's `virtual:weasel-icons/all` promise?** (2026-12-02) Dev takes every table
  `reachableTables` finds (`packages/icons-plugin/src/tables.ts`), since pre-bundling skips the plugin; a build takes
  only those of the modules it transformed (`catalog.ts`, `settle`). So `/all`, or `/<namespace>` for a package the
  app does not import, holds more in dev than in the build, or fails only the build (scour icons-plugin D14). Either
  the build's `/all` and namespace variants read the reachable set too, or dev narrows to the app's dependencies.
  Closes when both hold the same tables for the same app, with a test.

---

## weaselchart

`apps/chart`, a Visio-style diagram editor with a pipeline mode, built on `@weasel-js/diagram`.

- **(P3) [human] How should a DOT node placed by `pos` stay centered there once its box grows to fit its label?**
  `positions` (`packages/diagram-formats/src/dot/positions.ts`) sets `at` to the `pos` center minus half the 54×36
  default, and `DataNode.width` is only a minimum, so a long label grows the box from that corner and the node ends up
  right of `pos`, where Graphviz centers it. The reader can't measure text; the fix is either measuring at read time
  or recording the center for the scene to honor. Scour defect diagram-formats D68. Closes on a ruling either way.

- **(P3) [maintainer] Check `@weasel-js/rig`'s and `@weasel-js/diagram-formats`' trusted-publisher
  registration.** Both are on the registry at 1.11.1 under `latest` and `pre` (`npm view`,
  2026-10-21); whether each is registered as a trusted publisher (`docs/releasing.md`, "Setting up a
  new package") can only be read on npmjs.com.
  Closes when the maintainer has read both packages' settings on npmjs.com and registered any that was
  missing.
- **(P3) [design] Shapes dragged together with a connector cannot drop into a container** (scour
  diagram.containers D9). `moveSources` keeps a selected connector among the drag's ids (it derives a path, not a
  pose), and `diagramCanDropInto` (`containers/canDropInto.ts`) refuses the whole selection when one id is attached;
  core's drop verdict is all-or-nothing, and loosening it alone would reparent the connector too. Needs a move that
  reparents only the ids a container accepts and leaves connectors in place. Closes when such a drag drops its shapes
  in and leaves its connectors where they were.
