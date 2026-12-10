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
- **[waiting]** — nothing to do until something outside happens: a second sighting, CI history, a
  consumer's own run, a backend no node has

---

## Tools & gestures

- **(P3) [agent] core: 2D snap probes may shift by the raw drag delta** (2026-12-10, from guided fix 728's D4,
  reasoned from the code, not run). kernel3d's `session3d` shifted probes by the raw `delta0` and was fixed in
  46315a57f3; `packages/core`'s `session2d.ts` `collectAll` does the same. Closes when a test shows 2D probes follow the
  constrained delta, or that the raw one is right there.
- **(P2) [agent] routing: a menu's settings submenu does nothing for an ongoing action** (2026-12-08, from guided fix
  397's D17). `packages/routing/src/menus/resolveMenu.ts` still opens it with `trigger`; guided fix 397 fixed the
  same fault in `ui.components.actions` by using `begin`. Fixing it here needs a `begin` on `MenuSources`. Closes when
  an ongoing action's settings submenu begins it, with a test.
- **(P3) [agent] guides: a zero-height shelf's children can reorder on reflow** (2026-12-08, from guided fix 395's
  D15/D18, reasoned from the code, not run). The tie-break covers children sharing a top-left exactly; with gap 0, a
  zero-height shelf shares its y with the next one. Closes when a test pins the order or shows it holds.
- **(P3) [agent] routing: clear biome's errors in useGestureDispatcher** (2026-12-06). `npx biome lint` reports
  errors predating guided fix 293: `noAssignInExpressions` at `useGestureDispatcher.tsx:216`, and
  `noComponentHookFactories` at `useGestureDispatcher.redraw.test.tsx` lines 33 and 130. Closes when biome lints both
  files clean.

- **(P3) [agent] Diagram layer handles don't claim double-click from the path edit trigger** (2026-12-06). The
  waypoint and edge-label layers (`weasel-diagram-waypoints`, `weasel-diagram-label-drag`) bind double-click on
  their `affordance:layer:…` targets at the same rank as `mode.edit.trigger` on `kind:path`, and claim only
  `['pointer']`. Today no path body sits under those handles, so nothing competes (scour fix 260's conflict check
  treats an affordance as meeting only itself). If a diagram edge's body is ever classed as `path`, a double-click on a
  handle would hit both. Closes when the layers claim `doubleClick` too, or a test shows a handle's double-click on
  a path-classed edge reaches only the layer.

- **(P3) [agent] kernel3d line pass: cover each translucent line once (stencil), so its head seam, sharp-turn overlaps
  and self-crossings blend once** (2026-12-05). Scour kernel3d_3 D8, ruled filed: the shaft runs `HEAD_OVERDRAW` under
  the head and `LinePass` blends without depth or stencil, so a translucent arrow's seam, sharp turns and
  self-crossings are covered twice. Covering each line once needs stencil (as the 2D marks use) in a context the host
  owns, a redesign of `LinePass`, not a fix run. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] kernel3d line pass: cap the arrowhead by the run's true projected length, not tip density times
  length** (2026-12-05). Scour kernel3d_3 D11, D24, ruled filed: `layoutLine` and `LINE_VS` read a run's on-screen
  length as tip density times its whole length, so a run whose early segments project shorter than its last keeps a
  head past `maxShare` (D11), and a nearly end-on last segment shrinks the head and shaft of a long visible line (D24).
  The vertex shader cannot sum a run's projected segments; the true length needs a per-draw CPU projection or new
  packed data, a change to the pack/pass split. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] 3D snap: cull candidates by screen distance about each probe's ray, not a world sphere at the probe's
  depth** (2026-12-05). Scour kernel3d_5 D2, ruled filed: `worldPerPx` sizes one world sphere at the farthest probe's
  depth and promises it drops nothing in reach, but a target farther along the view projects within `reachPx` from
  outside it, and no finite sphere covers that cone. The fix changes core's `SnapCollect.reachWorld` contract, which
  the 2D snap sources share. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] Transform Again replays a 3D move as a screen offset: record and replay its world displacement**
  (2026-12-05). Scour kernel3d_1 D7, ruled filed: Transform Again's memory
  (`core/src/interactions/actions/transform-again/memory.ts`) holds only a 2D `translate {dx, dy}` and replays through
  the pose descriptor without a landing, so any 3D move that lands a world point, an axis move included, replays wrong.
  The fix records a world displacement in core's memory and replays it in editing's `transformSelection`, spanning
  core, editing and kernel3d. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] Snap sessions cast through their dep's view, not the gesture's: carry the asking view on `SnapBegin`**
  (2026-12-05). Scour kernel3d_1 D16, ruled filed: the inherited `snap` dep casts through the view it was built for,
  since `SnapBegin` (`snapDep.ts`) does not say which view the gesture runs in, so `createAxisMove({ viewId })`
  hit-tests in one view and lands through another; an ordinary 3D move in a second view has the same gap. Carry the
  asking view on `SnapBegin` and have `createSnap3dDep` cast through it when no `viewId` is pinned, as
  `createAreaSelect3dDep` does. Spans core and kernel3d. Closes when the scour defects' scenarios pass, with tests.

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
- **(P3) [agent] routing: sibling `useContributions` callers hide each other's offhand holds** (2026-12-07). Scour routing D44, ruled filed: each `useOffhandAction` caller registers its own `tool.offhand` descriptor, and the actions registry answers only the newest, so under one `<ActionsProvider>` a second canvas's L-held loupe hides the first's Space-held hand until it unmounts. Either merge every live caller's bindings into one action whose invoker engages the tool in the caller that declared it, or give each caller its own id, keeping `tool.offhand.<toolId>` as the override id. Closes when two callers under one provider both engage their hold tools, with a test.
- **(P3) [agent] routing: `browserReservedChord` misses chords named by a non-Latin letter** (2026-12-07). Scour routing.interactions D33, ruled filed: `keysOf` in `browserReservedKeys.ts` reads a spec's `key` literally, so a Mod+`к` binding reads as free though on a Russian layout the same press is the browser's Ctrl+R. Map each letter of the common non-Latin layouts (Cyrillic, Greek, Hebrew, Arabic) to the US key on its physical position before matching. Closes when Mod+`к` reports reload, with a test.

## Paths & booleans

- **(P3) [agent] SVG import reads `opacity="inherit"` (and other CSS-wide keywords) as the initial value** (2026-12-06).
  `ownValue` via `readProperty` drops CSS-wide keywords in `packages/svg`'s `parse.ts`, `readText.ts`, `readRuns.ts`,
  `readImage.ts`, `patterns.ts`, and `rootElement.ts`, so `opacity="inherit"` reads as 1. Scour fix 263 (svg.smil
  D38) fixed the same mistake in the animation base; the static cascade needs it too, which changes how every element
  reads a non-inherited property. Closes when `inherit` on a non-inherited property takes the parent's value, with a test.

- **(P3) [agent] Path opening with a curve: give its implicit start point an anchor id of its own** (2026-12-06).
  Scour geom.tessellate D3, ruled filed: when a path opens with a curve and no `M`, `extractPolygon`
  (`packages/geom/src/tessellate/polyline.ts`) gives the implicit pen start `startAnchor = 0` before `anchorCounter`
  moves. The curve's interior samples then carry A = B = 0, and `anchorIndices` (`atCurve.ts`) reads them as
  anchor-aligned points, so a trim or outline position on the first curve lands on a short subdivision. The fix needs
  an id for a point no command authored, one that `extractPolylines`, `tessellate.ts`'s own flattening,
  `along/pathTable.ts`'s `anchorRun`, and per-anchor color lookups all read the same way. Closes when the scour
  defect's scenario passes, with tests.

- **(P3) [agent] `serializeSvg` with no `textLayout` cannot size an overflowing text line** (2026-12-06).
  Scour fix 256 (svg.smil D2) made the export's frame take in each line `textLayout` lays the text out into, but a
  caller that passes no `textLayout` still gets a frame cut at the text box, since nothing measures the line. Needs a
  default measurer or a documented requirement. Closes when an export without `textLayout` frames an overflowing
  line, with a test.

- **(P3) [agent] Baking a turn or skew leaves a group's own box-relative paint unmapped** (ruled 2026-12-06).
  `withTransformsBaked` (`packages/svg`) maps each path's own `objectBoundingBox` gradient or pattern through a baked
  rotation or skew, but a group's own such paint passes through unmapped, so a child inheriting it exports it pointing
  the old way. Left open by scour fix 229 (svg.part2_2 D27, which fixed the per-path case). Closes when a skewed group's
  inherited box-relative gradient round-trips pointing the way it drew, with a test.

- **(P3) [agent] A trimmed ribbon's clip loses float32 precision on very long ribbons** (ruled 2026-12-06).
  `clipRibbon` (`packages/stroke`) tags each vertex with its absolute cumulative length in a float32, so past tens of
  millions of units a short subpath's stations round together and a trim inside it draws the whole run. Needs lengths
  relative to each subpath and a per-subpath window: the tag layout in stroke, and the trimmed-ribbon shader and draw
  in renderer. Scour defect stroke_4 D6. Closes when a trim on a subpath 1e8 units along draws only its window, with a
  test.

- **(P3) [agent] A clipped trim's whole rebuilt end drops a sub-noise last chord's corner** (filed 2026-12-05).
  On `M0 0 L10 0 L10 0.0000000001`, round caps, width 8, `{ start: 0.7 }`, `clipWindow` with a seam of 9 (one that
  rebuilds the whole kept run) draws no miter corner at (10, 0), where `tessellateStroke` draws one as the untrimmed
  stroke does; seams of 0, 1.5, and 2 agree. Found by scour fix 233 (stroke_4) once the trimmed stroke kept that chord.
  Closes when `clipRibbon.test.ts`'s sub-EPS test compares every seam, with `disagreements`.

- **(P3) [agent] Imported SVG markers have no lifetime owner** (ruled 2026-12-06). `svgNodesToKitDrafts` registers
  each custom marker in stroke's process-global `registerMarker` registry (`packages/stroke/src/strokeMarkers.ts`)
  and drops the disposer, and scenes name markers only by key, so every distinct marker ever imported stays
  registered. Needs a scene-scoped or reference-counted registration across stroke, core, and svg, deciding what
  keeps a marker alive for undo history and copies. Scour defect svg.part3 D50. Closes when closing the scenes that
  use an imported marker releases it, with a test.

- **(P3) [agent] Carry path edit's anchor selection in undo history** (2026-12-05). Scour path-tools.part1_2 D16, ruled
  filed: path edit's anchor selection lives outside undo history, so every anchor command that adds or removes anchors
  (Add Extremes here) leaves the selected indices pointing at different anchors after Undo or Redo. Carry the anchor
  selection in the edit's history entry, as `CommitSelection` does for node selection, across core's `applyEdit` and
  path-tools' callers. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] geom paths: a closed subpath cannot hold its last anchor on its first without renumbering the anchors
  after it** (2026-12-05). Scour geom.constraints D25, ruled filed: Real: `pathToAnchors` folds a closing curve that
  ends exactly on its subpath's first point into that anchor (documented in anchors.ts), so the anchor model cannot
  store a last anchor that coincides with the first, and a write or solve that puts it there renumbers every later
  anchor under the constraints. Fixing it means changing how the shared path encoding writes or reads that seam, or
  renumbering constraints through the fold in every caller, beyond a fix run. Closes when the scour defects' scenarios
  pass, with tests.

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
- **(P3) [agent] Snap the pen's and spiro's cursor with the modifiers held.** `PointSnap.trail` always snaps with
  none held, so under Ctrl or Shift the rubber band's end sits where a click would not land
  (`packages/core/src/domains/snap/pointSnap.ts`). The pointer dep the trail follows carries no modifiers and is
  not re-read when one changes; the canvas's `useHeldModifiers` is the source, and needs a way into a tool's deps.
  Closes when the pen and spiro trails snap with the held modifiers and redraw when one changes.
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
waits on; weasel runs against the local blits checkout until a blits release carries it.

**Imported tracks bind through one general node-data target in core (2026-11-25)**: a `Target` over any field of
a scene node's data, shown through the same hold mechanism as the pose target with no ops per frame, rather than a
registry per property. Trim keeps its paint-context registry: measured 2026-11-25, a trim shown through node data
builds a frame's commands 2.2× slower at 100 and 1,000 nodes (`tests/perf/scene/trim-data-ply.bench.ts`). An animated `transform` moves each shape's pose by the change from the transform the
import baked, and animated geometry attributes are re-lowered each sample (`svgClipBinder`, built 2026-11-25).

- **(P2) [agent] Some imported SMIL plays differently from a browser** (2026-11-25; narrowed 2026-12-03).
  `packages/svg/src/smilChromium.browser.test.ts` compares the import with Chromium's playback; loops on their
  own period, `additive`/`accumulate="sum"`, syncbase and `repeat(n)` begins match it. Left, each warned:
  `animateMotion` (blits: "Keys on a vector channel travel a curve"); an additive animation over another
  animation of the same attribute, and two replacing ones on one attribute (the later should stand), since
  animator's holds on one target are alternatives mixed by weight (`engine/holdStore.ts`, one blits `role`) and
  none adds onto the holds under it; `accumulate` over a repeat that never ends; a begin list's later entries,
  which restart it; and an `<animateTransform>` that lets go at its end, which holds its last value. Begins on an
  event, an access key, a wall clock or `indefinite` have no clock in a clip and stay warned. Closes when each
  of these is carried or ruled out, checked in that test.

- **(P3) [agent] A CSS animation that composites onto another animation of the same property replaces it**
  (2026-11-25). `parseSvg` carries `animation-composition: add`/`accumulate` onto an element's own value, but where
  a later animation in the list adds onto an earlier one on that property, it warns and replaces it
  (`readCssAnimations`): the result is a sum of two eased tracks, which keys cannot hold, and animator's holds on one
  target mix by weight only. Needs a hold that sums onto those beneath it (blits' `add` blend mode,
  `blend-modes.ts`, carried through animator's target holds). Closes when two stacked animations on one property
  play summed, checked in `cssAnimation.browser.test.ts`.

- **(P3) [agent] A CSS animation running forever on a period the others do not share is imported as one period**
  (2026-12-03), where SMIL's loops in a nested timeline on its own period (`animations.ts`). Closes when such a
  CSS animation loops in a nested timeline as SMIL's does, checked in `cssAnimation.browser.test.ts`.

- **(P3) [agent] An animated stroke on a shape with `stroke="none"` takes width 1 and no dash, not its authored `stroke-width` and `stroke-dasharray`** (2026-12-06, found fixing scour 250 `svg.smil` D9; scour `svg.part4_1` D8). The parse keeps no stroke for `stroke="none"`, so the stroke a SMIL `stroke` animation creates (`colorLens`, `smilPaints.ts`) gets SVG's initial width and a solid line. Needs the parse to keep the latent stroke style for an element whose stroke is animated. Closes when it takes the authored width and dashes, checked beside `smilBinder.paints.test.ts`.

- **(P3) [agent] A CSS animation with a finite iteration count is unrolled key by key** (2026-12-06), every
  iteration laid out before import returns (`cssKeys.ts`, `laidOut`), where SMIL's finite repeats now loop one pass
  in a nested timeline track (scour fix 240, `svg.smil` D33). Closes when a CSS animation repeated many times loops
  as SMIL's does, checked in `cssAnimation.browser.test.ts`.

- **(P3) [agent] Position tracks move in straight lines between keys** (2026-11-25). Each axis lerps on its own, so
  a curve shapes timing only. Lottie gives position keys spatial in/out tangents apart from the timing ease,
  "roving" keys retimed for constant speed, and auto-orient along the path (blits: "Keys on a vector channel
  travel a curve"). Closes when `Clip` carries spatial tangents, constant speed and orient-along-path.

### Animation export follow-ups

Left open when the CSS, SMIL and Lottie writers landed (2026-11-26).

- **(P3) [agent] `decorate.attrsOf` can rename a node's `id`, and can duplicate `display` on a hidden node.** Keep
  `id` reserved (keep the node's own, warn), and apply the decoration after `display="none"` is added.
- **(P3) [agent] An animated `d` is written onto a path drawn as an outline or as several elements.** Trims already
  refuse those (`writesOnePath`); `d` should too.
- **(P3) [agent] Lottie measures trim on local geometry but applies it to transform-baked geometry.** Under uneven
  scale the fractions disagree with CSS/SMIL, which measure in the element's own space through `pathLength`.
- **(P3) [agent] A clip of duration 0 written as SMIL reads back as a loop with a key at `t = Infinity`.** The
  writer emits `<set>` without `dur`, which plays correctly; the importer should read that as one key.
- **(P3) [agent] Coverage gaps:** `staircase` with `start`/`none`/`both` jumps; Lottie `expand` from `steps` and
  named curves; `numText` rounding; decoration of nested same-name groups and of hidden, image and text nodes.
- **(P3) [agent] Smaller writer gaps:** trim values cast to number unchecked (`animate/trim.ts`); the `<style>` body
  escaped by hand rather than through `escapeText`, and `stringsIn` doesn't scan `decorate`; an easing lost silently
  when SMIL expands a track whose values can't be lerped; ids containing a `.trim` segment misread by the target
  pattern; 4-decimal offsets round to 1e-4 of a path's length; the visibility span stays hidden when both trim edges
  move with different easings and the length rises mid-span.
- **(P3) [agent] Two inlined exports collide.** Their keyframe names and `#id` selectors are global to the page.

- **(P3) [maintainer] Should a paused svgClipBinder timeline at its end commit its end state?** Spot fix batch 1
  (`38a0f22e70`, 2026-11-30, scour D11) holds a paused timeline at its end until it plays, and changed three
  svgClipBinder tests to resume first. Closes on a ruling, with another fix of D11 if it should commit.
- **(P3) [agent] A target tween with no `from` still cancels its key before its interpolator factory runs.**
  `startOffsetTween` (`packages/animator/src/engine/offsetTween.ts`) builds the path first only when `from` is given
  (`163d03e6ae`, scour D13 of `animator.engine.offsets`); without one, `from` is the value the interrupt commits, so a
  factory that throws leaves the prior animation canceled and nothing started. Closes when that case reads the
  would-be committed value without interrupting, or restores the canceled animation on a throw.
- **(P3) [agent] svg: an element whose geometry and transform both animate draws and commits them on separate baselines** (2026-12-06, scour `svg.part4_1` D2, D14, D20). `createGeometryTargets` (`packages/svg/src/smilGeometry.ts`) lowers each sample into the document and places it by the frame it took at bind time: a committed geometry value writes the pose box back where that frame says, dropping a translation the transform target committed (D2) and moving the box center a static `rotate(a cx cy)` in the pose turns about (D14), and its on-screen ply draws an absolute `path` that ignores the transform target's pose ply (D20). Needs one owner of an element's pose under both targets, or geometry written in the pose's local frame. Closes when width and translate animated together play, scrub, and commit as a browser shows them, checked beside `smilBinder` tests.
- **(P3) [agent] svg: a group whose authored transform is singular cannot be animated out of it** (2026-12-06, scour `svg.part4_1` D10). A `<g transform="scale(0)">` animating its scale to 1 keeps its paths collapsed: `noteTransform` (`smilShapes.ts`) keeps unbaked geometry only for a single shape, and the parse drops leaf transforms under a singular parent (`parse.ts`). Needs the parse to lower such a group's leaves through `above` alone and record each one's unbaked path for `changeOf`. Closes when a group scaling from 0 to 1 ends at full size, checked against Chromium in `smilChromium.browser.test.ts`.
- **(P3) [agent] svg: a SMIL animation that lets go writes the static value over a frozen animation beneath it** (2026-12-06, scour `svg.part4_1` D16). `withRest` (`smilLayout.ts`) encodes removal as a key at the element's own value, so a later animation of `x` ending at 3s puts `x` back to its static 0 over an earlier one frozen at 10. Part of the P2 above on stacked animations of one attribute (animator's holds mix by weight). Closes when a removed animation reveals what is under it, checked in `smilChromium.browser.test.ts`.
- **(P3) [agent] svg: an element's own paint animation blocks one it inherits even before it begins** (2026-12-06, scour `svg.part4_1` D24). `animatedFromOf` (`smilShapes.ts`) names one source per paint property for the whole clip, so a rect with no authored fill whose own `fill` animation begins at 1s shows its static color from 0s, not its group's animated one. Needs provenance that falls back to the inherited animation while the element's own is not active. Closes when the rect follows the group until its own animation begins, checked in `smilChromium.browser.test.ts`.

## Audio

- **(P3) [agent] Enforce the worklet bus voice limit on the audio thread during main-thread stalls** (2026-12-05).
  Scour audio_4 D11, ruled filed: Real: `synthVoices: 'worklet'` is documented (types.ts) to keep the bus pool and
  stealing as a node voice does, but the processor starts booked notes on its own clock and only the main-thread
  scheduler acquires pool slots, so during a stall the bus exceeds `voiceLimit` until the scheduler catches up and
  steals. Holding the limit on the audio thread means the voice processor (voiceMixer, protocol, the generated
  voiceProcessor.gen.ts) must enforce per-bus limits and both steal policies itself and reconcile with the main-thread
  pool. That changes which thread owns slot arbitration, which is bigger than a fix run. Closes when the scour
  defects' scenarios pass, with tests.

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

- **(P2) [maintainer] Design the UI and schema for a job queue** (2026-12-10). Long-running work (exports,
  renders, imports, batch ops) has no shared way to queue, report progress, cancel or retry. The logic
  presumably becomes a new package with no React in it (job record, states, progress, cancel, persistence
  through `storage`), so a player can run jobs without the panel; the queue panel lives apart in ui. Closes
  when a spec under `docs/superpowers/specs/` settles the schema and the panel's design.

- **(P3) [agent] labkit: more `useSyncExternalStore` calls with no server snapshot** (2026-12-09). Guided fix 500
  gave `labkit/chrome`'s theirs; still without one: `lab/LabZoom.tsx` (three calls), `lab/presentationMessages.ts`,
  `surface/useSurfaceTile.ts`.
- **(P3) [agent] labkit: `ToolbarRegion`'s roving through `Bar` can take over buttons inside a rendered control**
  (2026-12-09). `Bar` in ui has no prop to choose which buttons rove; the fix adds one (found beside guided fix 500).
- **(P3) [agent] routing: settings menus sort an actions leaf's rows with a sort of their own** (2026-12-08).
  `groupItems` in `packages/routing/src/menus/resolveMenu.ts` puts the keys an actions leaf's `order` names first, the
  same ordering `resolveOrder` in `packages/prefs/src/order.ts` owns (the preferences renderer calls it with `'end'`);
  they differ on duplicate keys. Routing depends only on `prefs-schema`, so one definition means moving `resolveOrder`
  down into it (found beside guided fix 413's D18).
- **(P3) [agent] labkit: an abandoned unstored `<Lab>` render leaks an `onLeave` listener** (2026-12-08).
  `openUnstoredLab` still runs in a `useState` initializer during render, and its record cache registers an `onLeave`
  listener that a render React throws away never removes (found beside guided fix 399's D4, which covered the stored
  path).
- **(P3) [agent] labkit: undoing a mark-scene edit recorded before a rescale restores old-scale poses** (2026-12-08).
  Guided fix 398's D9 and D12 record each mark scene's content box (`labkit:content`) and rescale its marks to it
  outside the undo history, so an undo or redo entry from before a resolution change still holds the old scale.
- **(P3) [agent] ui: `KeyDiagram` passes `inert` as a boolean, which React 18 drops** (2026-12-08). Guided fix 402's
  D25 fixed the same mistake elsewhere in ui; `packages/ui/src/components/Keycaps/KeyDiagram.tsx:124` still passes
  `inert: !up || undefined`, so the key stays focusable.
- **(P3) [agent] editing: a paint swap or reset is two writes to the `ToolOptionValues` store** (2026-12-07). Guided
  fix 358's D33 makes subscribers to active paints (`useActivePaints` included) hear a swap or reset once, but a
  subscriber to the store itself still hears two sets: neither that interface nor the prefs store has a batched write.
- **(P3) [agent] plot: a gitgraph cherry-pick naming a removed commit keeps a stale id** (2026-12-07). Guided fix 349's
  D1 keeps each pick on its commit across insert, remove, move, and kind changes, but a pick whose commit the edit
  removes keeps the old id, which can then name another commit (`docs/unruled.md`, D1).
- **(P3) [agent] ui: `fitRoom` divides by a zero client scale** (2026-12-07). In
  `packages/ui/src/components/FitLabel/fitRoom.ts`, `rect.width / clientScaleOf(el, rect).x` gives NaN for an element
  scaled to zero, the fault guided fix 345 fixed in routing's `useElementSize` (D24).
- **(P3) [agent] routing: clear biome's errors guided fix 345 found standing** (2026-12-07):
  `noComponentHookFactories` in routing's menu test files, and `useExhaustiveDependencies` at
  `packages/routing/src/contributions/useContributions.ts` lines 81 and 109.
- **(P3) [agent] ui: clear biome's errors in Segmented** (2026-12-07). `npx biome lint packages/ui/src/components/Segmented`
  reports errors predating guided fix 333: `noStaticElementInteractions` in `segmentedRow` and `segmentsAlong`,
  `noArrayIndexKey`, `useExhaustiveDependencies`, and `noVoidTypeReturn`.
- **(P3) [agent] ui: clear biome's `useExhaustiveDependencies` on `useTimelinePlayback`'s `[handle, raf]` effect**
  (2026-12-07). In `packages/ui/src/components/Transport/useTimelinePlayback.ts`, predating guided fix 332.
- **(P3) [agent] ui, gestures: one answer to whether an element holds fixed descendants** (2026-12-07).
  ui's `holdsPositioned` (`packages/ui/src/blockFrame.ts`) and gestures' `containsFixed` (`packages/gestures/src/fixedSeat.ts`)
  both decide it, found by guided fix 331. Closes when both callers use one definition.
- **(P3) [agent] ui: clear biome's errors in ShortcutSheet, SpanStrips, and Sequence's tests** (2026-12-06).
  `npx biome lint` reports errors predating guided fix 301: `useSemanticElements` and `noNoninteractiveTabindex` in
  `ShortcutSheet.tsx` and `SpanStrips.tsx`, and `noComponentHookFactories` in two older tests in `Sequence.test.tsx`.
  Closes when biome lints those files clean.

- **(P2) [maintainer] prefs: the store and the condition reader disagree on a `{ $by, $in }` value** (2026-12-06).
  Guided fix 295 (prefs-schema.kinds D1, D24) made the strict call, recorded in `docs/unruled.md` under "Audit scour
  fix 295": the condition reader takes `{ $by, $in }` as split by each stored scope's selector, except on an object,
  map, union, or app-defined leaf with no `scopes`. The prefs store still reads that shape as split on those leaves, so
  the two disagree there. Closes when the call is ruled and the store follows it.

- **(P3) [agent] ui: clear biome's errors in CommandPalette and ActionSettings** (2026-12-06). `npx biome lint`
  reports errors predating guided fix 292 at `CommandPalette.tsx:95` (a `ul` with role `listbox`),
  `CommandPalette.registry.test.tsx`, `ActionSettings.test.tsx:90/92`, and `useActionStates.test.tsx:24`. Closes when
  biome lints those files clean.

- **(P3) [agent] ui ToolbarDock: clear biome's errors in its source and tests** (2026-12-06). `npx biome lint` on
  `packages/ui/src/components/ToolbarDock/` reports 8 errors predating guided fix 290: `noArrayIndexKey` at
  `ToolbarDock.tsx:105`, and `noComponentHookFactories` in `ToolbarDock.float.test.tsx`, `ToolbarDock.test.tsx`, and
  `useDockDrag.test.tsx` (its `Nothing` helper). Closes when biome lints the folder clean.

- **(P3) [agent] Move and rotate end a run the way resize did before scour 277** (2026-12-06, found fixing scour 277
  `editing.actions.resize` D13, D31, and D35). Their release calls `snap.end()` unguarded before `closeRun` (D13: a
  throwing teardown leaves the preview installed); their release resample compares only coordinates, not modifiers
  (D31); move does not restore `ctx.current` when a frame is refused (D35), and rotate is unchecked for it. Closes when
  move and rotate get resize's fixes, each with a test.

- **(P3) [agent] Forge sends `rendered` from inside a frame callback, before the paint** (2026-12-06, found fixing
  scour 273 `forge.shell.tree` D22): `frame/storySession.tsx` and `frame/index/startIndex.tsx`, the same timing D22
  fixed in the shell's capture. Closes when both send it after the paint.

- **(P3) [agent] `SegmentedBar` keys its segments by `String(item.value)`** (2026-12-06, found fixing scour 255
  `ui.components.part9_2` D4), so two values that stringify alike collide. That key is also `data-segment` and the key
  of its measurements, so the fix reaches past the key; ItemList and CheckboxGroup now share `elementKeyFor`
  (`packages/ui/src/optionKey.ts`). Closes when duplicate-string values render as distinct segments, with a test.

- **(P3) [agent] `assignRef` drops what a callback ref returns** (2026-12-06, found fixing scour 254
  `ui.components.part7` D15). `packages/react/src/assignRef.ts` calls a React 19 callback ref and throws its cleanup
  away, so the ref's cleanup never runs. Scour 317 (`ui.components.part5_2` D2) added `attachRef` to
  `@weasel-js/react`, which keeps the cleanup, and moved ActionButton, ItemList, ReorderHandle, and Ruler onto it.
  Still on `assignRef`: core's DrawCanvas, SceneViewCanvas, SurfaceCanvas, WorkerSceneView, the scene canvas handle,
  and BareCanvas, and minimap's MinimapCanvas. Closes when those forward refs with `attachRef` and a forwarded callback
  ref's cleanup runs on detach.

- **(P3) [agent] loupe's `canvasPixelSource` reads a frame's `width` for its size** (2026-12-07, found fixing scour 324
  `labkit.loupe.sources`). labkit's lens sources now take a frame's intrinsic size (`drawCanvasLens`'s `sourceSize`,
  a per-axis scale in `lensSourceRect`); `@weasel-js/loupe`'s `canvasPixelSource` still reads `frame.width`, so the same
  wrong-size sampling may apply there. Closes when it reads the intrinsic size, with a test.

- **(P3) [agent] BarAlong measures its reorder without `about`** (2026-12-06, found fixing scour 317
  `ui.components.part5_2` D17). Its reorder calls `positionAt` with no `about`, so a pointer on a closed seam may jump
  rows the way D17's `ReorderLine.pointer` did before it took `about`. Closes when BarAlong passes `about` and a drag
  across a seam keeps its row, with a test.

- **(P3) [agent] `useClockLoop` counts an unreported target as on screen** (2026-12-06, found fixing scour 264
  `react.hooks` D6). `packages/clock/src/useClockLoop.ts` treats a target its IntersectionObserver hasn't reported on
  yet as seen, so it runs frames for an off-screen canvas until the first report. `useVisibleRaf` now judges such a
  target by its bounding rectangle against the viewport (`packages/react/src/visibleRafTarget.ts`). Closes when
  `useClockLoop` does the same, with a test of an off-screen target before its first report.

- **(P3) [agent] A checked Checkbox hides its focus ring in forced colors** (2026-12-06, found fixing scour 275
  `ui.components.part8_2` D26). `packages/ui/src/components/Checkbox/box.module.css` opts a checked box out of forced
  colors and leaves its focus outline transparent, so keyboard focus vanishes in Windows high contrast; Switch had the
  same fault (fixed in be3a4df632). Closes when a checked, focused Checkbox shows a system-color outline under
  forced colors, with a browser test.

- **(P3) [agent] `ui-input`'s typecheck fails in `selection.pbt.test.ts`** (2026-12-06, found fixing scour 285
  `ui.components.Slider.hooks`). `npx tsc --noEmit -p packages/ui-input` exits 2 with TS2322 at
  `packages/ui-input/src/selection.pbt.test.ts:44:95` and `:44:127`; nothing else in the package errors. Closes when
  that project typechecks clean.

- **(P3) [agent] Timeline draws and edits nested tracks as if every nested `rate` were 1** (2026-12-05). Scour
  ui.components.Timeline_2 D9, ruled filed. `buildLanes` (`packages/ui/src/components/Timeline/lanes.ts`) gives each row
  only an accumulated `offset`, so a nested `TimelineTrack` with `rate: 2` or a negative rate plays its keys elsewhere
  than the dope sheet draws them, snaps to, and drops a drag at. Replace `offset` with one mapping per row (`toRuler(t)`
  and `fromRuler(ms)`) built from each parent's `at` and `rate`, a negative rate playing from the nested end; lane
  drawing, drag conversion, mark labels, `snapTimesOf`, and `row.end` all read it. Done when a key at local 200 ms under
  `at: 100, rate: 2` draws, snaps, and drags at 200 ms on the ruler. Scour ui.components.Timeline_3 D6 and
  Timeline_1 D5 (ruled filed 2026-12-06) are the same cause; Timeline_1 D4 widens it: the row's mapping also yields
  the nested bar's parent-time span, honoring loop count, remap length, and a parent-time window, so a 1,000 ms child
  at 200 ms with rate 2 draws its bar to 700 ms.
- **(P3) [agent] A titlebar's centered title is centered in the leftover space, not on its strip** (ruled 2026-12-06).
  `titlebar.module.css` applies `--wzl-titlebar-align` as `justify-content` on `.mid`, the flex item between `leading`
  and `actions`, so in Platinum a trailing Close action with no leading control pushes the title left by half the
  action's width and gap, though the hook's description says the alignment is along the strip. Deferred because
  centering on the strip means wrapping each side's controls in a group that grows equally only when the title is
  centered, and the CSS cannot switch on the token's keyword without a style query or a new theme hook (for example a
  centered flag beside `titlebar-align`). Closes when a centered titlebar keeps its title at the strip's center with an
  action on one side only, while space allows, and a start-aligned one is unchanged, with a story or test beside
  `titlebar.tsx`. Scour defect ui.components.MotifFrame_2 D22.

- **(P3) [agent] ItemList's DOM measure ignores cuts, group heads, and `axis`** (ruled 2026-12-06).
  `domItemList.measure` (`packages/ui/src/components/ItemList/domItemList.tsx`) measures through `measureRowList`
  (`packages/ui-logic/src/rowList.ts`), which knows only a column of rows, so a list drawn with `cuts`, `renderGroup`,
  or `axis="x"` overflows or misreports the box `measure` gave it. Needs the measure contract the HUD list shares
  extended: `RowListFace` gains cut bars, group heads (sized by a `slotWidth`-style callback, since a React node cannot
  be measured), and an axis; ideally it lands with the HUD list's cuts. Until then `measure` should warn when given
  `cuts`, `renderGroup`, or `axis="x"`. Scour defects ui.components.ItemList D9 and D10. Closes when `measure` and
  `draw` agree for a list with cuts, heads, and either axis, tested in `measure.browser.test.tsx`.

- **(P3) [agent] ItemList's cut bars and group heads sit outside its ARIA structure** (ruled 2026-12-06).
  `useListCuts` (`packages/ui/src/components/ItemList/listCuts.tsx`) puts each `CutBar` (a focusable `separator`) and
  `renderGroup` head directly in the `grid`, `listbox`, or `list` container, none of which may own them, so grid or
  listbox navigation in a screen reader has no place for a focusable cut. Each mode needs its own valid shape (a bar
  inside a `row` and `gridcell`, or groups as `role="group"` labeled by `cutLabel`), and nesting rows changes the flat
  sibling DOM that reorder, row navigation, and the cut drag rely on. Scour defect ui.components.ItemList D27. Closes
  when every mode with cuts passes an axe check with a focused bar still moving by key.

- **(P3) [agent] A pill Badge inside an underlined link shows the link's underline** (ruled 2026-12-06). Pills are
  `display: inline` so they wrap with `box-decoration-break: slice`, and CSS gives a descendant no way to cancel an
  ancestor's propagated underline, so the comment in `packages/ui/src/components/Badge/Badge.module.css` promising that
  a badge inside a link suppresses the underline holds for the inline-flex shapes but not for `pill` or `plain`. The
  only fix is an atomic box for a pill in that context (inline-block), which drops its wrapping there: a trade to
  decide. Scour defect ui.components.Badge_1 D5. Closes when that trade is decided and the comment says what holds, with
  a browser test of a pill inside an underlined link.

- **(P3) [agent] Hosts given as a `RefObject` attach once: an element swapped or mounted later behind the same ref gets
  no input** (2026-12-05). Scour labkit.loupe.lite D9, D15, ruled filed: routing's `useGestureDispatcher` attaches once
  per ref object (its effect keys on the ref), and labkit's `HostActions` and `LiteLoupe` read `hostRef.current` the
  same way, so a host mounted or swapped later behind the ref never takes input or hover. The fix spans routing and
  every ref-taking host. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] Layouts read children's places against the resized pitch: give strategies the container's bounds from
  before a resize** (2026-12-05). Scour guides.layout_2 D15, D16, ruled filed: a strategy gets only the new bounds, so
  `slots`' order and `tileGrid`'s `childPoses` read old poses at the new pitch, and shrinking a two-column grid swaps
  its children (`docs/unruled.md`, audit round forty-nine, notes it as a consequence, not a ruling). Core's layout pass
  (`layoutPass.ts`) hands strategies the pre-resize bounds on `LayoutContainer`, and `slots`, `sequence` and
  `tileGrid` order children against them. Spans core and guides. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] A per-container strategy cannot leave out `arrive` or `depart`** (2026-12-06). Scour guides.layout_1
  D4, ruled filed. `createPerContainerStrategy` (packages/guides/src/layout/perContainer.ts) defines both on its one
  value, so a replacement in a container whose built strategy has only `fit` is fitted twice (staying children first,
  then everyone) where the unwrapped strategy is fitted once, and a fit that sizes the container sees and applies an
  intermediate shrink. The layout pass reads `layout.depart`/`layout.arrive` before it knows the container, and
  `depart` cannot see the joins, so fixing it needs core's `LayoutStrategy` to let a hook decline per call (say,
  return `undefined` to fall through to `fit`) in packages/core/src/layout/types.ts and layoutPass.ts. Deferred: a
  change to a published core interface.

- **(P3) [agent] A per-container strategy shared between scenes shares state by container id** (2026-12-06). Scour
  guides.layout_1 D14, ruled filed. `createPerContainerStrategy` (packages/guides/src/layout/perContainer.ts) caches
  what its factory built by `container.id`, which is unique only within a scene, so two scenes that declare one
  strategy value and each have a container `tray` get one built strategy, with the first scene's settings and cache.
  Fixing it needs core to hand a strategy the scene's identity (a field on `LayoutContainer` set by layoutPass.ts and
  editing's dropPass.ts) so the cache keys by scene and id. Deferred: a new field on a published core type; until then
  the doc should say one value serves one scene.

- **(P3) [agent] A full 1×1 grow grid finds no target when its only resident is dropped back with an outside child**
  (2026-12-05). Found reading `c31eb8ef8c` ("hand a layout strategy every member of a drop in one call") during scour
  triage, not run: `tileDropOf` counts only outside members as needing extra cells (the `short` line in
  `packages/guides/src/layout/strategies/tileDrop.ts`), but the dragged resident needs a cell too, so none is left for
  it. Count every dropped member that needs a cell. Closes with a test of that drop.

- **(P3) [agent] Headless measures lay parts out left to right whatever the DOM's direction** (2026-12-05). Scour
  ui.components.Button D19 and ui-logic D6, ruled filed: Real, but not Button's alone: every headless measure in `@weasel-js/ui-logic`
  lays parts out left to right, and `MeasureEnv` carries no direction (only `family?()` reads the DOM). The fix is an
  optional `direction?()` on `MeasureEnv`, read from computed style by `createDomMeasureEnv`, honored by each measure
  that returns part rects (Button, ItemList and the rest), which is a cross-component change. Closes when the scour
  defects' scenarios pass, with tests.

- **(P3) [agent] Stale replay: keep skip state and node identity durable across history save/restore and coalescing**
  (2026-12-05). Scour core.core.scene.part3_2 D20, D23, D24, ruled filed: Real: `staleReplay`'s skip state lives in a
  `WeakMap` keyed by payload object, so it is lost when history is serialized and restored, and is missed when
  coalesced moves carry different base and forward payloads; redo then applies a move whose undo was skipped. Fixing
  it needs the skip state carried in the history engine's serialized form and restore/walk (packages/history) as well
  as core's op table, the same redesign D23 and D24 need. One entry for all three. Closes when the scour defects'
  scenarios pass, with tests.

- **(P3) [human] When a HUD contribution detaches, should the presses its window holds open be canceled?**
  `createOpenPresses().watch`'s unwatch (`packages/hud/src/openPresses.ts`) clears a release's queued sweep and
  sends nothing, and `openPresses.test.ts` "unwatching drops a sweep its release had queued" holds that on purpose
  (c8c694973d). Scour hud D15 asks the opposite: a long-pressed stepper chip whose release sweep is pending when the
  contribution re-attaches (a theme change re-memos `useHudContribution`) stays lit and keeps repeating, since the
  HUD outlives the attachment. Closes when unwatch's doc says which, with a test.

- **(P3) [agent] `useFitScope`'s `settleSpent` checks the scope's own step, not the shown one** (2026-12-05). Scour
  ui.components.part3 D2 (fixed in guided fix 219) made `--fit-natural` measure only when the shown step, outer scope
  included, is 0; `settleSpent` (`packages/ui/src/components/FitLabel/useFitScope.ts`) still decides the labels are at
  their last forms from the scope's own step, so a nested scope whose outer scope has stepped may settle early. Not
  reproduced. Closes when `settleSpent` reads the shown step, with a nested-scope test, or a test showing it can't.

- **(P3) [agent] FitLabel's `useCommittedElement` and `Bar/useBarOverflow.ts` write one pattern twice** (2026-12-05).
  Guided fix 219 added `useCommittedElement` in `packages/ui/src/components/FitLabel/FitLabel.tsx` to follow a new
  element rendered under the same ref; `useBarOverflow.ts` does the same inline. Closes when both use one hook.

- **(P3) [agent] `PlotDataPanel` can't unset an optional color or boolean field** (ruled 2026-11-28).
  `valueControl` (`packages/ui-canvas/src/components/PlotDataPanel/valueControl.ts`) clears a number or enum through
  `onClear`; `@weasel-js/ui`'s color and boolean controls have no unset state. The color swatch gets the same clear
  button, and the boolean becomes a three-state checkbox whose indeterminate state is unset. Closes when both write
  `undefined` back for an optional field, with tests beside `valueControl`.

- **(P3) [agent] A plot drag's preview can't show a mark its proposed spec adds** (2026-12-04). `plot.editValue`
  (`packages/plot/src/editing/dragAction.ts`) previews through `OngoingHandle`'s `previewIds`, which name nodes
  already in the scene, so a tick label the dragged value's new axis range adds appears only at commit; a mark the
  spec drops is shown painting nothing. Needs a preview surface in core for nodes a gesture would add. Scour defect
  plot.editing D4. Closes when a drag that adds a tick label shows it mid-drag, with a test in `dragAction.test.ts`.

- **(P3) [agent] Five plot compilers spread an unbounded mark list into one `push`** (2026-12-06). sankey, xychart,
  gitgraph, timeline, and packet in `packages/plot/src/` call `marks.push(...list)`, which throws a `RangeError` past
  the engine's argument limit (about 500k under vitest). Gantt's compiler had the same mistake (scour plot.part1_2
  D21, fixed in scour fix 228 by appending in a loop). Closes when each appends without a spread, with a test that
  compiles a chart past the limit.

- **(P3) [agent] Plot drag previews recompile with a new auto domain while the pointer maps through the press-time
  axis** (ruled 2026-12-05). `ganttEditor.drag` compiles once at press, but `dragAction`'s `redraw` recompiles each
  proposal with its own auto domain, so a lone gantt task's bar never moves and a task dragged past the domain's end
  squashes the rest. Needs the editor protocol to carry the preview's frame (a domain held from the press and widened
  on release, or a proposal that recompiles the scale it maps through): `PlotEditor.drag`, `dragAction`, and every
  chart kind with an auto domain, xychart's value axis too. Scour defect plot.part1_2 D24. Closes when a lone gantt
  task's bar follows the pointer mid-drag, with a test in `dragAction.test.ts`.

- **(P3) [agent] A `CurveEditor` key dragged back to the pixel it was pressed on commits a value it never had**
  (2026-11-27). In a `Timeline`'s graph mode, a key at value 0 pressed, dragged away and returned to its press point
  commits value `-1.5e-16`: the drag reads its value back from the pointer's y through the plot's scale, so the
  round trip misses, and `onLayerCommit`'s `deepEqual` sees an edit. Found writing `Lane.test.tsx`'s offset-row snap
  test. Closes when a key returned to its press point commits nothing, with a test in `createKeyframeLayer.test.tsx`.

- **(P3) [agent] Check whether a `Timeline` graph lane's curve marks draw over its label column** (2026-12-06).
  Unverified: scour fix 234 (`ui.components.Timeline_2` D13) widened the track's clip margin so edge keys and focus
  rings show whole; in graph mode the curve editor's marks just outside the window may now paint over the label
  column. Closes with a browser test in `Timeline.browser.test.tsx` that either shows they don't, or a fix.

- **(P3) [agent] A `Slider` drag that returns to its start ends with neither commit nor cancel** (2026-12-06). In
  `packages/ui/src/components/Slider/useThumbDrags.ts`, `finish()` sends nothing for a drag that previewed and came
  back, so a caller that opened an action on the first preview (`useActionEdit`) never closes it. InlineRange had the
  same gap (scour fix 237 D1, `f8a3b150e3`: preview the start and call cancel). Closes with the same, and a test.

- **(P1.5) [agent] Two lens implementations each aim their own way** (2026-11-22). labkit's lab lens
  (`packages/labkit/src/loupe/lens/`) is a scene of nodes, a body, a reticle and a leader, with `LensAim` `pinned |
  follow | glass`; hud's `createLoupe` is a HUD window whose aim, follow or pinned, lives in `@weasel-js/loupe`'s
  model. The reticle, the leader and the aim modes are written twice. Closes when both lenses take their aim, its
  modes and its reticle from one implementation.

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

- **(P3) [agent] A lab reloads under you on every edit vite can't hot-swap.** An edit to an instrument file
  (which exports more than components, so React can't refresh it) makes vite send `full-reload`, and the trial's
  clock and view reset mid-look. Wanted: a `@weasel-js/labkit/vite` plugin that wraps the client environment's
  `hot.send` to turn `full-reload` into a custom `lab:stale` event, leaving CSS and component hot updates alone,
  and `<Lab>` in dev showing one sticky toast (fixed `id`) reading "New version available" with a **Reload**
  button. `ToastOptions` has no action today, so it needs a public `action: { label, onPress }`. A server restart
  still reloads: vite's client calls `location.reload()` after reconnecting, with no hook to stop it (2026-12-01).
  Closes when an edit to an instrument file in a lab shows the toast and the page stays put until Reload.

- **(P2) [maintainer] labkit's `DragDropCapability.pickUp` is declared and never called.** Its doc promises
  dragging an existing item back out of the canvas, but nothing in labkit reads it, and its `HitResult` argument
  has no producer: a trial's canvas dispatcher (`CameraInput`) mounts no `affordanceAt` or `classifyTarget`, so
  nothing hit-tests the instrument's items. Wiring it means passing a world point (or a real hit-test) instead,
  claiming the press through an affordance so the pick-up outranks the trial's pan (registration order between
  them is not stable), carrying the item with the palette's ghost and `onDragOver` feedback, and recording the
  pick-up and its drop as one undo step; removing it is a breaking change (round 50 audit, 2026-11-20). A trial warns in development when an
  instrument declares it (round 74). Closes
  when a declared `pickUp` starts a drag from the canvas, or the option and `HitResult` are gone.

- **(P3) [agent] A guide placed on a `<TrialSceneCanvas>` cuts the scene's saved undo at reload.** The rulers commit
  `createAddGuideOp` and its siblings onto the scene's history, and those ops have no `name`, so `History.serialize`
  keeps only the entries after the last of them (`packages/history/src/serialized.ts`, `snapshot`); labkit saves that
  history with the trial. A labkit `canvas` names its guide steps `TRIAL_GUIDES_OP` and leaves them out instead. Needs
  either a history notion of an op a snapshot skips rather than cuts at, or named guide ops a scene rebuilds as no-ops
  (filed 2026-11-22). Closes when a reload after placing a guide keeps the scene's earlier undo steps.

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

- **(P3) [agent] A HUD menu taller than its canvas cannot reach its lower rows** (2026-12-06). Scour hud.menu_1 D11,
  ruled filed. `placePanels` (packages/hud/src/menu/placePanels.ts) shifts a panel up to the canvas top but never
  shortens it, and the widget claims the wheel without handling it, so rows below the canvas edge are unreachable.
  Give each panel a viewport no taller than the canvas with a scroll offset: wheel scrolls it, moving the highlight
  scrolls it into view, `panelCommands` clips and offsets the rows and draws an indicator at a cut edge, and `rowAt`,
  `chipAt`, and submenu placement read the offset. Deferred because it touches placement, drawing, hit testing, and
  key handling together. Closes when the 12-swatch color picker on a 240 px canvas reaches its Hex row by wheel and by
  arrow keys.

- **(P3) [agent] HUD text rows move the caret logically, not visually, in right-to-left text** (2026-12-06). Scour
  hud.menu_2 D10, ruled filed. `editKey`/`moveFor` (packages/hud/src/menu/textEdit.ts) step by logical cluster, so in
  Hebrew or Arabic text ArrowLeft moves the caret visibly right, unlike macOS, whose Ctrl edits the HUD already copies
  and whose arrows move visually. Fixing it means handing key edits the `TypedLine` from valueRows.ts so arrows can
  step by x, and deciding what word steps, Home and End, and a caret at a direction boundary do. Deferred: it reshapes
  the edit API, not one function.

- **(P3) [agent] The HUD measures text without font fallback or shaping** (2026-12-06). Scour hud.menu_2 D16 and D17,
  ruled filed. `textWidth` (packages/hud/src/menu/textWidth.ts, exported from @weasel-js/hud) sums the primary face's
  advances and kerning and guesses 0.55 em for any code point the face lacks, and applies no shaping, while the text
  renderer draws missing glyphs from fallback faces and lays out shaped clusters (ligatures, Arabic joining). So HUD
  carets, selections, click targets, and measured columns drift from the drawn text for emoji, fallback scripts, and
  shaped text. The fix is to measure through the same layout the text command uses (font fallback and the registered
  shaper), which changes a public export the menu, loupe, and measure environment share and its cost per call.
  Deferred for that design.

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

- **(P3) [agent] The HUD's list widget draws no cuts.** `ItemList` splits its rows into groups with cuts (bars a
  drag or a key moves, model in `packages/ui-logic/src/cuts.ts`); `packages/hud/src/widgets/list/` lays its rows
  out through `measureRowList` and has no bar between them. Left for later when the DOM control was built
  (2026-11-30). Closes when the HUD list takes `cuts` and draws, drags and keys them from the same model.

- **(P3) [agent] A labkit config alias at its target's own path hides the target from reset and Auto** (2026-12-06).
  `createLabConfigSource`'s `rootOf` (`packages/labkit/src/controls/labSource.ts`) looks a path up in the alias's
  schema first, as prefs' sources did before scour fix 225 (prefs_2 D29) gave them `sourceRootAt` in
  `packages/prefs/src/sources/policy.ts`. Needs `sourceRootAt` exported from `@weasel-js/prefs` and used here. Closes
  when an alias sharing its target's path leaves the target's reset and Auto working, with a test beside `labSource`.

- **(P3) [agent] Replaying a mix clock whose history does not reach its opening starts partway** (2026-12-06). Scour
  labkit.clock_1 D15, ruled filed. `transportControl.play` (packages/labkit/src/clock/transportControl.ts) resets a
  played-out seekable clock and seeks to 0, but `seekTransport` (packages/clock/src/clock.ts) stops at the history's
  horizon, so a 10 s mix with `keep: 1000` replays from 9 s. A reset that cannot reach its opening through history
  should rebuild the mix from the spec's factory on a fresh transport. Deferred to land with the decision on how a
  clock reopens its mix (the entries 'How should a clock learn that its mix changed?' and 'ClockFrames over a clock
  that is not seekable replays the run from 0'). Closes when that replay starts at 0.

- **(P3) [agent] A HeldClock held at a pass boundary shows the next pass's start on a clock that is not seekable**
  (2026-12-06). Scour labkit.clock_1 D17, ruled filed. A seekable clock is placed with `seek(at, 'end')` and shows
  pass 0 at phase 1; a non-seekable one runs there with `runTo` and lands at pass 1, phase 0, because only `seek`,
  `placeIn`, and `reset` set `run.edge` (packages/clock/src/clock.ts, run.ts). Deferred because it needs a published
  clock API for a run that stops on a pass's end (a `line` argument to a stepped stop, or a paused clock's edge), not
  a labkit change. Closes when `ClockFrames` shows the same frame at each pass boundary for a seekable and a
  forward-only clock.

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
  no layer id on a shape, and `exportDocumentSvg` (`packages/svg/src/documentSvg.ts`) leaves out everything on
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
- **(P3) [agent] theme: an Auto alias shows a stale value when its target's CSS outgrows the alias's leaf** (2026-12-06, scour `theme.prefs` D22). `themePrefsValues` (`packages/theme/src/prefs/pins.ts`) skips a value its leaf cannot hold, so a dimension alias built as a px number keeps showing `8` after the token it follows is set to `calc(1rem + 2px)`, while the preview uses the calc. The leaf kind comes from the base theme (`tokenLeafKind`). Needs the form to rebuild that row's leaf as text, or a leaf holding a number or CSS text. Closes when such an alias shows the CSS it resolves to.
- **(P3) [agent] `useNearViewport` misses a clipped element moved by layout** (2026-12-06). `observeNear` (`packages/react/src/useNearViewport.ts`) rechecks an element its tile clips away only on scroll and window resize, so a sibling growing above the tile can push it out of the margin with `near` left true, and the content stays mounted. Scour react.hooks D5. Needs a signal for a layout move that stays cheap across many tiles: `watchElementMove` while clipped, a ResizeObserver on the clipping ancestor, or a slow recheck. Closes when the scour scenario turns `near` false, with a browser test.
- **(P3) [agent] An instrument's per-trial registry cannot tell two mounted Labs of one stored lab apart.** `calibrationInstrument` keys its picture refs by trial id (`packages/labkit/src/annotations/calibration/trialPictures.ts`), and `annotations.targets` is handed no mount identity, so two Labs over the same stored lab share each trial's ref and the first to unmount releases it for both (scour labkit.annotations.calibration D13, 2026-12-06). Wants a per-Lab scope an instrument can key mounted state by, handed to both `render` and `targets`. Closes when two Labs of one stored lab each score against their own picture and unmounting one leaves the other's intact.

## forge

`@weasel-js/forge` is the component workshop built on labkit: each story renders
in the workshop page as a lab trial with controls. A story that sets `isolate`
renders in an iframe ("frame") instead; that path is frozen, kept for as long
as any story needs it, and `check:forge-isolate` holds the count. It is the
only story runner in the repo.

- **(P3) [agent] forge story capture: carry web components' open shadow content into the exported picture**
  (2026-12-05). Scour forge.shell.part2_2 D37, ruled filed: Real: `cloneNode` and `XMLSerializer` carry no shadow
  root, and the SVG base is parsed as XML, where declarative shadow DOM does not exist, so no serialization of the
  shadow tree survives; carrying it means flattening each open shadow root into light DOM (resolving slots and
  restating its scoped styles), a capture redesign beyond a fix run. Closes when the scour defects' scenarios pass,
  with tests.

- **(P3) [agent] forge: clear biome's `noVoidTypeReturn` errors in `freeNames.ts`** (2026-12-06). `npx biome lint`
  on `packages/forge/src/**/freeNames.ts` reports `noVoidTypeReturn` at many lines, predating guided fix 287; ci.yml
  runs no biome on forge, so nothing catches it. Closes when biome lints the file clean.

- **(P3) [agent] A story frame's ready report can be dropped when it beats the workshop to an edit** (2026-12-05).
  Guided fix 221 (scour forge.shell.info D23) has the story registry (`packages/forge/src/shell/useStoryRegistry.ts`)
  drop a ready report on a reload of its entry. An isolated story's frame reloads itself on an edit, so if its new
  ready report arrives before the workshop processes the same edit, the registry drops it and the schema stays
  provisional until the next ready. Inferred from the code, not seen in a browser. Closes when a browser test edits an
  isolated story and its schema settles, or the registry keys reports by load so order can't matter.

- **(P3) [agent] forge's `hostConditions.ts` copies `@weasel-js/font`'s `cssString`** (2026-12-05). Guided fix 221
  (D12) escapes quotes, backslashes and line breaks in a host id with a copy, since forge doesn't depend on font.
  Closes when both import one escape from a package each already depends on.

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

- **(P2) [agent] ui: `Properties/rowHelp.browser.test.tsx` flakes on a tooltip left open** (2026-12-09). "Tab
  crosses a described row in one stop…" failed guided fix 538's verify (commit 987954447e, which touched only
  `Dialog.module.css`): after Escape on the Title row, the Author row's tooltip ("Who made it.") was still in the
  document where the test expects none. The same commit passed it three times running on the fleet. The tooltip for
  a row Tab has left sometimes outlives the move, under load.
- **(P2) [agent] labkit: `LabLightbox.browser.test.tsx`'s expanded-marks test flakes on an accent pixel** (2026-12-08).
  On teitou, "an expanded trial keeps its marks over it and takes new ones" read `67,56,202` (the kit accent) 2px
  inside the expanded pane's edge where it expects the pane's flat blue, failing guided fix 406's verify, which
  touched no labkit code; the same commit passed it three times running on studio. Something accent-colored (a seam's
  hover bar, a focus ring) sometimes lies over the pane's edge.
- **(P2) [agent] labkit: `LabLightbox.browser.test.tsx` reads a mark's pixel color flakily** (2026-12-06). "an
  expanded trial keeps its marks over it and takes new ones" failed once in guided fix 294's gate (`expected
  '67,56,202' to be '0,0,255'`), then passed on the same tree in the capstone retest and on `main`; the batch
  touched no labkit code. It failed the same way, same pixel, in audit round 331's `ui.overlays-b1` check (342
  browser files at once, 2026-12-07), again touching no labkit code, and passed alone on the fleet at 851 ms. Its
  read already retries for 5 s, so the margin stays `67,56,202` for 5 s under load: a stale frame, not a read
  that comes early. Closes when the cause is found and the test passes repeatedly under load.

- **(P3) [maintainer] Ten published packages have no badge on the site's Releases chips:** `export`, `lottie`,
  `paint-kinds`, `prefs-editor`, `prefs-schema`, `replay`, `scale`, `text-tools`, `tiles`, and `ui-canvas`. `PACKAGE_ICONS`
  (`apps/site/releaseIcons.ts`) has no entry for them, so their chips draw no glyph; the badges are drawn in
  `apps/site/icons/packages.mjs` and need the maintainer's sketch first. `releaseIcons.test.ts` holds the list
  and fails on a new package without one. Closes when every one has one.

- **(P3) [waiting] `SegmentsArcView`'s arc test missed by 3.5 px in one full fleet run.** "segments sit on the
  arc, edge to edge, and the well runs one rim past the first and last"
  (`packages/ui/src/components/Segmented/lab/SegmentsArcView.browser.test.tsx`) read 54.49 against 51
  ± 0.5 in a full run on teitou on 2026-10-24 (at the features-to-domains rename, which touches no segmented-bar code),
  then passed 3 of 3 alone on the same node and tree (job e82589ab). Seen once; a measurement taken
  before a face or a layout settles is the first thing to look for.
  Closes when it fails again, which makes it a fix, or on 2026-11-30 with no second sighting, delete it.

- **(P3) [waiting] `offsetPath`'s round-join property timed out in one full fleet run.** "grows a convex polygon
  with round joins by its perimeter times the distance and the disc, everywhere at the distance"
  (`packages/stroke/src/offsetPath.pbt.test.ts`) hit vitest's 6,000 ms timeout twice, after 13.1 s on its retry, in
  batch 2026-11-22's run on 2026-11-22, which changed nothing in `packages/stroke`. Alone on msb-uai it took 1.1 s
  (job a4098798). Seen once. Closes when it times out again, which makes it a fix (cap its runs or shrink its
  inputs), or on 2026-12-06 with no second sighting, delete it.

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

- **(P3) [agent] `npm pack` dies with SIGABRT and no output on the fleet's postbuild.** A
  `test:fleet:postbuild` run of d9f7bb7ba's predecessor 570d272b7 on 2026-10-24 failed
  `test:smoke:consumer` at `scripts/smoke-consumer-bundle.mjs:271` with `signal: 'SIGABRT'` and empty
  stdout and stderr; a rerun of the same commit passed every step. Seen again 2026-12-03 in
  `check:manifests` (`scripts/check-publish-manifests.mjs:50`, `npm pack --dry-run --json`) on node 24.22.3 at
  `batch/2026-12-03-scour169`, step 13 of 17 though step 6 had run it clean; the gate on the same tree passed
  next. Two steps that both shell out to `npm pack` is the lead: find what aborts it (concurrent packs sharing npm's
  cache, a node 24 abort), or retry it once with the signal named.

---

## Text & fonts

- **(P3) [agent] The edit overlay can't show a small-caps character the canvas expands differently** (ruled
  2026-12-06). The overlay keeps one DOM character per source character (`packages/text-dom/src/overlayBreaks.ts`),
  so `ẞ` under `lowercase` shows as one capital where the canvas draws small-cap `SS`, and `ß` or `ﬁ` under
  `capitalize` shows as two small capitals where the canvas draws a full capital and a small one
  (`overlaySmallCaps.ts`). Needs a stand-in that shows text other than its source. Scour defects text-dom_3 D6 and
  D16. Closes when both cases open in the overlay looking as the canvas draws them, with tests beside
  `overlaySmallCaps`.

- **(P3) [agent] A variable font's named instance kerns and embeds as its default instance.** The default outline
  parser draws a named instance at its `fvar` coordinates (ruled 2026-12-02, scour defect font.outline.parser D3), its
  outlines through opentype.js's `gvar`/`CFF2` support and its advances through `HVAR`. Three parts stay at the
  default instance: GPOS kerning (`gposPairKerning` reads no variation store), advances in a font with no `HVAR`
  (opentype.js reads no phantom points), and the vertical metrics (`MVAR`). The face offers no `embedding`, so a PDF
  draws an instance's text as outlines; embedding it needs the font instanced to its coordinates first.
  `packages/font/src/outline/opentypeParser.ts`.

## Scale

- **(P3) [agent] core: clear biome's `noAssignInExpressions` errors in canvas** (2026-12-06). `npx biome lint`
  reports a `??=` inside an expression, predating guided fix 300, at `packages/core/src/canvas/derivedPath.ts:238` and
  `canvas/scenePickSource.ts` lines 67 and 169. Closes when biome lints both files clean.

Arcs toward scenes far larger than a screen (2026-11-19, from comparing pezlie's wall, which pans a
1.1M-cell corpus at 60 fps). Render-time visibility landed on 2026-11-19, and level of detail, tile
pyramids and streaming on 2026-11-21 (`docs/concepts.md`, "Visibility index" and the sections after it);
these entries are what is left of them.

- **(P3) [agent] Level of detail past `kit:text` and the point pick.** The rung choice, `node.lod`,
  `collapseBelowPx`, `kit:text`'s rungs and the point pick landed on 2026-11-21 (`docs/concepts.md`, "Level
  of detail"). Left: diagram containers' ladder (`none 0`, `box 4`, `header 24` reusing the `collapsed: true`
  painter without writing it, `full 80`); the plot root's `aggregate` rung, binning marks in its scales'
  frame at a power-of-two bin size, its cache bounded per view; kernel3d's `pixelsPerUnitAt` (focal length
  over the box's nearest depth, the camera's scale when orthographic) and a 3D consumer; a `fadeMs`
  crossfade between rungs; the marquee, lasso and snapping reading the asking view's `LodState` (it reaches
  only the point pick today: a region query takes no view state); `<SceneViewCanvas>` and the worker view
  holding a `LodState` of their own (both pick statelessly now), the worker posting the ids whose rung
  enters or leaves a skipping one. Closes when each of those has shipped with a test.
- **(P3) [agent] Tiled layers in detached and worker views.** Tile pyramids landed on 2026-11-21
  (`docs/concepts.md`, "Tiled layers"): `<SceneCanvas tiles>`, `RenderLayer.tiles` and the page-painted
  layers of a worker canvas. Left: `<SceneViewCanvas tiles>` (it paints through `sceneViewFrame`, not
  `drawLayers`); the render worker's scene layers, which bake there through the worker's renderer; a
  parallax layer tiled through its plane's view; a whole-view crossfade when the shown level changes
  (each tile fades in on its own now). Closes when each has shipped with a test.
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

- **(P3) [agent] `tilePreviewSvg` writes a negative or infinite width for such a tile size** (2026-12-07). Found by
  guided fix 377 on renderer.patterns, outside its area: `packages/paint-kinds/src/tileSvg.ts` passes the tile size
  straight into the preview's `width`, where the renderer's tile now guards it. Closes when the preview clamps or
  refuses a non-finite or non-positive size the way the renderer does, with a test.

- **(P2) [agent] A pass drawn into a mipmapped color target leaves its levels past 0 stale** (2026-12-07). Found
  by guided fix 376 on renderer.gpu.webgpu.resources: on both backends only a resolve (that run's D5) drops the
  stale levels; drawing a pass into a target whose color is mipmapped does not, so sampling it minified reads the
  previous frame. Closes when a draw into a mipmapped target marks its upper levels stale on WebGPU and WebGL, with a
  browser test sampling a minified level after a second draw.

- **(P3) [agent] WebGL's render target `bytes` ignores mip levels** (2026-12-07). Found by guided fix 376: WebGPU's
  counts them since that run's D16, so the two backends' memory figures differ for a mipmapped target. Closes when
  WebGL's `bytes` counts every level and a test pins both backends equal.

- **(P3) [agent] PDF applies an image's opacity after a color matrix, the renderer before it** (2026-12-09). Found by
  guided fix 432 (pdf.fonts D11 moved gradient stops' opacity before the matrix): image, sprite and texture opacity
  under a color matrix still apply after it, while the renderer's image path puts group alpha into the tint first.
  Matching means one image XObject per opacity, a design question. Closes when PDF and the renderer agree on a
  translucent image under a color matrix, with a test.

- **(P3) [agent] A PDF command dropped for a non-finite number leaves its finished objects in the file** (2026-12-06).
  Scour pdf_1 D16, ruled filed. A command the writer drops for a non-finite number rolls back its content operators
  and nulls only the objects it allocated but never wrote, so a completed shading, image, or pattern object and its
  page resource name stay in the file unused (a rejected path with a conic fill keeps its shading's data). Real but
  low severity, since only paths rejected for non-finite input pay it. Deferred because a true rollback has to span
  the object table, the page's resource registry, and the image memo in images.ts, which hands a cached object to
  later commands, so nulling written objects would break later references; it needs a transactional mark/rollback
  across all three.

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

- **(P2) [agent] labkit: clear `npm run lint -w @weasel-js/labkit`, red on `main`** (2026-12-10).
  `biome check .` in `packages/labkit` reports 187 errors (biome 2.6.8), 181 of them `noNonNullAssertion`, mostly in
  tests (`src/clock/TrialTransport.test.tsx`, `src/config/over.test.tsx`, `src/controls/DraftDialogRow.test.tsx`, …)
  and a few in source (`src/config/fromPrefs.ts:99`). The gate's `scripts/ci-checks.gate.ts` runs it, so every landing
  sets it aside as a failure `main` already has. 28fb174999 cleared `src/clock/snapshotClock.test.tsx` with a throwing
  helper. Closes when that lint exits 0.
- **(P3) [agent] svg, paint: take only a whole positive `WEASEL_PBT_RUNS` in their property tests** (2026-12-08).
  An overflowed count such as `1e309` reads as Infinity, making the run count and its timeout infinite. Guided fix 416
  fixed it in quantity (b7680f8eac, `packages/quantity/src/pbt.fixture.ts`); the same read is in
  `packages/svg/src/pbt.fixture.ts`, `packages/paint/src/pbt.fixture.ts`, and their `*.pbt.test.ts` files. Closes when
  `grep -rn WEASEL_PBT_RUNS packages` finds no read that takes a non-integer or non-finite count.
- **(P3) [agent] svg: clear biome's errors in textModes and fromKit.trim's test** (2026-12-07).
  `npx biome lint` reports errors predating guided fix 328: `noControlCharactersInRegex` five times at
  `packages/svg/src/textModes.ts:152` (6606d909f3), and `useIterableCallbackReturn` at
  `packages/svg/src/fromKit.trim.test.ts:195` (860223b209). Closes when biome lints both files clean.
- **(P3) [design] Split `@weasel-js/plot`'s authoring half (`PlotView`, editing integrations, structure setters) from
  its compiler entry, so a player installs neither editing nor text-tools** (2026-12-05). Scour plot.part1_3 D13, ruled
  filed: CLAUDE.md ("What gets its own package") puts a feature's runtime and authoring halves in separate packages or
  subpaths, and plot's one entry exports `compilePlot` and `plotSpecs` beside `PlotView` and the editing integrations,
  with `@weasel-js/editing` a dependency and `@weasel-js/text-tools` a peer. A subpath stops the import but not the
  install, so the fix is a package split, which breaks the 2.0 entry. Closes when the scour defects' scenarios pass, with tests.

- **(P3) [agent] The vitest module cache keeps an importer built against a re-pointed package link** (2026-11-26).
  In a worktree whose `node_modules/@msb235/blits` symlink was moved from one blits checkout's `src` to another's,
  `packages/clock/src/clock.ts` kept loading the old target's modules until `.vitest-cache` was deleted. A test file
  created after the move loaded the new target, so the stale entry was the importer's, not blits'. Seen with the
  link pointing at blits' TypeScript source served through a scratch `package.json`. Closes when re-pointing a linked
  package makes its importers resolve it afresh (`scripts/vitest-resolve-cache-key.ts`), shown by a test that moves a
  link between runs.

- **(P3) [maintainer] Consider a check that a player's packages never reach authoring ones** (2026-11-25). CLAUDE.md
  ("What gets its own package") says package lines are drawn so a distributable player installs only runtime
  packages, never the composer's editing, tools, chrome, prefs or devtools; nothing enforces it. Likely shape: a
  `weasel.role` (`runtime` / `authoring`) in each manifest beside `weasel.tier`, and `check:tiers` (or a sibling)
  failing a `runtime` package whose dependency closure reaches an `authoring` one. Needs the maintainer to rule on
  whether to build it and how each package is classed. Closes when the check runs in the gate, or the maintainer
  rules it out.

- **(P2) [agent] The non-browser fleet run needs over 4 GB of heap** (2026-11-25): with every project but `browser` in
  one vitest process, `main` at `73ca57f759` fits under node's default 4 GB heap and either of audit round 86's routing
  branches (`audit86-routing.interactions.dispatcher`, `audit86-routing.interactions.actions`) pushes it over
  (`JavaScript heap out of memory` 2–6 minutes in), while every project run alone passes. `scripts/vitest-overlap.mjs`
  now gives its vitest processes 8 GB. Closes when a heap snapshot (`scripts/heap-retainers.mjs`) shows what the
  process holds that grows with the run, and that is let go.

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

- **(P3) [waiting] typedoc's own minimatch 10 carries GHSA-g3hv-75wg-m249 (moderate, dev only).** The root
  overrides minimatch to `^11.0.5` under eslint, typescript-eslint and ts-morph; typedoc 0.28 calls `matchOne`,
  which minimatch 11 removed (`build:forge` exited "mini.matchOne is not a function", 2026-11-07), so it keeps
  10.2.x, and `npm audit` reports this one finding. Closes when a typedoc release takes minimatch 11 and the
  override covers it, leaving `npm audit` at 0.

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

- **(P3) [agent] A shape whose only text row is its header loses its own text color on export** (2026-11-28).
  `diagramScene` paints the text color only on body rows below a header, so a collapsed class box, or one with no
  fields, has nowhere in the scene that holds it, and `readShape` (`diagram-formats/src/sceneReaders.ts`) cannot read
  it back; expanding the shape after a round trip shows the theme's text color. Needs the trait to carry the own text
  color (as `folded` carries hidden rows). Closes when `documentFromScene` returns `colors.text` for such a shape.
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
