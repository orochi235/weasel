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

- **(P3) [agent] Booleans and Outline Stroke count the marker heads of a stroke with no paint (scour editing.booleans
  D11).** A stroke with no line paint still draws heads that have a paint of their own (SVG draws markers under
  `stroke="none"`), but `inkOf` treats the stroke as absent, and `outlineStroke.ts` (path-tools) makes the same choice.
  Under `include`, and for unfilled operands under `unfilled`, take the heads' region: give `strokeToPath`/`strokeRegion`
  a heads-only outline (today they always add the ribbon), and rule the fill the result wears when heads differ in
  paint. Closes when both booleans and Outline Stroke take the heads' region of an unpainted stroke, each with a test.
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
  misses it is split, at a turning original anchor inside it or else in half, until it holds, so the
  result can hold more anchors than asked for (`packages/path-tools/src/resample/resample.ts`,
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

- **(P1) [maintainer] prefs: grouped scopes that inherit, as skulkr has them** (2026-12-24). Spec:
  `docs/superpowers/specs/2026-12-24-prefs-lineage-design.md`, approved. A scoped pref has one
  shared value and one per option, and nothing between: options can't be grouped, so a value can't be set for a group
  and followed by what is under it. skulkr has both halves by hand: its tiers resolve by the longest covering id prefix
  (`src/tiers.mjs`: a shorter prefix's rule is inherited, a member overrides it, and `cascade` clears the overrides
  below), and its Agents and Gates prefs tabs (`dashboard/src/audits/GatesTab.tsx`) switch the whole form between all
  repositories and one. Wanted in `prefs-schema` and `prefs`: a selector whose options have parents, read from the
  nearest ancestor that has a value; which ancestor a value came from; and clearing one option's value so it follows
  its parent again (`store.reset` takes only a path). Wanted in ui's `PrefsForm`: a scope switch over the whole form,
  inherited rows marked apart from overridden ones with what the parent says and a "follow again" button, and at a
  parent, which children differ. `SplitRow` and the `auto` rows' `inheritHint` are the pieces to build on. Closes when
  a pref resolves through at least three levels in the store, and a form with skulkr's Gates tab's behavior is built
  from `PrefsForm` with no inheritance code of its own.

- **(P1) [maintainer] prefs: one store over several sources, with locks** (2026-12-25). Spec, awaiting Mike's approval:
  `docs/superpowers/specs/2026-12-25-prefs-layers-design.md`. A store holds one set of records over the schema's defaults, so a
  deployer's defaults, a project's file, a launch flag, or a server's settings are layered by hand in skulkr, kouhai, and
  transom, and nothing can lock a setting. Built after the entry above, whose plan it extends. Closes when a test each
  reproduces skulkr's `repoStorage.ts`, `laneStorage.ts`, and gates, and kouhai's `syncLedgerPrefs`, with no layering code of
  its own, and a story edits two layers with a locked row.

- **(P1.5) [agent] ui's `Bar` lays its cells out misaligned, a vertical one worst** (2026-12-24). Mike: "go to
  weaselforge and look at any of the bar examples and they're just really badly misaligned". Seen in forge the same day:
  - `ui/Bar/BarField` Vertical: the bar is 40px wide, and every field starts at its left padding (7px) instead of
    centering, at widths from 20 to 40px. The number field ends 7px past the bar's right edge, the opacity slider 4px.
  - Inside the turned controls (`Untitled`, `Left`, `sans-serif`, `400 Regular`, the paint field's `Solid`), text,
    chevron, and icon sit off the control's center line, each by its own amount.
  - `ui/Bar` Groups, vertical: the framed `Save` is wider than the 40px bar and spills over both edges.

  The horizontal stories' cells measured centered on the line, so check those by eye. The layout is `Bar.module.css`
  and `BarField.tsx` (`packages/ui/src/components/Bar`); that BarField story puts its fields straight in a `.bar` with no
  cells, so part of it may be the story's. Closes when every `ui/Bar` story's items share one center line within 1px
  and stay inside the bar, both orientations, held by a browser test.

- **(P1.5) [agent] Hide a field's reset button once its value is back at its default** (2026-12-24). Mike saw it in
  forge's params for `Bar`, "all of which loaded blank": a prop with no default loads `undefined`, and switching it back
  leaves `''` or `false`, which `prefIsAtReset` (`packages/prefs/src/autoReset.ts`) compares to `undefined` with
  `deepEqual` and calls changed. Only a `clearable` number empties to `undefined` (`clearable`, `prefField.tsx`). So a
  text field emptied where nothing is the default should write nothing. A checkbox turned off is harder: `false` and
  unset differ for a prop the component defaults to true, so it has to draw the two apart or offer the way back.
  Other cases, by reading, not run: a leaf that starts auto and is pinned at its default counts as changed, and `CurveField` draws its Reset whenever
  it has `defaults`, and a `resettable` group's heading keeps its own, disabled. A pinned auto leaf still needs a way
  back to auto: its label's toggle, where it has one. Closes when editing any field back to its default, by hand or by
  undo, takes its reset away, in forge's params for `Bar`, `PrefsForm`, labkit's `ControlPanel`, `PropertyPanel` and `CurveField`, with focus
  landing on the field's control if the button held it, and a test for each.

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
  modes, which may be the look they want; undecided. Separately, the `.ckd-canvas` stage follows
  the mode (white in light, `#6a6a6a` in dark), and the scene labels drawn on it (`#a89878` in `AudioDemo`,
  `RigDemo` and `EasingsDemo`, `#1a130d` in `StrokeMarkersDemo`) keep one color in both. The code
  panel's header still darkens with `rgba(0, 0, 0, 0.18)`: it sits on a sunken panel, and the
  theme's step toward `fg` would lighten it in dark mode.
  Closes when the maintainer has ruled on the three dark scenes, and the stage's labels and the code
  panel's header read in both modes.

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
  slot (2026-11-30) on a curved `Along` row is unchecked.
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

- **(P3) [human] How should a clock learn that its mix changed?** (2026-12-02) `sameDeclaration`
  (`packages/labkit/src/clock/HeldClock.tsx`) and the trial clock's reopen key (`useTrialClockSetup.ts`) leave `mix`
  out because an inline factory is a new function each render, so a config that picks a different mix keeps playing
  the old one in the trial, `HeldClock` and `ClockFrames` (scour labkit.clock_1 D2). Either a declared key on the mix
  or a rule that `mix` is a stable reference; both change the public `ClockSpec`. Closes when a changed mix reopens
  every clock, with a test.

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

- **(P3) [maintainer] Give Draw's "Snap to grid" its own glyph.** "Snapping" (all snapping) and "Snap to grid" (the
  grid as a target) both draw `ui:snap` in `apps/draw/src/appCommands/actions.tsx`, so the two buttons look the same.
  Wants a sketch, or a go for a first draft (offered 2026-12-24). Closes when the two draw different glyphs.

- **(P3) [maintainer] draw's SVG Save drops the measurements.** A saved file keeps pages, title, groups,
  names and locks under the kit's `wzs:` namespace (`packages/svg/src/meta/sceneMeta.ts`), but no layer list and
  no layer id on a shape, which it reports where shapes are on more than one, and `exportDocumentSvg` (`packages/svg/src/export/documentSvg.ts`) leaves out everything on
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

- **(P3) [maintainer] Which modifier-click on a Tree twisty folds one branch at every level?** Proposed (2026-12-01, not
  confirmed): Option-click folds that branch at every level, as Finder, Xcode, and DevTools do. A Cmd/Ctrl- or
  Shift-click folds every branch in the tree. Hook points: `fold()`,
  `bindRowPointer` (`treeRowPointer.ts`), and `useTreeFold` (`treeUtils.ts`). Closes when the key is confirmed and
  it lands.

## forge

`@weasel-js/forge` is the component workshop built on labkit: each story renders
in the workshop page as a lab trial with controls. A story that sets `isolate`
renders in an iframe ("frame") instead; that path is frozen, kept for as long
as any story needs it, and `check:forge-isolate` holds the count. It is the
only story runner in the repo.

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
- **(P2) [agent] [scour] A Pixels capture of a story in the workshop document renders at the story host's width, so
  media queries, `vw`/`vh` and `innerWidth` answer the host box where the screen answers the workshop window.**
  (2026-12-22; scour area forge.vite.capture, D51.) `render` (`packages/forge/src/vite/capture/browser.ts`) sizes the
  page to the host box because the payload never carries the window's size. One change across forge.shell.loupe,
  forge.vite.capture and forge.frame: `capturePayload.ts` sends `viewport` (the `innerWidth`/`innerHeight` of
  `host.ownerDocument.defaultView`); `payload.ts` validates it and it joins the cache key; `browser.ts` sets the
  page's viewport from it while the shot stays the `[data-fg-capture]` element at `box`; `capture.css` and
  `CaptureView` are checked with a box larger than the viewport. An isolated story keeps its frame's own viewport
  (`capture.css` relies on `100vh` being the box there), and `captureBoxFits`' device-pixel limit is restated for a
  viewport and box that differ. Closes when a workshop story whose layout switches on a media query captures in the
  layout the screen shows, with a test on a box wider than the viewport.

---

- **(P3) [maintainer] Icons for the package pages.** Said to be specced (gray and blue React icons, an orange
  window, and three others), but no spec has been found in the repo or in either account's weasel transcripts.
  It lives in the "Packages page icons prototype" Remote Control session (said 2026-11-07).
  Closes when the icons are on the package pages.

## Demos & visual regression

- **(P2) [agent] [scour] `decodeSceneDocument` casts node data to the caller's `TData` unchecked, so a Stoat step's Open
  loads foreign nodes and `addedBoxesOf` / `listedOf` throw on `n.data.role`** (scour apps.guide-stoat.src.steps
  13-bindings D12, 12-gestures D13, 15-keys D8; engine fix approved by Mike 2026-12-20; three fix runs returned it as
  too big). Core: two overloads, node data `unknown` without a guard, and with `(data: unknown) => data is TData` the
  guard runs on every decoded node, absent data included, throwing `SnapshotShapeError` naming the first refused. Stoat:
  a guard per step's own `StoatData` union (it changes at steps 18 and 23 and later, and admits `undefined` from 23),
  passed at all 26 callers (25 `steps/*/file.ts`, `steps/51-viewer/document.ts`). Update the core and editor tests and
  docs that call the decoder; `major` changeset. Do it after the entry above, which leaves fewer copies of `file.ts`.
  Closes when every Stoat caller passes a guard, a refused Open leaves the scene and its history unchanged, and a file
  saved by each step still opens there with its history restored.

- **(P3) [maintainer] Eleven published packages have no badge on the site's Releases chips:** `export`, `lottie`,
  `paint-kinds`, `prefs-editor`, `prefs-kernel`, `prefs-schema`, `replay`, `scale`, `text-tools`,
  `tiles`, and `ui-canvas`. `PACKAGE_ICONS` (`apps/site/releaseIcons.ts`) has no entry for them, so their chips draw no glyph; the badges are drawn in
  `apps/site/icons/packages.mjs` and need the maintainer's sketch first. `releaseIcons.test.ts` holds the list
  and fails on a new package without one. Closes when every one has one.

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

## Scale

Arcs toward scenes far larger than a screen (2026-11-19, from comparing pezlie's wall, which pans a
1.1M-cell corpus at 60 fps). Render-time visibility landed on 2026-11-19, and level of detail, tile
pyramids and streaming on 2026-11-21 (`docs/concepts.md`, "Visibility index" and the sections after it);
these entries are what is left of them.

- **(P3) [human] Does a repeat null from a pyramid's `bake` do work?** `TilePyramid.run` counts every null
  answer against `budget.tiles` (`packages/tiles/src/pyramid.ts`, `run`), so an async baker that answers null
  until its worker finishes bakes only `tiles` keys at a time (scour tiles D7). Core's `tileSplit` baker does
  part of a tile on each repeat call, so its nulls are work. Decide the contract: whether a repeat null
  counts against the cap. Closes when `TileBudget` and `bake`'s doc say which and both follow it.

## Backends (WebGL future)

- **(P3) [waiting] Gradient ramp resolution at print scale** — 1×256 LINEAR ramps verified adequate for 8-bit
  output (interpolation error < 1/255 per channel); revisit only if >8-bit output lands.
  Closes when output deeper than 8 bits lands and the ramp's error is measured under one step of it, or
  on 2027-01-01 with none, delete it.

- **(P2) [agent] [scour] Read a WGSL module's declarations with one parser instead of regexes** (2026-12-20). Scour
  renderer.gpu.webgpu.wgsl D6 D7 D8 D9 D10 D12 D13 D14 D15 D16 and renderer.gpu.webgpu.device D11, ruled filed: eleven
  defects, each another valid spelling `wgslReflect.ts`, `wgslEntries.ts`, and `wgslLexical.ts` miss (a type alias, a
  constant expression, `var <uniform>`, a Unicode name, a CR line ending, a comment holding a semicolon, one name in two
  scopes). Tokenize the source once, parse its module-scope declarations and entry signatures into a small tree that
  resolves aliases and evaluates integer constant expressions, and have directives, bindings, uniform layouts, and
  entry inputs and outputs all read that. Closes when each of the eleven scenarios passes as a test and no regex
  reads WGSL declarations in those three files; then re-read the defect count once both areas have been delved again.
- **(P3) [agent] [scour] WebGPU charges every binding to both shader stages (renderer.gpu.webgpu.device D26).**
  `layoutEntry` (wgpuProgram.ts) makes every binding visible to vertex and fragment, so a valid module with 10
  vertex-only and 10 fragment-only textures is refused at the default 16 per stage; `layout: 'auto'` is out because the
  uniform ring needs dynamic offsets. Once the WGSL parser above lands, have it also report which module variables each
  entry point reaches through its calls, and set each layout entry's visibility from that. Closes when that module draws
  on a device with the default limits and the kit programs' parity tests still pass.

(WebGL1 fallback explicitly rejected — WebGL2 only.)

---

## Release-gate & build hygiene

- **(P2) [agent] A browser test that sets the viewport and then opens a menu races the `resize` event** (2026-12-25).
  Guide step 28's first test failed on it, every time when run alone, and waits for the event now
  (`docs/traps/testing.md`). Other files set the viewport in a `beforeAll` or `beforeEach` and open menus without
  waiting, among them guide steps 30, 31, 32, 36, 46, and 47 and draw's `menus.browser.test.tsx`. Have the browser
  project's setup file make `page.viewport` resolve after the resize, which selects the whole suite. Closes when it
  does, a test of it passes, and step 28's own wait is gone.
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

- **(P3) forge's axe sweep skips `ClockFrames.stories.tsx`, and knows `Field`'s unnamed slider thumbs** (2026-11-20,
  `apps/forge/a11y.known.ts`). Both failed every full run from 2026-11-19 on. ClockFrames throws "usePlayhead: this
  story declares no timeline" in the browser sweep though it declares one, and renders under `runStory` in jsdom, so
  the cause is in the browser runner's setup. Closes when the sweep renders ClockFrames and its `UNSWEPT` entry goes,
  and when `Slider` names its thumbs so Field's `aria-input-field-name` entry goes.

- **(P3) forge's focus-ring sweep (`npm run test:a11y`) reports portal stops with no ring** (2026-12-09, guided fix
  590, apps.forge D10 at bcc390c01c). With that fix the on-demand sweep reaches stops it skipped: labkit `LensOverlay`'s
  "Lenses" `role="application"` div (`tabIndex` 0, `outline: none`) in several stories, and the "resize trial 1/2"
  separators. Since 2026-12-24 it also reports stops it could not compare focused and not, and has not been rerun since.
  The sweep already failed on axe rules before (e.g. `dlitem` in Counts). Closes when `npm run test:a11y`
  passes, or lists each remaining stop in `apps/forge/a11y.known.ts` with a reason.

- **(P3) [waiting] The gate's `npm run lint` step failed in 93 ms with no output** in the full run of
  `0852e33894` (2026-11-18), while `npm run lint` alone on the same commit on the fleet linted the repo and exited
  0. 93 ms is too short for eslint to have linted anything, so it died starting up, printing nothing. The gate
  now reports a failed step's exit code and signal. Closes when it fails that way again and those say why, or
  after five more full runs without it.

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

- **(P2) [waiting] GitHub CI's `test:browser` step and its Visual Regression run are red on every push to `main`**
  (since 2026-11-29). At `19363feaca` (2026-12-18) Visual Regression passed and CI failed 1 browser test of 3,641:
  Stoat's step 15 polled a canvas's pixels for the default second on a loaded runner, and now waits longer. No push has
  run that yet. Not gating, but a red CI hides a real failure and skips every post-build check after it. Closes when a
  push to `main` passes both.

- **(P3) [human] What does the icons plugin's `virtual:weasel-icons/all` promise?** (2026-12-02) Dev takes every table
  `reachableTables` finds (`packages/icons-plugin/src/tables.ts`), since pre-bundling skips the plugin; a build takes
  only those of the modules it transformed (`catalog.ts`, `settle`). So `/all`, or `/<namespace>` for a package the
  app does not import, holds more in dev than in the build, or fails only the build (scour icons-plugin D14). Either
  the build's `/all` and namespace variants read the reachable set too, or dev narrows to the app's dependencies.
  Closes when both hold the same tables for the same app, with a test.

---

## weaselchart

`apps/chart`, a Visio-style diagram editor with a pipeline mode, built on `@weasel-js/diagram`.

- **(P3) [agent] weaselchart imports a DOT node placed by `pos` off center once its box grows to fit its label.**
  `readDocument` centers the grown box when given `{ measure }`, but `importChart` (`apps/chart/src/importExport.tsx`)
  reads without one, so a long label grows the box from its least size's corner and the node ends up right of `pos`,
  where Graphviz centers it. Scour defect diagram-formats D68. Closes when `importChart` reads with the measure it
  draws with.

## Scour filings (2026-12-20)

Defects a triage pass found too big for one fix run, each with the scour defects it answers for.

- **(P3) [agent] The route grammar has no form for a physical key (scour routing.tools.reflection D61).**
  `routesForSpec` prints `{ key: 'x', code: 'BracketRight' }` as `keyDown(x)`, so the inspector hides that the binding
  also fires on BracketRight, and copying the route into an override loses it. Add a `code` arg (for example
  `keyDown(code:BracketRight)`) to `parseRoute`, `formatRoute`, `routeToSpec`, `keyRouteGrammar.ts`, and `keySpecRoute`
  in gestures, and emit it as one more alternative route in reflection. Closes when a key spec with a `code` round-trips
  through routes without losing it.

- **(P3) [agent] A turned group under a non-uniformly scaled container loses the shear (scour kernel3d_2 D16).**
  `composePose3` multiplies scales axis by axis and keeps the child's own axes, so under a container flattened on y, a
  group turned 90° about z carries the zero on its own y, and its children's local x offsets still move them along world
  y, out of the flat plane. Give `Pose3` an optional linear part, as a 2D pose carries `transform`, so composition is
  exact; it reaches `poseMatrix`, bounds, picking, decompose, interpolation, and serialization, and the composePose3
  comment and 3D reference that say children "compose flat along that axis" get corrected with it. Closes when a
  property test finds `worldPoseOf`'s matrix equal to the product of the chain's matrices under arbitrary non-uniform
  scales and turns.

- **(P3) [agent] A pin warp's smooth map never folds a squeezed strip (scour geom.warp D19).** `vertexDerivatives`
  (geom `warp/cloughTocher.ts`) gives each vertex the area-weighted mean of its triangles' derivatives, which overshoots a
  strongly squeezed strip's own slope: an edge with chord slope 0.01 and end derivatives 0.5 has a negative cubic
  derivative at its middle, so the outline runs backwards though every mesh triangle keeps its winding. The guarantee is
  never to fold (correctness first): limit the derivatives, or refine the squeezed triangles, until every Clough-Tocher
  piece's Jacobian is positive, giving up smoothness locally where no smooth interpolant of those triangles is found.
  Closes when a strip squeezed to a hundredth between unsqueezed neighbors has a positive Jacobian at every sample and
  no backward stretch of outline, with `pinWarpSmooth.test.ts` still passing.

- **(P2) [agent] A Pixels capture carries a null state and a state entry holding undefined as the screen has them (scour
  forge.shell.loupe.lenses D16, D20).** `null` doubles as "not initialized", so `CaptureView` runs `initialState` over a
  story that set its state to null (D20), and `withoutUndefined` strips an entry holding undefined, so a story testing
  `Object.hasOwn` renders another branch (D16). One change across forge.shell.loupe, forge.vite.capture and forge.frame:
  `capturePayload.ts` encodes state so undefined entries survive JSON, with `payload.ts` owning the encoding and its
  decoding; the endpoint cache key is taken from the encoded form; the payload or the published `TrialInputs` says
  whether the trial has initialized its state, so `CaptureView` never infers it from null; a trial whose `initialState`
  is pending or threw is reported as not capturable. `StoryTrial` and `storySession` read null as uninitialized on a
  remount too, and change with it. Refusing undefined entries instead would undo 7d3a1d67e3 (2026-11-22), which made
  those stories capturable on purpose. Closes when a story that sets its state to null, and one whose state is
  `{ hovered: undefined }` and tests `Object.hasOwn`, each capture as the screen shows them.
  The encoding also keeps references shared within state and within config, and `CaptureView` decodes them (scour
  forge.shell.loupe.lenses D23), so it closes only when a story whose state is `{ items, selected: items[1] }`,
  highlighting by identity, captures as the screen shows it too.

- **(P2) [agent] Pick inside nested isolated groups by the chain of composites they land through (scour
  renderer.draw.effects D23, D27).** `composeMapping` collapses enclosing isolated groups into one matrix and one alpha,
  but what is drawn is a chain (per level: 0 stays 0, matrix, clamp, opacity), so intermediate clamps are lost (D23) and
  `outer.alpha * inner.alpha` moves the inner opacity past the outer matrix's alpha row and bias (D27). Make
  `IdFrame.owed` an ordered list of levels, and have one evaluator per language, shared by the id output
  (shaders/idOutput.ts, `weasel_out`) and both id composites, apply each level in turn. Fold two levels on the CPU only
  where exact (identity inner matrix folds into the outer matrix's alpha column scaled by the inner opacity; identity
  outer matrix multiplies its opacity onto the inner), and decide what happens past the levels a uniform array holds.
  Replace the idFrame.test.ts case that pins the collapsed form. Adds uniforms and fragment work to every id-writing
  program, so it ships with before/after numbers for ordinary and id frames. Closes when a property test over random
  nests of isolated groups with alpha matrices, biases, and opacities claims an id exactly where the drawn alpha reaches
  minAlpha, on both backends.
  Each level also carries its operator's source factor (scour renderer.draw.effects D28): where that reads the
  destination's alpha, the parent's color is copied before the children draw and every id-writing program samples it, so
  a child claims by the alpha it lands at. The property test then also draws random operators and custom blend factors
  over partly transparent parents, with overlapping children of different ids.

- **(P2) [agent] Scope a paint kind's shader programs to its registration (scour renderer.paints D34, D35).** Program
  ids are one global table, so a kind and the override covering it cannot each keep their own source for an id. Reachable
  today: kind k declares `p:A`, an override declares `p:B`, the app calls `registerProgram('p', B)`, and disposing the
  override pops the kind stack before `holdPrograms` throws, leaving k live with the wrong shader. Resolve `bind`'s
  program name in the kind's own `programs` first, then the global registry. This drops the documented
  `ExtensionConflictError` for kind programs (`PaintDrawKind.programs` in paintKindTypes.ts) and changes what
  `getProgramSource(id)` returns for a kind's program; touches paintKinds.ts, draw/paintBind.ts,
  shaders/CustomPrograms.ts, and program warm-up, with a changeset saying it is breaking. Closes when an override,
  another kind, and `registerProgram` can each hold the same id with different source, and disposing any of them leaves
  the others drawing their own.

- **(P2) [agent] A group drawn through a buffer (isolated, or with effects) applies a color matrix's alpha bias only
  where the buffer's alpha is above 0, so a transparent image texel the same matrix reveals on a plain group stays hidden
  (scour renderer.effects D15).** The 2026-12-06 ruling (rulings form q22, option a) says an isolated group tints exactly
  where it would without `isolate`, and the 2026-12-22 meshPaint D33 ruling says a transparent texel inside a paint's
  area is still mapped, but a buffer that records only color cannot tell a transparent texel from empty space. Give group
  buffers true coverage: every built-in fill, image, glyph, and mesh program writes coverage to a second attachment on
  both backends, the composite (`effectPrelude.ts`, `gpu/webgpu/wgsl/composite.ts`) and the id composites read it, and
  the effect contract says what coverage is after a pass (a blur or dilate spreads it; a third-party effect that says
  nothing keeps its input's). Spans renderer.shaders, renderer.gpu, renderer.draw, and renderer.effects and adds a
  texture per group buffer, so it is an arc with before/after numbers. Closes when an alpha-biased matrix on an image
  with transparent texels draws the same with and without `isolate`, and with an effect, on both backends.

- **(P2) [agent] Gradient ramps point-sample their stops at 256 fixed texels, so a band narrower than a texel is lost
  at every zoom and every hard stop smears across one texel (about 4px on a 1,000px gradient) (scour renderer.cache
  D22).** Have the shader find the stop interval and blend within it, from the offsets and colors of the `ColorRamp`'s
  stops stored in the atlas row, keeping baked texels only where a non-sRGB `interpolate` (with its `hue`) or a stop's
  `ease` needs them; a hard stop beside an eased one still has to stay hard. This changes the atlas row format, the GLSL
  and WGSL gradient programs, both batch programs, gradient-filled text, and the `ramp` `PaintBindContext` gives
  registered paint kinds, so it is an arc of its own with before/after benchmarks (CLAUDE.md, architectural changes).
  Averaging texels or widening the ramp are not the fix. Closes when a 0.499–0.501 red band on a 1,000px rect draws as a
  red band about two pixels wide on both backends, for linear, radial, and conic gradients.

- **(P2) [agent] `History` has no batch, so labkit's `trialHistoryOf` runs a config write ungrouped: a
  `useTrialConfigChange` handler's edit lands as a second undo entry beside the setting, and a slider drag can leave
  several (scour labkit.trial.history D33; `sceneTrialHistory` groups through `scene.batch`).** Add
  `History.batch(label, write, { coalesceKey? })`: every `apply`, `applyOps` and `recordEntry` on that history inside
  `write` lands in one entry, folded into the top one under the same key while its run is open. Say what a throw inside
  `write`, a nested batch, undo or redo inside one, and an open journal each do, and fold entries whose forward and base
  halves differ (`record` in packages/history/src/recording.ts does not today). Then `trialHistoryOf` implements
  `batch` with it and trialConfigChange.ts gets its one-step wording back for those histories. Closes when a test sees a
  setting plus a handler edit undo together and a slider drag stay one step.

- **(P3) [agent] PropertyField's `format` changes only what the slider readout shows, while text typed into the readout
  is read as the raw value, so a `format` that derives another value shows one number and takes another (found beside
  scour apps.theme-editor.src.layers D8, whose hue gap stopped using `format`).** Give the readout a matching `parse`, or
  a `Display` kind that both formats and parses, and parse typed text through it. Closes when a test typing into a
  field whose `format` scales its value writes the unscaled value.

- **(P3) [agent] No test covers a `WeaselRenderer` constructor that throws after `openWebGPU` returns releasing its
  canvas (found beside scour fix 775).** Closes when a test that makes the constructor throw can open the same canvas
  again.
- **(P3) [agent] A hot-replaced shader shows on WebGPU only at the next frame the host happens to draw: nothing asks
  for a redraw (found beside scour fix 775).** Have registering with `replace: true` request a frame. Closes when a
  test sees an idle renderer draw after a replacement.

- **(P3) [agent] A spring interrupting another spring carries the row move's whole velocity (carried.ts
  `velocityFor`), including the part a hold keeps from showing: the same fault scour animator.engine.offsets D44 fixed
  for the switch to coast, on the interrupt path.** Read it through `SpringVoices.velocityShowing` as the coast switch
  now does. Closes when a test interrupting a held row move's spring starts the new one from the shown velocity.
- **(P3) [agent] A compositor-run target tween or spring whose setter rounds its destination ends its run at the
  requested value, then commits the rounded one, so the last frame jumps (found beside scour animator.engine.offsets
  D46, which fixed the start).** End the compositor run at the value the setter stored. Closes when a test with a
  rounding setter sees no jump between the run's last frame and the commit.

- **(P3) [agent] Steering or stopping one of two animations on a rotation still jumps, as does steering or stopping one
  under a hold of partial weight.** Measured 2026-12-26 with springs to X 90° and Y 90°: canceling, retargeting, or
  coasting the first turns what shows by 1.13 rad on the next frame, and under a hold at weight 0.5 a lone spring
  jumps 0.18 rad canceled and 0.37 rad retargeted. An offset leaving from outside another's has to be turned into the
  frame inside it, which needs the codec to answer what the voices cued after it show; and a partial hold's fold does
  not carry a move through as it does on a plain axis, so what is left over needs a place to go. Closes when the
  property in `offsetRotations.test.ts` passes with a second animation running and with hold weights between 0 and 1.
- **(P3) [agent] A target tween's preflight path (offsetTween.ts startOffsetTween, `early`) is built from the
  predicted standing value, but after the interrupt the path is rebuilt from the committed value a normalizing setter
  rounded, so a path that throws only at the rounded start still stops the animation it was replacing (scour
  animator.engine.offsets D39, recurring D13).** Use the preflight path once built, carrying the standing-to-committed
  difference in the offset, or otherwise make the start never throw after the interrupt. Closes when the
  rounding-setter scenario from interpolatorThrow.test.ts leaves the previous tween running in a test.
- **(P3) [agent] Stoat's box label is a child mark with its own fixed 120x80 pose, so resizing a box (kit resize from
  chapter 15, Box-tool boxes in 16, presets in 17 and on) leaves the text centered in the old rectangle.** Make the
  label follow its box, either a label that paints in its parent's bounds or a resize behavior that carries a filling
  child, in every step from 15 on. Closes when resizing a box in each of those steps recenters its label. Also filed
  from apps.guide-stoat.src.steps.16-tools D8; apps.guide-stoat.src.steps.17-presets D10.
- **(P3) [agent] A Badge outline still crosses itself under extreme effect mixes.** After guided fix 1665, 8 of 450 random
  base, effect, bloat, and phase mixes still self-cross: bloat −5 with bites on a 24 px tall powerline or polygon, and
  radius-6 bites on a 40 px ribbon. A many-sided polygon "circle" with bites deeper than about 70% of its radius also
  saws across its vertices, since its normals are flat per edge. Fixing them means merging corner loops across
  neighboring corners (`Badge/cornerLoops.ts`), more than that batch held. Closes when a property test over random
  mixes finds no self-crossing outline.

- **(P3) [agent] ui-lab's badge sliders use static ranges while Badge geometry clamps params against each other
  (puzzle tab size against adjacent sockets, quatrefoil valley against spike and lobe radii, hexagon truncation, house
  peak, perforation pitch, puffs width, bites/scallops/perforations spacing floors), so the panel shows and exports
  values the drawing ignores and the octants sweeps change the valley unannounced.** Have Badge geometry export each
  param's effective bounds given the others, let labkit number fields take bounds that depend on other values, and
  derive the lab's ranges and sweeps from them. Closes when no badge slider in ui-lab offers a value its renderer
  clamps. Also filed from apps.ui-lab.src.badge_2 D12, D14, D15, D16.
- **(P3) [agent] Lanes contracts a cluster into one block of whole columns before placing, so a cluster whose members
  the flow separates (Source -> Blur -> Out with Source and Out clustered) creates a false cycle and draws a wire
  backward.** Lay a cluster's inner columns out with the path lengths through outsiders, and let a block claim only
  its members' lanes in its columns so an outsider can sit there on another lane. Closes when that pipeline lays out
  with every wire running forward.
- **(P3) [agent] An xychart's row count is not stored: xyRows derives it from series lengths and band labels, so a
  chart with no series cannot hold a row (Add row does nothing) and switching labeled categories to a range drops
  trailing rows no series reaches.** Store the row count in XyChartData, or keep the band labels as the row record
  across a kind switch, and read it in xyRows and the structure edits. Closes when Add row works on a chart with no
  series and a band to range to band switch keeps every row.
- **(P3) [agent] Sankey draws a link that closes a cycle as an ordinary ribbon from the source's right edge to the
  target's left edge, so a self-link vanishes under its own node and a back link runs backward through the columns.**
  Route cycle-closing links as loops around the nodes (out the right, over or under, in the left). Closes when a
  self-link and a back link each draw a visible loop ribbon.
- **(P3) [agent] A framed component index shows a different library badge and no Dependencies or History from the same
  index in the workshop: `mountFrame`/`startIndex` build its `IndexEnv` with `graph: null` and the title-derived
  library, because the shell config's library table and the component graph never cross the frame protocol.** Send the
  index's workshop-side context (its graph entry, library label and tint) in the index frame's `init` and again when
  the graph arrives, and have `indexEnvOf` and `LibraryBadge` read it there. Closes when an index opened in a frame
  and in the workshop renders the same library badge, Dependencies and History.
- **(P3) [agent] An annotated capture of a WebGL canvas made without `preserveDrawingBuffer` exports blank:
  `keepCanvas` (`packages/forge/src/shell/captureLive.ts`) reads `toDataURL` after the buffer was composited and
  cleared.** Give capture a redraw hook a story's canvas can register (keyed by the canvas element, called
  synchronously right before `toDataURL`), and have `@weasel-js/loupe`'s `CanvasSource` redraw path register it.
  Closes when exporting an annotated capture of `LensOverlay.stories.tsx`'s on-demand WebGL story shows its drawn
  frame.
- **(P2) [agent] The loupe's Token chain (`packages/forge/src/shell/loupe/tokenChain.ts`) reimplements the cascade and
  gets it wrong wherever it leaves a rule out: it links both tokens of `var(--a, var(--b))`, ends on `inherit`,
  credits an inactive `@container` rule and a layered rule over an unlayered one, and its cache key misses
  `:hover`-style state.** Rebuild it so each step is checked against computed values: a custom property's winning
  declaration is one whose substituted value matches `getComputedStyle(el).getPropertyValue(name)` (ranking only
  breaks ties, layers and container conditions included), a `var()` follows only the branch that supplies the value,
  CSS-wide keywords follow to the parent, and the cache key includes which of the dynamic pseudo-classes match along
  the element's ancestry. Closes when the token-chain tests cover fallback branches, `inherit`, `@container`, `@layer`
  and a hover state, all passing.
- **(P3) [agent] prefs `afterTaken` (`packages/prefs/src/edit/sent.ts`) maps a submitted code origin to the first
  source slot it finds, so when a copy and its original share one origin at submission and the host gives them
  separate slots, reopening the moved original restores the copy's callback.** Give each submitted node its own
  identity in the packed draft, beside the origin it points into, and pair `originsTaken` per node rather than per
  origin text. Closes when a test of the copy-before-original submission restores each node's own callback.
- **(P3) [agent] A custom pref kind never reaches a bar menu: `resolveSchemaMenu` draws an app-defined leaf through
  `MenuSources.customRows`, but `BarMenu` takes no `customRows` and `LeafRenderer` has no menu form, so the kind
  bench's Menu card, and any `as: 'menu'` group holding a custom kind, leaves it out.** Give a leaf renderer an
  optional menu-rows form, have `BarMenu` and PrefsBar's menu cells pass the renderer map's through as `customRows`,
  and pass `renderers` in KindEditor's Menu surface. Closes when the bench's Menu card shows rows for a custom kind
  whose renderer declares them.
- **(P2) [agent] hud loupe: an interactive pixel-mode loupe routes presses through the vector lens view
  (createVectorLens, vectorLens.ts) while it shows a framebuffer crop, so a press can select an object the picture
  does not show.** Route pixel-mode input by mapping the lens point back through the displayed crop's placement to the
  canvas point it shows, and dispatch there to the view under it. Closes when a test aims an interactive pixel loupe
  over a CanvasView panel next to another view and a press selects exactly the object drawn under it in the lens.
- **(P3) [agent] kernel3d lines: a segment that projects to zero length (both ends on one camera ray) breaks the join
  between the segments either side of it, since `shaftVertex` and `joinVertex` read only the immediate packed neighbor
  (`a_adj`).** Have the per-frame screen pass (`lines/screen.ts`) hand each segment end the direction of its nearest
  neighbor with nonzero screen length, and miter or bevel against that. Closes when a headless line through a
  depth-only segment draws the same right-angle join as one without it, in a browser test.
- **(P3) [agent] WebGPU: a custom WGSL `@vertex` stage draws a tile that lies partly off its target at the wrong
  scale, because `Frame.applyViewport` clamps the viewport and only the kit's own vertex stage reads the group-2 fold
  that makes up for it.** Set the viewport unclamped where the browser's WebGPU accepts out-of-bounds viewports and
  drop the fold, or apply the fold for programs that do not bind it. Closes when a custom vertex stage drawing a tile
  20 px off the canvas's left edge matches the WebGL output in a parity case.
- **(P2) [agent] Point picking models a stroke as a uniform distance envelope around its outline (inkReach/inkCovers
  in core's nodeShapes), so it disagrees with what the renderer paints: a pose that stretches a node stretches its
  drawn stroke but not the pick reach (path and derived painters), a miter tip past the round envelope is unpickable,
  and a large arrowhead's reach is applied along the whole line.** Pick a stroked outline against the ribbon
  strokeToPath builds in the renderer's stroke spaces, cached per framed path as derivedPainter's FRAMED is, with
  heads at their placements, keeping the envelope only as a broad phase. Leave the dash out of that ribbon: a dash
  gap stays grabbable as part of the line (ruled on scour core.canvas.nodeShapes.outlines D12). Closes when each of these picks exactly as
  painted: a stretched stroke, a miter tip, the side of a thin line far from its arrowhead, a head on the inward side of
  a painted stroke, an absolute-length trim under a stretching pose, a square cap's corner, a narrow stretch of a
  vertexWidths stroke, and a point beside a bar marker (scour core.canvas.nodeShapes.outlines D16, D18-D21).
- **(P3) [agent] Path snap targets on a parallax layer other than the gesture's are compared in the wrong plane:
  sceneSnapIndex indexes each node in its own layer's coordinates and pathSnapSource queries it with probes in the
  gesture's plane (SnapCollect.plane covers only the probes).** Give the snap query a per-layer plane reader, query
  each layer's paths with the probe carried into that layer's plane, and map hits back. Closes when a base-layer
  corner snaps at its drawn location while drawing on an offset parallax layer.
- **(P2) [agent] The hotkey stack records which entries are held but not which key engaged each, so scopeBindings
  (routing contributions/assemble.ts) infers the held modifier from the entry's current trigger or override
  (heldModifierFor) and treats the hotkey tier as proof of a physical hold: a multi-key override, a programmatic
  engageHotkey, an open keymap sharing the entry's id, two simultaneous modifier holds, and two callers holding one
  tool on different keys each relax the wrong modifier or none.** Record the engaging key on each hold (none for
  engageHotkey and keymaps) and relax a held entry's bindings by the modifiers of the holds currently down, the newest
  hold winning a tie. Closes when each of those five cases matches the held tool's plain drag exactly when its
  engaging modifier is down.
- **(P3) [agent] catchGliding (editing move/layout/glide.ts) records only the x/y offset of a mark caught mid-glide,
  so a mark whose size or rotation was changing commits at its target size on a free translate.** Record the caught
  shown pose and make translateOps start from it rather than from the authored pose plus an offset. Closes when a mark
  caught mid-resize and dragged commits at the size it was held at.
- **(P3) [agent] A length table numbers a closed run's closing edge end as last + 1 (anchorBreakpoints in geom
  along/lengthTable.ts), the id the next subpath's first authored anchor takes when a drawing command follows Z, so
  for M0 0 L10 0 Z L20 0 that run contributes no segments and lengthAtSegmentFraction jumps over its drawn length.**
  Decide how anchor positions address a closing edge apart from the following subpath (for example, segment fractions
  counted on segment indices rather than anchor ids). Closes when lengthAtSegmentFraction over that path is continuous
  and reaches the final segment.
- **(P3) [agent] pinWarpMesh's ringsOf (geom warp) passes a self-crossing contour straight to nesting once it exceeds
  the crossing resolver's work cap, so a large even-odd bow tie's lobes cancel and the pin warp degenerates to a
  translation.** Resolve crossings with a resolver whose cost scales (sweep based) instead of falling back to
  unresolved contours. Closes when a bow tie with each side split into 300 segments meshes both lobes.
- **(P3) [agent] Off the mesh, meshLocator (geom warp/meshMap.ts) extends whichever triangle is nearest, so between
  disjoint pieces that move apart the pin map jumps at the equidistant line and a stroke crossing the gap gets a
  step.** Blend the pieces' extrapolants continuously outside the fill, for example by inverse distance to each piece.
  Closes when the map across the gap between two independently moved squares is continuous.
- **(P3) [agent] @weasel-js/geom/warp statically imports earcut through pinWarpMesh, so a consumer without the
  optional earcut peer cannot import even bilinearQuad under native ESM.** Put pin warps (pinWarpMesh, pinWarpSolve
  and pinWarpMap, and applyPathWarp's pin branch) behind their own subpath or a registered triangulator so the entry
  loads without earcut. Closes when importing bilinearQuad from the warp entry with earcut absent succeeds in a test
  that resolves modules natively.
- **(P2) [agent] A path effect's foundHidden records which sources were hidden before the effect by dependency index,
  so every dependsOn change must remap it: Set Path leaves the replaced path's entry when it hides a visible
  replacement, and undoing Set Path or Set Spine restores the positional marker before the inverse dependency remap
  drops it.** Key foundHidden by source node id (reading the old index form on load) and drop the positional
  remapping. Closes when retargeting onto a visible path then releasing shows it, and undoing a retarget between two
  already-hidden guides leaves the original guide hidden on release.
- **(P2) [agent] `cssFontFamily` and `cssFontFamilyLoading` (`packages/font/src/domFace.ts`) install private outline
  faces only in the script's own `document.fonts`, so a text-dom overlay mounted in a same-origin iframe draws
  `registerFontOutlines` runs in the fallback face, with wrapping and caret geometry that differ from the canvas.**
  Key the face cache by FontFaceSet and take the target document (`cssFontFamily(family, weight, style, doc)`), with
  text-dom passing the container's ownerDocument from `writeFace`, `applyOverlayStyle` and `holdForFaces`. Closes when
  a browser test beside `ownDocument.test.ts` shows an iframe overlay drawing a registered outline face.
- **(P3) [agent] Shifted-punctuation shortcuts match a US layout only: text-dom's `toggleForKey`
  (`packages/text-dom/src/styleShortcuts.ts`) maps `+`/`_` back through a fixed US table, so on French AZERTY
  Ctrl+Shift on the `-` key reports `6` and subscript never fires, against the documented matching on the unshifted
  character.** Give `@weasel-js/gestures` a layout reader (`navigator.keyboard.getLayoutMap()`, cached, refreshed on
  `layoutchange`, the US table as fallback) that `matchKeyEvent` uses to read a key's unshifted character by its
  `code`, and drop text-dom's UNSHIFT table. Closes when a test with an AZERTY layout map matches Ctrl+Shift+Digit6 to
  subscript.
- **(P3) [agent] The mesh swatch from `paintPreviewCss` (`meshPreview` in `packages/paint/src/paintPreview.ts`, shown
  by `MeshEditor`'s `previewOf`) fades each of its five layers by the paint's opacity, so they stack past it, and
  blends in sRGB whatever `interpolate` says.** Interpolate its gradients in the paint's space (`in oklab` / `in
  oklch`), and draw the layers at full alpha with the opacity applied once to the composite, which means the preview
  returns the opacity apart from the background (or a mask) instead of one background string. Closes when a 50% solid
  mesh's swatch reads 50% alpha at its center in a browser test, and switching `MeshEditor`'s blend space changes the
  swatch.
- **(P3) [agent] Every component that lays itself along a curved `Along` (`PageTabs`, `TabList`, `RadioGroup`, `Jog`,
  `SwatchGrid`, `SwatchStrip`, `Bar`, the segmented row) returns a different element tree for a curved shape than for
  a line, so an enclosing run switching between them remounts the items and drops keyboard focus out of the
  component.** Keep one tree across the switch (the curved wrapper present in both, inert for a line), or restore
  focus to the same item after the swap, shared by all of them. Closes when a test switches each one's run between
  line and arc with an item focused and focus stays on that item.
- **(P2) [agent] [scour] A d3 `join()` inside a `scene.batch` that throws cancels a pending exit for good: the batch
  rolls back, but the exited node is never removed.** (2026-12-22; scour area d3, D26.) `Scene` offers no commit or
  revert hook: `batch` reports a throw only to its caller, and an edit pass added mid-batch does not hear that batch,
  so `join` can neither wait for the commit nor restore the exit on a rollback. Let code inside a `scene.batch`
  register work to run when the outermost batch commits and work to run when it is reverted; d3's `join` then cancels
  pending exits on commit only. Closes when a join inside a batch that throws leaves the exit running and still
  removing its node, with a core test of both hooks under nesting.
- **(P2) [agent] [scour] A composite animation (`stagger`, `loop`) passes its pause and rate down through the child's
  own `pause`/`resume`/`setTimeScale`, so whichever wrote last wins: a child scaled 2 under a composite at 0.5 runs at
  0.5, and the composite's resume resumes a child its caller had paused.** (2026-12-22; scour area animator.rig, D9.)
  An animation holds one `paused` and one `timeScale` (`packages/animator/src/engine/context.ts`). Give each entry an
  inherited pause and rate beside its own, combined (multiplied, as the global scale already is) where the rate is
  read (`rateOf` in `engine/schedule.ts`, the frame's scale in `engine/frame.ts`) and passed on through `onRate` so
  nested composites and handed-off runs follow it; stagger and loop set only the inherited part. `timeScale()` and
  `isPaused()` keep reporting the animation's own values, as documented. Build the composition in blits first if it
  lacks it (animator runs on blits). Closes when an item or pass scaled 2 under a composite at 0.5 runs at 1, stays
  paused through the composite's resume if its caller paused it, and both hold for a nested composite.
- **(P2) [agent] [scour] `foldPlotText` and `foldSequenceText` decide that the text editor wrote an entry by comparing
  text with a fresh compile, so whenever the two differ for another reason (another measure, a stale mark, a write
  refused on a locked node) they undo someone else's edit.** (2026-12-22; scour area plot.editing, D25; D1, D6 and D24
  were earlier cases.) Only the editor knows whether it wrote. Give text-tools' `useSceneTextEdit` `onEnd` a second
  argument saying whether this edit wrote to the scene (`packages/text-tools/src/editor/useSceneTextEdit.ts`);
  `foldPlotText` (`packages/plot/src/editing/textEdit.ts`) and `foldSequenceText`
  (`packages/diagram/src/sequence/commit.ts`) take that answer, and `foldPlotText` drops `compiledText` and its
  `measure` parameter; apps/chart's `endTextEdit` (`ChartWorkspace.tsx`) passes it to both. Reading it back from
  history is not sound (an open journal's edits, a zero history limit, a restyle). Closes when neither fold function
  infers a write from text, with a test where the text differs from a fresh compile but the editor did not write.
- **(P2) [agent] [scour] A scoped unit's offset is added to sizes as well as positions: `resolveScoped`
  (`packages/quantity/src/scope.ts`) and `resolveUnit` always add the offset, and prefs' `unitScopedPrefUnit` adds it
  to every `measure: 'length'` leaf, width as well as x.** (2026-12-22; scour area quantity.units, D52.) Add a length
  counterpart in quantity (the unit's factor times `lengthInRoot`, no offset), document `resolveScoped` as for
  positions only and correct the `scopesOf` doc, and let a prefs length leaf say whether it is a position or a size so
  only positions take the offset. Closes when a scoped width and a scoped x resolve differently by exactly the offset,
  in quantity and in a prefs form.

- **(P2) [agent] A container's drop rule cannot be asked about nodes that do not exist yet (scour
  apps.guide-stoat.src.steps.31-themes_3 D12, apps.guide-stoat.src.steps.32-editor_3 D11).** `canDropInto` takes the ids
  of existing nodes, so Duplicate, an unplaced clone, paste, and insert put a fifth box in Stoat's four-box lane. Tell
  the dep how many nodes arrive, or their data, and have every path that adds a child through `copyOps` ask it, refusing
  with the container's reason ("The lane is full"). Covers core's dep, editing's callers, diagram's own `canDropInto`,
  and the guide's lanes. Closes when duplicate, clone, paste, and insert into a full container are each refused with its
  reason, tested on a container with a capacity.

- **(P2) [agent] Panel edits get an explicit handle (scour ui-canvas.inspector D22, D25, D26, D29, D30).** `LeafWrites`
  has only `draft`, `commit`, and `cancel` keyed by path, so ui-canvas guesses when an edit begins and ends, and what it
  targets. `LeafWrites.begin` returns an edit that captures its targets (each node, until that node is removed) at the
  press or focus and carries `draft`, `commit`, and `cancel`; each PanelCells control, `useTextDraft` included, ends its
  own on commit, cancel, an unchanged blur, unmount, or a change of target. Breaking for a panel source, and the
  changeset says so. Closes when each of the five has a test and leafWrites infers no edit from a draft call.

- **(P2) [agent] A lab config source writes several paths as one step (scour labkit.controls.fields D18).**
  `PrefsSource.reset` promises one step, but a lab's only writer is `setConfig(path, value)`, an undo entry each. Add an
  optional writer of `{ path, value }` lists to `LabConfigInput` and `ControlPanel`, done by the trial as one gesture
  that restores its settings and any `over` values and runs the change handlers once. Check there whether today's root
  reset copies `over` values into the trial. Closes when one undo restores a reset of two paths, one of them in `over`,
  on the trial's own history and on a mounted one that batches.

- **(P2) [agent] An op that writes both the scene and application state loses its external half on undo and on a failed
  batch (scour core.core.scene.recording D26).** Once an op causes a kit write, only its kit writes are recorded. Let
  `Op` name the op for its external part, recorded and unwound beside the captured kit ops in recorder.ts and
  outerOps.ts, and say in the docs that an op naming none writes one or the other. Closes when a test undoes, redoes, and
  rolls back such an op, bare and inside `scene.batch`.

- **(P3) [agent] One op instance applied twice undoes wrongly (scour guides.guides D28).** Guides' three ops and core's
  delete, setChildOrder, and reorder ops keep one undo snapshot per instance, so the second application overwrites the
  first. The `Op` contract says an instance stands for one recorded edit, and history refuses one already in the batch or
  on its stacks. Closes when a test that applies one instance twice is refused, in one batch and across two steps.

- **(P3) [agent] A frame has no part for column headers (scour ui.components.MotifFrame_2 D24, D26).** ControlMatrix
  sends them through `actions` and a width hook that means nothing on stereo's side bars or a tab. Add a heading part
  that row motifs draw in the title row, and side bars and tabs draw across the top of the body, and drop the hook.
  Closes when a titled ControlMatrix's headers line up over their columns in every motif, in one browser test.

- **(P3) [design] Layout strategies lose their children's order when places coincide (scour guides.layout.tiles D23).**
  `slots` on a collapsed ring and `tileGrid` at zero size read order from poses alone. Keep the order beside the
  container, written in the same undo step, and leave z-order alone. Closes when a drop on a collapsed ring, and a
  collapse and re-expansion of both, keep the order through a relayout, undo, and redo.

- **(P3) [agent] A layout strategy's `depart` is told who left but not where they sat (scour guides.layout.strategies
  D25, D29).** So pack re-derives its shelves from the survivors, and reverses or merges zero-height shelves sharing a
  baseline. Keep each departed child's earlier pose in the arrival window, hand `depart` those records from core's layout
  pass, which a drop's preview runs too (`departedPoses`), and have pack shelve the full earlier arrangement, then
  filter it. Closes when removing any one child of a
  zero-gap pack with zero-height shelves keeps the survivors' order and shelves, in the preview and on commit.

- **(P3) [agent] A `{ px }` stroke, dash, or marker ignores `renderSceneToPixels`' `pixelRatio` (scour p-touch D3).**
  `resolveStrokeLengths` measures it through the ratio group `planPixelRender` adds. Carry the ratio to where `{ px }` is
  resolved, and have p-touch's `plainStroke` and `drawsOnlyHeads` read the same value. Closes when a `{ px: 1 }` stroke at
  `pixelRatio` 2 is 2 output pixels wide in a browser test, and 2pt wide both as a native .lbx pen and as rasterized
  paint.

- **(P3) [design] A tiled source of `createTiledLayer` draws live, once per copy (scour parallax D7).** The lattice calls
  the source's `draw`, and `TileHost.layerFrame` takes one view per layer a frame. Teach the tile host to draw one
  layer's pyramid at several offsets in a frame, planned over the union of their views. Ships with before/after numbers.
  Closes when a source with `tiles` in a lattice bakes each tile once however many copies show, in a parallax plane too.

- **(P3) [agent] Two record caches over one store can leave a session's dependent beside a scene it was not saved with
  (scour editor.shell D23).** `savesOf` (packages/editor/src/sessionStore.ts) queues per cache object. Pair every
  dependent with the scene it was saved beside, as undo stacks are, drop a mismatched one on read, and have caches on one
  adapter hear each other's writes. Closes when a random interleaving over two caches on one adapter, and over two
  adapters on one database, never reads a mismatched pair.

- **(P3) [design] An unwrapped text edit overlay anchors every paragraph by the first one's direction (scour
  text-dom.overlay D8).** `overlayAlignEdge` sets one edge, so in a mixed-direction `auto` node an overflowing paragraph
  of the other direction runs off the wrong side. Give each paragraph its own alignment box, and a clipping node scroll
  room on both sides. Closes when a browser test finds overflowing LTR and RTL paragraphs at the canvas's line positions
  for `start` and `end`, clipped and not.

- **(P2) [agent] The tree layout moves nodes again on a second run when one has two parents** (2026-12-25).
  `forestOf` (`packages/diagram/src/tree.ts`) gives a shared node to the parent its walk reaches first, and walks
  siblings in the order of their centers, which the layout itself changes. With n1 → n2, n1 → n4, and n4 → n2, the first
  run puts n2 under n4 at the same center; that ties, graph order breaks the tie, and the second run gives n2 to n1. A
  new tiebreak is not enough: under a sibling with two children, the shared node's center can fall before its parent's.
  The choice of parent needs a rule the layout's own result keeps. Closes when `layout.pbt.test.ts`'s tree case passes
  with `WEASEL_PBT=1` (it fails at seed 24301) and a named test covers the sibling with two children.
- **(P3) [agent] Containers take an outline (scour diagram.stencils D6).** `ContainerStencil` and the container trait draw
  only a titled box, so the UML package is a plain shape that holds no classes. Give both an `outline`, drawn by the
  renderer and kept by the Mermaid and draw XML writers. Closes when uml-package is a folder-tabbed container that
  exports as a namespace.

- **(P3) [design] A per-anchor stroke width cannot blend a world width with a `{ px }` one (scour
  core.domains.paths.anchors D8).** An anchor inserted between them (`carryWidths`) and a stroke tween
  (`lerpVertexWidths`) drop the blend. Let a side carry a world part and a px part, resolved where `vertexHalfWidths` is
  read. Closes when an anchor inserted halfway between a width-5 anchor and an inheriting one on a `{ px: 2 }` stroke
  draws the halfway width at zoom 0.5, 1, and 4.

- **(P2) [design] Path edit on a rounded path under a stretched or skewed pose shows the expanded corners as anchors
  (scour core.domains.paths.anchors D13).** The first edit then loses the corners, and per-anchor widths, colors, and
  constraints no longer match by index. Show the authored anchors carried through the pose, and read the drawn outline
  separately. Closes when a rounded rect stretched 2:1 opens with its four anchors, moving one keeps the other three
  corners and every per-anchor width, and undo restores it.

- **(P3) [agent] A canvas mark target cannot export more than the rect its marks are placed in (scour
  apps.guide-stoat.src.steps.34-lab-pages D13).** So the guide's route picture crops a box dragged past it. Let a target
  name an export extent apart from its mark frame, which may depend on state. Closes when PNG and SVG exports of the
  route with a box moved off each edge show both boxes and the whole route, and earlier marks keep their world positions.

- **(P3) [agent] C4 relationship technology and boundary type are parsed back out of a label string (scour
  diagram-formats.mermaid.c4Class D9, D10).** The reader flattens `label [technology]` and `title [type]` into one
  string and the writer guesses them apart. Give `DataEdge` and `DataContainer` a structured caption, drawn after the
  label and carried by the scene, Diagram JSON, and draw XML. Closes when `Rel(a, b, "[x]")` and
  `Boundary(b, "Payments [system]")` both round-trip through Mermaid unchanged.

- **(P3) [agent] A mirrored character with no mirror code point draws unflipped in right-to-left text (scour bidi D12).**
  U+221A and U+222B, for example: `BidiEngine.mirror` can only answer a substitute code point. Carry `Bidi_Mirrored`
  through the bidi seam, and flip the glyph about its advance where neither a substitute nor the face's `rtlm` supplies
  one. Closes when U+221A in a Hebrew run draws flipped on the atlas and outline tiers, shaped and unshaped, and in
  `textToPath`, and text with a substitute code point is unchanged.

- **(P2) [agent] The theme editor's Inspect loses the tokens of a var() shorthand that a longhand in the same rule partly
  overrides (scour apps.theme-editor.src.theme_1 D8).** `blocksOf` (apps/theme-editor/src/theme/cssBlocks.ts) keeps
  only `style.cssText`, and once a longhand overrides part of a `var()` shorthand in the same rule the CSSOM no longer
  gives back the shorthand's text. Read the sheet's source beside the CSSOM, or ask the browser which tokens move a
  longhand whose text is empty; pick one with a browser test in hand. Closes when a browser test of
  `.btn { padding: var(--wzl-space-3); padding-left: 0; }` lists `space-3`.

- **(P2) [agent] A mix clock whose run grows keeps only its opening length of history (scour clock D42).** `keepFor`
  (packages/clock/src/clock.ts) is read only when the transport is made. Ruled 2026-12-25: fix it at the source. blits
  transports get a history length that can be raised while running, and `@weasel-js/clock` raises it whenever the span
  grows and `keep` was not given (duration, loop, declare, override). The `grew` cases in clockMix.test.ts then need an
  explicit `keep`. Closes when a mix clock opened at 3 s, grown to 10 s and played to its end seeks back to 0 with its
  cues intact.

- **(P2) [agent] Hit a container by what it paints over its children, tested by its commands and boxed in the pick index
  (scour core.canvas.viewHooks D61, D62).** Ruled 2026-12-25 (what is drawn is what is hit): `pickWalk` asks about
  over-children paint only for a container already hit (D61), and `overPathOf` tests it as one union box (D62). Test
  each over-children command by its own geometry, let that paint make the container a hit by itself, and bound it in the
  pick index so the broad phase keeps the container. Closes when a press on a label outside its group's box picks the
  group and a press between two corner badges ranks the child on top.

- **(P2) [agent] Undo skips a node or layer an untracked edit replaced under the same id (scour
  core.core.scene.serialization D29, D33, D34).** Ruled 2026-12-25: skip, reversing docs/unruled.md 2026-12-16 (commit
  007036cf92); since 69d717dea7 `reconcileSpecs` reshapes nodes in place, so the kit no longer needs replay onto a
  rebuilt id. Every op naming a node notes it through `NodeLineage` (`kit:move` and `kit:setLayer` included); layers get
  the same lineage for rename, visibility, lock, parallax, move, add and remove; the notes survive save, restore and
  coalescing; `stale` (staleReplay.ts) skips on a lineage mismatch for field edits, moves and layer ops. Benchmark the edit
  and undo paths before and after. Correct the unruled.md note. Closes when the three scenarios pass live and after a
  reload.

- **(P2) [agent] A diagram outline knows whether its node is labeled (scour diagram.body D24).** Ruled 2026-12-25: a tall
  labeled bar gets a strip for its label and an unlabeled one keeps its full length, which needs `labeled` passed in the
  outline's context (not a `~labeled:` variant name) to every place that draws, measures or picks an outline in
  packages/diagram (painting, body layout, `growToFit`, connector picking; about 12 sites). Its own arc. Closes when a
  tall labeled bar fits with nonzero content space and an unlabeled one keeps its length.

- **(P2) [agent] Rasterize mesh paints on the GPU at device resolution (scour renderer.paints D67, D68, D70).** Ruled
  2026-12-25: stop baking a mesh into a bitmap of at most `MESH_BAKE_MAX` texels with one color per texel; rasterize the
  subdivided patches on the GPU at the device resolution of the visible region, composited in patch order, on both
  backends. An architectural change: before/after numbers on one fleet node. Closes when a patch narrower than a texel
  but several output pixels wide draws, and a translucent shared edge keeps both colors without bleed, at any zoom.
  The patches' composited color also reaches the color matrix at more than 8 premultiplied bits (a float target, or
  straight color kept to full precision; scour renderer.meshPaint D73), so it closes only when a mesh of mid gray at
  alpha 1/255, under a matrix that raises alpha to 1, draws mid gray on both backends too.

- **(P3) [agent] Hold to pick up a row by touch (scour ui.components.Tree D33).** Ruled 2026-12-25: a swipe scrolls a
  draggable list, and a press held past a hold time starts the drag. Routing needs a way to open a control drag on a
  held touch, since `touch-action` cannot change once the touch has begun; Tree rows and `useReorderDragList`'s rows
  (ItemList and others) both use it. Closes when a touch swipe scrolls a full Tree and a held press reorders a row, in a
  browser test.

- **(P3) [agent] A nested timeline whose remap curve turns back fires its forward stretches only on short frames, and
  never books them (scour animator.timeline D45).** `forwardRuns` and `passRun` (animator `timeline/nestedClock.ts`)
  compare only the clock's two ends, so a curve that goes back and then forward loses its forward stretch over a long
  frame or a whole pass. Curves are blits', so it comes first there: a function answering a remap's monotone stretches
  (bezier extrema, `linear` points, steps, functions). Then split both on it, and place each event by its own stretch.
  Closes when, for a curve that turns back, a test fires and books the same events over one long frame as over 1 ms
  frames.

- **(P2) [agent] The Paste button and Cmd+V keep separate paste runs, so alternating them stacks copies (scour
  apps.guide-stoat.src.steps.27-clipboard_2 D23).** `useClipboardOps` keys its run on the in-memory items and
  `kitWeaselJsonHandler` on the canvas's adapter and the payload text, so neither sees the other's steps, nor does a
  second canvas on the same scene. Keep one `PasteRun` per scene, keyed on the copy's payload, a copy whose flavors
  the app makes itself included; a paste at a point still restarts the landing. Needs a changeset, and the paste-run
  lines in docs/unruled.md rewritten. Closes when Paste, Cmd+V, Paste, and Cmd+V in a second canvas on the scene each
  land one `getPasteOffset` step past the last, in a test.

- **(P3) [agent] A snap moving straight from one target to another is announced nowhere (scour
  apps.guide-stoat.src.steps.44-sound D17).** `SnapOutcomeStore.held()` (core `domains/snap/outcomeStore.ts`) stays
  true across the change, so Chapter 44's `SnapClick` misses the group's top edge, where the chapter says it clicks.
  Have the 2D, angle, and 3D sessions say when the result meets a target it did not meet the frame before, with the
  target's kind and an identity that holds still for one re-solved each frame (nearest-on-path). A grid line is
  announced like any other; `SnapClick` goes on clicking once per hold on a grid, as now. Closes when a subscriber
  hears a direct switch and a second axis taking hold, hears nothing while sliding along one target, and `SnapClick`
  uses it.

- **(P2) [agent] A trial's state drag gets an explicit edit handle (scour apps.guide-stoat.src.steps.part3_1 D27, D38,
  D39, D42).** `draftState` records on its first draft and infers which drag a write belongs to from the trial's last
  write, so a lever edit splits a drag, a cancel loses the redo stack, and a release writes over an undo. Replace it
  with `beginState()` on `RenderContext` and `useTrialState`, returning `draft`, `commit`, and `cancel`: drafts show
  without recording, `commit` records one step from where the edit began, and an undo, redo, or restart ends the edit
  unkept. Breaking, and the changeset says so. Move the box handles of Chapters 33 and 34 to it. Closes when tests
  show a lever edit mid-drag leaves the drag one step, a cancel leaves undo and redo as they were with or without a
  lever edit, and an undo mid-drag ends the drag for good.

- **(P3) [agent] Ops applied through `animateOnSetPose` or `animateLifecycle` over a scene adapter bypass the wrappers
  (scour core.animation.rig D56).** `overlayAdapter` runs `applyOps` on the inner adapter, so no op reaches the
  wrapper's `setPose`, `insertNode`, or `removeNode`; over an adapter with no `applyOps` the same ops do animate. The
  guide says every write glides, so ops animate in both. An exit then has to remove its node at once and show a ghost,
  as `departures.ts` does for `poseTransition`, or the removal lands as a second undo entry. Closes when a batch of
  transform, insert, and delete ops applied through a wrapped scene adapter animates each and is one undo entry.

- **(P2) [agent] A boolean group loses its operands' outlines and clips in a tree-shaken build (scour core.barrel
  D20).** `core/scene/booleanOfChildren.ts` starts with stand-in readers, and top-level calls in `canvas/NodeShape.ts`
  and `canvas/ownClip.ts` install the real ones, which a bundler can drop: neither file is in core's `sideEffects`,
  and listing them would break `check:treeshake`'s budget. Move the painter registry, silhouette lookup, and clip
  reader into `core/scene`, with the `domains/paths` helpers they use, and delete both setters. The registry moves,
  not the painters: a scene still carries only the painters its app imports. Importing `canvas/` from `core/` is not
  the fix. Closes when `check:treeshake` bundles `booleanOfChildren` alone, and `createScene` with
  `sceneDerivedPathOf`, and each evaluates a boolean group of two shapes, one operand clipped, to the right path.

- **(P2) [agent] A tiled layer records no level-of-detail rungs, so picks, id reads, and color samples disagree with
  its tiles (scour core.canvas.renderWorker D47, D71; core.canvas.views D42).** A bake picks rungs at the tile's own
  scale and records none (`slotViewFacts` in `buildSceneLayer.ts`), and a tiled layer is left out of the view's walk.
  Make a tiled layer's rungs a function of the tile level alone, with no hysteresis, used by bakes, picks, and replays
  alike; the tile host reports the level each layer displayed that frame, stand-ins included, and `LodDrawn` answers
  for the layer at that level's scale. Keeping rungs per tile is not the fix: a node that spans tiles of two levels
  would have two. Architectural, so before and after numbers. Closes when a collapsed group in a tiled layer picks,
  reads, and samples as its tile shows it on `SceneCanvas`, `CanvasView`, `SceneViewCanvas`, and a render worker,
  including while a finer level is still baking.

- **(P3) [agent] A relative image `src` in a render worker serving several pages resolves against the oldest page
  (scour core.canvas.renderWorker D83).** The worker has one image cache keyed by `src` as written, hit before any
  loader runs, so two pages with different bases share one picture. Give the renderer's image cache a source namespace
  the host sets around each paint and read: relative names key and load per page, absolute URLs stay shared, and an
  SVG asks its own page first. Closes when two hosts with different bases each draw their own `./art.png`, and
  releasing one leaves the other.

- **(P2) [agent] The dynamic glyph atlas learns its working set from layout requests, which a cached layout never
  makes, so a starved glyph can stay blank after the text shrinks (scour font.atlas D35, D37, D43).** Patching
  `bakeQueue.ts` was tried twice (98df3980e9 on 2026-11-20, 738282d35f on 2026-12-25), and the local fixes for these
  three conflict. Report the canvas-tier glyph records each frame draws, unbaked ones and retained surfaces included,
  from the paint path (`packages/text/src/layout/paintCache.ts`, the renderer's text draw); compare those identities
  when a room is blocked; and judge the frame as it ends rather than at the next one. Closes when a test through
  `cachedLayoutRuns` and `cachedPaintRuns` shows a starved glyph baking after the visible text shrinks, with no
  unrelated redraw, and an overfull text beside a readout that changes every frame empties its pages once, with frame
  cost before and after measured on one fleet node.

- **(P3) [agent] [scour] An isolated story resolves auto values as labkit does (scour forge D72).** `answerSchema`
  calls every leaf's `autoResolve` with the raw config, so a resolver valid only while its leaf is auto runs, and can
  throw, for a pinned one; the frame is never told which paths are auto. Send the trial's auto paths with `init` and
  `config`, compute `resolved` in the frame by `resolveAutoConfig`'s rules for those paths only, and key the answers
  by config and auto paths together. Closes when a resolver that throws while pinned never runs for a pinned leaf in
  an isolated story, and two auto leaves that read each other resolve as they do in the workshop document.

- **(P2) [agent] [scour] A CSF story's `useArgs` guesses which of its writes the trial has taken from the config's
  value (scour forge.csf_2 D20, D22).** So a repeated value drops a later frame-local arg, and a batch that ends where
  it began leaves one covering a panel edit. No fix inside forge's csf answers both: a value cannot say how many
  writes it includes. Number a story's `setConfig` calls and give `StoryContext` the count its `config` already
  includes, a write the trial drops included. `StoryTrial` and `StoryCell` count what they take; for an isolated story
  `frameLink` counts the messages it receives and sends the count with the config, or alone when the config did not
  change. `Scoped` retires `pending` and an overlay's covers by the count, in place of the `lastIndexOf` matching.
  Closes when tests on a workshop host and a port host, writes both batched and answered one at a time, show that 2,
  1, 2 then a function keeps the function, and that 2, 1 then a function gives way to a panel edit to 2.

- **(P3) [agent] [scour] The CSS Vars panel keeps old values when a theme rewrites its adopted stylesheet in place
  (scour forge.frame.host D46).** A constructed sheet fires no event, and `watchCssVars`
  (`packages/forge/src/frame/cssVarsWatch.ts`) hears only mutations, stylesheet loads, and resizes. Have
  `packages/theme/src/apply/themeSheet.ts` and `packages/react/src/adoptCss.ts` announce each write for a root, and
  rescan on it. Closes when a test that changes a held theme definition with no attribute change sees the new value
  reported.

- **(P2) [agent] [scour] A Pixels capture shows every scrollable region inside the story at its start (scour
  forge.shell.loupe.lenses D61).** `capturePayload` sends one scroll position, the story scroller's. One change across
  forge.shell.loupe, forge.vite.capture, and forge.frame: send the position of each scrolled element inside the host,
  addressed by its path from it, open shadow roots included; `payload.ts` validates the list and it joins the cache
  key; `CaptureView` stands each one where it was, again before the shot; an isolated story's frame reports its inner
  positions over the protocol. A path that finds no element is skipped. Check Live too, whose `useCopyScroll` follows
  only the story's own scroller. Closes when a story with a scrolled inner list captures at the position the screen
  shows, in the workshop document and isolated, with a test of each.

- **(P2) [agent] A cornered path stretched unevenly by its pose box draws outside the box (scour geom.paths.measure
  D57).** `pathInPoseBox` maps the drawn bounds onto the box but keeps the corner specs at the mean scale. Expanding
  them there loses the editable corners e5c6d0b4ec (2026-12-10) kept on purpose, so split the two uses: painting,
  bounds, hit-testing, and export read an outline with corners resolved before the stretch and per-anchor arrays
  remapped, while editors read the authored anchors and specs carried through the pose. The entry on path edit under a
  stretched or skewed pose wants the same split for `transform`; build them together. Closes when D57's beveled
  diamond, doubled in width, draws exactly to its pose box and still opens with four editable corners and its
  per-anchor colors in place.

- **(P3) [agent] Alignment and spacing targets ignore clips (scour guides.guides D49).** `siblingBounds` and the snap
  sources both measure through a reader that leaves clips out, so a child outside its container's clip offers lines
  and gaps nobody can see. Give the snap session and guides' scene readers one target box cut by the clips above it,
  built on `contentLevels`; selection chrome, align, and resize keep the full box. Closes when a sibling wholly
  outside its container's clip offers no line or gap, and a clipping group offers the edges of what its clip leaves,
  through `siblingBounds` and through a move on a canvas.

- **(P2) [agent] A pixel-mode Glass lens magnifies its own previous picture (scour hud.loupe D26).** `pixelReadback`
  samples the framebuffer after the HUD layer has painted, and in Glass the aim is the lens's own center. Give the
  canvas a capture of a region taken before a named layer paints, on WebGL and WebGPU, and have the readback use it
  for the picture and the color. Closes when a browser test on each backend parks a pixel Glass lens over known
  artwork and reads that artwork's color at the lens center across several frames.

- **(P2) [agent] A HUD widget cannot hand on a wheel it has no use for (scour hud.widgets.list D36).** An overflowing
  list claims every wheel and reads only `deltaY`, and an exclusive claim bars the viewport's bindings even when the
  claim's own action passes, so a horizontal wheel over it is lost. In routing, when an exclusive claim's own binding
  returns `'pass'`, go on to the bindings the claim barred, as docs/taxonomy.md has an immediate action pass a wheel
  it has nothing to do with; `onPointer` may then answer `'pass'`, and `hud.wheel` returns it. Closes when a
  horizontal wheel over an overflowing HUD list pans the canvas, a vertical one still scrolls the list, and an active
  tool's wheel binding still does not outrank the list.

- **(P3) [agent] A held clock whose mix wraps a blits mix loses state a patch steps by the frame (scour
  labkit.clock.transport D51).** `heldMixRun` cannot see the subjects behind a wrapper, so `openPlaced` plays to `at`
  with nothing read on the way. Fix it in blits: a transport reports, or can be told to follow, the subjects read with
  stepped state, so a held clock replays with them followed whatever wraps the mix. Closes when a `HeldClock` over
  such a wrapper reads what a live run read at every frame.

- **(P2) [agent] A width point added between anchors adds a middle marker (scour path-tools.girth D57).** A Girth
  press between two anchors inserts a real vertex, and `markerMid` draws on every interior authored vertex, as SVG's
  does, so shaping a line's width changes its markers. Give `vertexWidths` stops at positions between anchors, which
  add no vertex, read by the ribbon, the edge queries, trims, anchor edits, and SVG and PDF export, and have Girth
  write one. Closes when a Girth drag between two anchors of a stroke with `markerMid` draws the same markers as
  before, on the canvas and in SVG and PDF.

- **(P2) [agent] A preference leaf of an undeclared kind does not typecheck (scour prefs-kernel_4 D22, D26).**
  `PrefLeaf` includes `PrefCustom`, whose `kind` is any string, so a malformed built-in leaf typechecks as a custom
  one and `isPrefCoreLeaf` narrows it to a complete one. Drop `PrefCustom` from `PrefLeaf`; an app declares each kind
  of its own in `PrefHostKinds`, as prefs-schema does for color, paint, and quantity. Breaking for an app that writes
  an undeclared kind, and it reaches prefs, ui, labkit, routing, prefs-editor, and the guide's "Custom kinds";
  `prefLeafLacks` stays for schemas read from data. Rewrite the 2026-12-23 line in docs/unruled.md. Closes when a
  clearable enum with a default and a union with no `variants` are both type errors as a `PrefLeaf`, and every custom
  kind in the repo is declared.

- **(P3) [agent] [scour] WebGPU: a missing vertex attribute takes a vertex-buffer slot, so a geometry at the device's
  limit is refused (scour renderer.gpu.webgpu.device D47).** Once the WGSL parser above lands, compile a variant whose
  missing inputs are module constants, and drop the default attribute buffer. Closes when a geometry with
  `maxVertexBuffers` buffers, all read, and one missing input draws on a device with default limits.

- **(P2) [agent] [scour] A canvas whose CSS size × dpr passes the device's render-target limit draws nothing on WebGPU
  (scour renderer.gpu.webgpu.resources D32).** Draw the whole picture at a reduced density: one effective dpr, the
  least of dpr and the limit over each side, set in `WeaselRenderer`'s constructor and `resize`, and read by
  `sizeCanvas`, `deviceRectFor`, id frames, and flattening. Core's `canvasRenderer.ts` compares the canvas with the
  size the renderer chose, or it resizes on every paint; check the callers that turn CSS points into device pixels,
  and WebGL, which can give a smaller drawing buffer than asked. A shared canvas its host sized too large throws a
  `RangeError`. Closes when a canvas past a lowered fake limit draws its whole scene, picks the right node, and reads
  back on both backends, and repainting it at an unchanged size does not resize it.

- **(P3) [agent] A clip track's weight can be keyed over time (scour svg.cssAnimation D53).** A replacing CSS
  animation with no 0% or 100% keyframe starts or ends at whatever the animation beneath it shows, and the import uses
  the element's static value. The exact answer is the keyframe's value at a weight eased from 0 to 1 over what lies
  beneath, but a track's weight is fixed. Key it, in blits first if its mixing lacks it; SMIL's to-animations, which
  warn of the same limit in `smil.ts`, use it too. Closes when a replacing CSS animation with only a `to`, over a
  lower one still running, matches Chromium at sampled times.

- **(P3) [agent] CSS transform animations resolve percentages at import and do not reach `<use>` copies (scour
  svg.cssAnimation D93, D95).** `transformMoved` turns percentages into user units once, against the source element's
  unanimated box, and `underTransform` records nothing under a `<use>`. Keep a transform track's percentage parts, and
  have the binder resolve them each sample against the target's box at that moment, with one target per copy. Closes
  when a fill-box percentage follows an animated width, and a copy in a viewport of another size moves by its own,
  both matching Chromium.

- **(P3) [agent] An animation inside an element whose display is animated starts at 0 rather than when it shows (scour
  svg.cssAnimation D96).** CSS cancels a descendant's animations under `display: none` and starts them afresh each
  time it shows. Work out when each ancestor's display is on, from CSS and SMIL tracks together, and put each
  descendant's tracks in a nested timeline that starts at every such time; an element's own animated display does not
  restart its own. Closes when a child under a parent shown at 1 s, and one under a parent that blinks forever, both
  match Chromium.

- **(P2) [agent] Radial and conic gradients cannot hold an ellipse (scour svg.geometry D23, D24, D27).** A radial
  gradient is a center and one `radius`, so a map that makes its circle an ellipse flattens it. Give both the linear
  `transform` a pattern paint has, and carry it through `placedPaintThrough`, `paintToLocalUnits` and its inverse,
  `lerpPaint`, the gradient UVs on both backends, PDF, and SVG `gradientTransform` both ways, which import now warns
  is not modeled. Closes when a radial gradient under a skew draws the same ellipse on the canvas and in SVG and PDF,
  on a path, on text, and after a group transform is baked.

- **(P2) [agent] A marker holds several parts, each with its own fill and full outline style (scour svg.references
  D47, D53, D69).** `MarkerDrawing` and `MarkerEntry` hold one path, fill, and outline, so an imported marker's parts
  are joined: overlapping even-odd parts cancel, every part takes the first one's outline width, and butt caps and
  miter joins draw round. Hold an ordered list of parts, each with a path, fill rule, fill, and outline (width, paint,
  cap, join, and miter limit). It covers paint, stroke (`headParts`, `strokeToPath`, `markerReach`, `markerHeads`),
  the renderer's `markerCommands`, core's `strokedBounds`, PDF, and svg's `readMarkers` and `markerDefs`, and retires
  the "paints its parts differently" warning. Closes when an SVG marker with overlapping even-odd parts, two outline
  widths, and a butt-capped, miter-joined stroke draws, exports, and reopens the same.

- **(P2) [agent] A text run takes a horizontal glyph offset, and SVG `x` and `dx` read into it (scour svg.textRead
  D50, D52, D56, D63).** The importer writes a glyph's move as letter spacing on the glyph before it, or as a move of
  the whole box, so a first-line shift drags later lines, and a shift after a tab, inside a combining sequence, or
  across a bidi boundary is lost or lands on the wrong glyph. Add a `StyledRun` field that moves its glyphs along the
  line after layout has placed them, as `baselineShift` does across it. It covers layout, cell and caret positions,
  hit testing, bounds, and layout cache keys in `packages/text`; the renderer, text-dom, and SVG export; then the
  encoding in `textRead/glyphShifts.ts`. Closes when each of the four scenarios imports with every glyph at its SVG
  position, in both directions, and survives export and re-import.

- **(P3) [agent] Composite a text run's opacity as a group (scour svg.textRead D58).** A tspan's opacity is multiplied
  into its fill and stroke, so where they or two glyphs overlap, the overlap shows through. Add a run-level opacity
  drawn as one isolated layer, on every backend and in SVG and PDF export, and move `runsAnimatedFrom`, which
  multiplies it into each paint, onto it. Closes when a 50% tspan with an overlapping fill and stroke matches a
  browser's pixels.

- **(P2) [agent] An element stamping only an axis inside a theme applied at run time takes the built-in theme's values
  (scour theme_1 D21).** `applyTheme` holds one rule per theme and full selection, where `emitCss` gates each axis
  block on what ancestors stamped (4f8902376f, 2026-12-02), and the README and guide promise the second. Share the
  toggle and context helpers in `engine/emit/contexts.ts` with the runtime without loading the engine, and write a
  held theme's axis blocks from them, covering `weights`, `data-wzl-variant`, a theme nested in another, shadow roots,
  and a page with no `tokens.css`. Closes when a browser test over random nestings finds an axis-only child of an
  applied theme computing what `resolveTheme` answers at the merged selection, with before and after numbers for apply
  time, a `weights` frame, and sheet size.

- **(P3) [agent] A popover or tooltip in a scaled-down portal host can get a zero max-height with room below its
  trigger (scour ui.overlays D56).** React Aria's `getMaxHeight` compares frame px with the visual viewport's client
  px, and nothing handed to it corrects that. Have ui run its own placement pass for an overlay in a frame, wholly in
  frame px, for both `Popover` and `Tooltip`. Correcting the height afterward leaves left and right placements wrong.
  Closes when a browser test at scale 0.5, with the trigger at 60% of the viewport height, gives every placement the
  height its side really has.

- **(P2) [agent] A recording leaves out text typed in the canvas's text editor, so a replay commits the old text
  (scour apps.guide-stoat.src.steps.part4_2 D12).** The double-click that opens the editor is recorded and the typing is
  not, and a replayed key inserts no text. Record the text each edit receives as an event of its own, and have replay
  write it into the open editor; it spans `packages/replay`, text-dom, and text-tools. Mike ruled on 2026-12-27 that
  recordings, draw's saved files included, hold what people type into labels, so correct the replay README, reference
  9.9's table of recorded keys, and Chapter 50, which all say typing is left out. Closes when a recorded label edit
  replays to the same text in Chapter 50's example and in draw, through a saved file.

- **(P3) [agent] A mixed or unset `ColorField` cannot be set directly to its placeholder color (scour ui.components.part1_2
  D72).** The native input holds `#000000` there, and a browser fires no event when the color already shown is accepted,
  so black takes two picks. Mike ruled on 2026-12-27 for a visible action that takes the color shown, such as "Use
  black", beside the swatch or in the chip's menu, while the value is a placeholder. Closes when one use of the action
  on a mixed, an unset, and an unreadable field each commits `#000000` as one edit, from the pointer and the keyboard,
  a read-only or disabled field refuses it, and opening and closing the picker still commits nothing.
