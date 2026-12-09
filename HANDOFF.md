# Handoff: weasel main

For the session picking this up: what is in flight and what has no other home. Open work is
`docs/TODO.md`. Calls made without a ruling are `docs/unruled.md`. Decisions and traps from finished arcs are
`docs/retained.md`.

## In flight: weasel onto `@msb235/blits` 1.9.1 (2026-12-09)

Mike's words (2026-12-08): "blits 1.9 is dropping; we should update our references from the local copy". On 1.9.0's
fleet failures he agreed (2026-12-08) to revert blits' D14 and ship 1.9.1.

**Branch `blits-1.9`, worktree `.claude/worktrees/blits-1.9`.** Green on the fleet at `4e5e06c6c4`: a full
`test:batch` at `302dd2aab`, then `test:fleet -- HEAD --since 302dd2aab` after merging `main`. `main` keeps moving
under the scour loop, so `--ff-only` failed twice. **Next:** merge `main` into `blits-1.9`, run
`npm run test:fleet -- HEAD --since <last green sha>`, fast-forward `main` the moment it is green (or fold the branch
into the scour loop's next batch), then remove the worktree and branch. On merge, the old "**blits:** the `passAt`
overflow fix" paragraph below goes too (the branch deletes it).

Decisions not in the code:
- **Repeated `keys` stops jump again.** blits 1.9.0's D14 kept only the last stop at a shared `at`; weasel's
  SMIL/CSS import and `sampleTrack` need the jump. Reverted in blits (`c5049ac7` on blits `main`).
- **1.9.1 shipped off the `v1.9.0` tag** (blits branch `release-1.9.x`, pushed), because blits `main`'s Unreleased
  has a Breaking entry and would have released as 2.0.0. Tagged by hand, so blits-panel got no lockstep 1.9.1.
  blits `main` records the 1.9.1 section (`3d080c67`); both commits are unpushed beside the scour session's.
- **Endless tweens are fixed in weasel, not blits** (changed course from the plan Mike agreed to): blits 1.8.2 also
  refused an infinite tween `ms`, only later. animator's `cueQueued` clamps to `Number.MAX_VALUE`.
- **EasingPicker tests moved to curves that keep a cubic**: blits 1.9.0 deliberately dropped the bezier of
  overshooting Penner curves (`8982ce84`).

## Landed, calls not yet acknowledged: scour's runtime checks against the types (2026-12-08)

Mike's words (2026-12-08): "i'm reviewing the results of all of these skulkr fixes, and at least in the other repo, it
made a lot of correctness-oriented fixes with runtime checks that slow things down. in a lot of these cases, we could
have just tightened the type system instead. skulkr's brief has been updated; can you take a look at it and then go
through the existing codebase and identify things to roll back that are slowing down runtime perf and don't fit with
the new approach" / "we want to be a little more strict than it says, because we're an engine: we DO need to protect
against weird-but-valid input cases, although we can narrow the definition of valid to meet that" / "actually let's
take a rough count of how often those runtime checks would still apply. if we're sacrificing like 30% performance for
them, then i don't think it's worth the dev ergonomics" / "let's tighten the types in places where it makes sense".

**Rules settled (2026-12-08):** a value weasel's declared types accept is valid input, however unusual, and must work;
a value weasel shouldn't accept is refused by a narrower type, not a runtime check; runtime validation stays only where
untrusted input enters (parsing, loading, pasted data, snapshots). Numeric-range checks (finite, integer, positive)
stay: TypeScript can't express them without branded types, which cost callers more than the checks cost.
skulkr's weasel briefs say this as of skulkr `5aeb40f`.

**The count (read from diffs, not measured):** commits with a `Defect:` trailer added 886 defensive check lines; 162 in
hot-path packages; ~15 run per element or per frame (`cullDrawCommands`' NaN check, `paintKey`'s finite width, the
constraint solver's finite checks in `geom/src/constraints/points.ts`, clock sync's `Number.isFinite(timestamp)`).
Estimated cost under 1% of a frame, unlike blits, whose checks sat in per-sample math. Not benchmarked: the test would
be a branch stripping those ~15, benched against `main` on one fleet node. Mike hasn't asked for it.

**Done (2026-12-08):** an agent went through the 375 shape checks scour added (`typeof`, `Array.isArray`,
`instanceof`, outside entry points) and removed the 7 that re-tested a declared type (routing, svg, paint, registry);
no published type changed. The rest are union narrowing, optional adapter capabilities, deliberately `unknown`
values, untrusted input, DOM or environment detection, or `catch` narrowing.

- **❓ Borderline keeps, Mike hasn't ruled:** `renderer/src/gpu/webgl/WebGLDevice.ts` checks `getContextAttributes`
  and `getExtension` are functions only for partial GL test stubs (removing them means completing the stubs);
  `renderer/src/meshPaint/surface.ts`' `isValidPatch` re-validates a typed `MeshPatch` deep in the renderer, which is
  entry-point validation in the wrong place.

**Fixed along the way:** onto `b773f8b` reinstalls a node tree when a nested `node_modules` its lockfile installs is
missing (a tree lost `packages/forge/node_modules` and failed forge's typecheck against the root's `@babel/parser` 7).
`prune-tests-2` landed (`00e08cc4ad`).

## Landed, calls not yet acknowledged: selection outline speed, SVG tspan fixes (2026-12-07)

Mike's asks (2026-12-07): blits `passAt` fix + release and the three SVG-import tspan entries; "weaseldraw
selections of paths outline the stroke, which looks really nice but is incredibly slow"; on the two ways to
make a path's first outline fast, "let's do both if both are useful". Then "tidy and land the branches".

`svg-tspan-fixes`, `draw-selection-outline`, `draw-selection-highlight` and `stroke-offset-outline` merged
to `main` through `batch/2026-12-07-selection` (not pushed). What each does is in its commits and
changesets; numbers are in `packages/editing/src/chrome/shapeOutline.bench.runs.jsonl`,
`tests/perf/selection-highlight.runs.jsonl` and `packages/stroke/src/strokeToPath.bench.runs.jsonl`.

- **Visible change:** selected nodes now share one outline that doesn't cross each other's ink (the solid
  outline is the ink dilated on the GPU; a dashed or non-`outer` outline still traces).
- **❓ Zoom:** zoom re-measures each selected path's handle box per scale (~2 ms/path); reusing across scales
  moves the box under a pixel. Mike hasn't ruled.
- **Unused export:** `trianglesToPath` (stroke) stays public, but nothing in the repo calls it now.
- **❓ D88 overturned (2026-12-07):** scour D88 had a nested `baseline-shift="baseline"` inside a `super`
  return to the baseline. `9e15383ab7` reverses it: SVG measures a tspan's shift from its parent's shifted
  baseline, so it stays raised, dropping only super's size. D88's changeset was rewritten to match.

**blits:** the `passAt` overflow fix (`03772fc4`, returns `Number.MAX_VALUE`, `phaseAt` 0) is on blits
`origin/main` but **not released**: npm has 1.8.2. Release is 1.9.0 (Unreleased has **Added** entries). It
was held because a scour round was committing in blits `main` and `release.mjs` commits with `-am`; it refused
on that session's untracked `scripts/scour-guided/question-brief.md`. Mike hasn't said who runs it. After it
ships: bump weasel's blits pin, delete the guard in `packages/clock/src/place.ts`, and the "Timing on blits"
TODO section closes.

## Pushed, calls not yet acknowledged: four picks from the TODO queue (2026-12-05 night)

Mike, 2026-12-05: "push. what should we pick up next?", then, of the four offered: "do 1 and 2, two agents, and
pick up the other two inline". The four: the three Diagram JSON round-trip entries, three quick fixes (clock
`rates?: never`, the LabLoupe F2 test, WebGPU's straight-alpha atlas), kernel3d's missing `IconName` types, and
GitHub CI's red `test:browser` step.

All merged to `main` through `batch/2026-12-06-picks`, whose `test:batch` passed on `889a781e6d`, and on
`origin/main` by 2026-12-06 (skulkr's scour pushes carried `4f6ac8b292`, a merge of `main` into the batch that
the fleet never ran).
- **❓ Diagram JSON calls awaiting Mike:** new optional graph-page `type`; new `embeds` list (`PageEmbed`), each
  naming its container rather than sitting in `members`; format version 3 (v2 still opens, cross-page connector
  points now measured from the `from` page); a nested plot or sequence imports into a group of its own
  (`<embed id>/group`). `type`/`embeds` changesets are `minor`.
- **CI's browser step:** four tests fixed from run 47599313867's log, unconfirmed until a push runs CI.
  `tileBake` still differs at seams on CI only, unread; the TODO entry ("GitHub CI's `test:browser` step") holds
  what is left. CI now uploads `browser-failure-screenshots` on failure: read those after the next push.
- **New check:** `check:icon-types` (postbuild, ci.yml) fails a package whose built `.d.ts` miss an `IconName`
  entry. astv's `kernel3dIconNames.ts` workaround can go once a release carries the fix.
- **Left open, no entry yet:** a container sized to its members doesn't count an embed, so a nested plot can
  reopen outside it; the atlas decode doesn't set `colorSpaceConversion: 'none'`.

## Pushed 2026-12-05, calls not yet acknowledged: eight new TODO entries (2026-12-04 evening)

Mike, 2026-12-04: "anything we can pick up? favor newer additions to the queue", then, of the eight newest entries
listed back to him: "take all of those".

All eight are on local `main`, one commit and changeset each: the red SMIL repeat test, the fade seek, stagger start
offsets, the HUD menu redraw, Prefs rail runs, the labkit surface resize, routing's shadow-root reads, and the
`BandEditor` split. `test:batch` passed on `451d513673` (2026-12-04). Pushed 2026-12-05 at Mike's "push"; the calls were shown to him
that day without a reply. Delete this section once he has read the calls below.

Calls made without a ruling:

- New public API: hud's `MenuWidget.setEntries`, ui's `PrefsPane` `schemaGroup` prop and `WalkCtx.unconditioned`,
  and gestures exports `focusedElementOf`. hud, ui and gestures changesets are `minor` for these.
- When a condition hides the group between two runs of Prefs rows, they stay two `.rows` elements, spaced as one run
  (`.pane > .rows + .rows`).
- Routing's `landedNestedIn` and `activatingSurface` read the composed path too. The entry didn't list them; they have
  the same blind spot.
- The SMIL test was wrong, not the import: Chromium fires a repeat event one frame late. The test now reads
  Chromium's `getStartTime()`.
- The labkit cause (a surface with no tiles never ran `onFrame` on resize) is read from the code. It was not
  reproduced in a browser.

Left open, with no entry yet: no test starts a spring part-way (`handle.seek`). The paste channel's shadow-root read
is tested only through `inModalOver`. `docs/unruled.md` (`loop` and `tweenLoop` drop each pass's leftover time)
could use the new `ahead` argument on `starting`.

## Draw migration: done and pushed (2026-12-04)

All four phases are on `origin/main`: phase 3 green on `c12680a865`, phase 4 on `fb71f0104e`. What stayed in draw,
and why, is in `docs/retained.md`. Raise with Mike: path-tools `usePathEditMode` breaks (major changeset); 3e renamed
color actions (`color.swapFocus`, `color.toggleNone`); 3b renamed `record.*` ids to `replay.record`/`replay.play`;
`@weasel-js/replay` needs seeding on npm (my naming call); unmounting `useModeMachine` now leaves the machine in its
mode (StrictMode fix, `bfaa5aa918`). Delete this section once he has.

**Load rules Mike restated 2026-12-04, hard:** no test, typecheck or build runs on this machine; at most two agents at
once, asking before more than one; `npm install` always takes `--ignore-scripts`.

## Open from the animation import (2026-12-03)

Lottie import, the SMIL and CSS gaps, and the external review are merged. What's left is in `docs/TODO.md`
"Animation import", plus one ruling for Mike:

- **❓ Where curve tangents live.** This blocks SMIL `animateMotion` and Lottie's curved positions (blits TODO "Keys
  on a vector channel travel a curve", `[maintainer]`). My recommendation is blits' keys patch. Until then, Lottie
  imports positions as straight lines and warns.
- **🧨 Self-authorized by the SMIL agent:** a clip can say "never ends" (`duration: null`, a window `[in, null]`),
  `f1956d2330`. Revert that commit to undo it.

## In flight: releases page, icon dropdowns, forge Globals (2026-12-02 ~00:20)

Pushed to `main` through `1d0d306796`; `test:batch` on that commit passed (2026-12-02: 3,691 test files, 416 browser
files, and the postbuild). All of Mike's requests below are built and committed:

- Mike, 2026-12-01: "on the sites releases page, we need to do a better job of separating new functionality from bugfixes,
  most of which probably shouldn't be listed at all unless you seek them out, the same way you'd specify --verbose on a
  cli cmd".
- Mike, of `LastOperationPanel` moving to `ui-canvas`, 2026-12-02: "sure, move it".
- Mike, 2026-12-02, of the ragged ramp swatches: "can we treat the dropdown items like table rows and basically show a
  table where each row is two left-aligned cells?"
- Mike, 2026-12-02: "in forge, can we divide the global settings into subpanels? one for font-related things"

Nothing left. `ui-input`, `ui`, and `ui-canvas` `dist` were rebuilt here after the push; skulkr's dashboard reads `ui`'s
and was not looked at in a browser.

Calls made without a ruling:

- Releases page: fixes and internal changes are unlisted behind a switch (`?verbose=1`); a `fix` that is also `api`,
  `perf`, `behavior`, or `data` counts as a fix, and one that is also `breaking`, `deprecates`, or `new` does not;
  a `visual` change alone is Changed; a release of only fixes keeps its row.
- Dropdowns: any `Select` or `ComboBox` list holding one icon is a table, whatever the trigger's alignment; a list
  without icons is as it was.
- forge: the subpanels are Appearance and Typography, since labkit lifts a section's first row into a heading of the
  same name; Devtools is in neither; the toolbar and Globals menu are unchanged.
- The sweep option is named `refill`, and a sweep fills as it ends, not mid-drag; `menu` and `radio` enums draw no ramp,
  as they draw no icon; a ramp is an enum leaf, not a new pref kind.

Traps:

- `composes` makes a CSS-module class two names, so `querySelector(`.${s.x}`)` on it finds nothing; `alignOverTrigger.tsx`
  queries `s.optionLabel`, so its second class goes on the element.
- A lone `npm run build -w @weasel-js/ui` against a stale `ui-input` `dist` leaves `ui`'s `dist` half-written: build
  `ui-input` first.
- A fetch with `--to .` had left theme's whole `dist` in the repo root, where `react.js` shadowed React in forge and on
  the fleet; moved out. `other-commit/` and `.onto-fetch-cache.json` stay.
- skulkr's heat ramps use `pref.ramp` (its `main`, unpushed, 2026-12-01), alpo-linked on 53e2f67afe. Its dashboard
  typecheck fails in four files that change did not touch, which nobody has checked against the commit before it.

## In flight (2026-11-30)

- **Fleet runs with alpo links: designed, not built.** Mike asked (2026-12-02) "is there something we could do to alpo
  and/or onto so it facilitated fleet runs with local links?" Pitch, unanswered: onto gains companion repos on a job
  (`--with blits=<checkout>`, synced like the main tree, `ONTO_TREE_BLITS` on the node); alpo gains a node-side step
  that runs `alpo link <lib> --from $ONTO_TREE_<LIB>` and builds the library; weasel's `test:fleet` passes the links
  through. A linked run checks a branch and never gates a merge.

- **The kit's loupe is on `LensOverlay`, merged in batch `batch/2026-11-30-loupe` (2026-11-30).** Left:
  - Task 12's outside consumers are moved on unpushed `loupe-on-lens` branches (2026-11-30): agnew `bcc2e06`
    (`ArtLoupe.tsx` gone; the canvas sits in a `<LensRegion>`) and transom `d98de34` (`ImageLoupe` on `<LiteLoupe>`, its
    smooth and vector modes as a `LensSource` of its own, since `LiteLoupe` has no `render`). Both typecheck against
    `main`; neither has a loupe test. They merge once a weasel release carries the loupe, after a look in a browser.
  - Not seen in a browser by a person: the default lab loupe over a canvas stack, a DOM trial, and a WebGL canvas, and
    the lite loupe placed outside its host. Every `labkit/Loupe/*` story was screenshotted headless (wall zone
    `weasel`); the parked-lens coordinates in `LensOverlay.stories.tsx` fit a lab body about 900 px wide.
  - Rulings made in this arc (2026-11-30), my calls: `SceneCanvas` gained `testHook` (the lens canvas opts out of
    `__weaselTest`); the trial eyedropper is a dispatcher action contributed to every camera, Orbit included;
    `watchDevicePixelRatio` moved to `@weasel-js/react`, core re-exporting it; the lite loupe portals through
    `fixedSeat`; a bare `<LiteLoupe>` in a lab with its loupe on warns once in dev; `createFullLoupe({ lenses })`
    opens a lab's loupe with lenses parked.

- **The numeric face (`Oswald Tabular`) was tuned with Mike on 2026-11-29** (`packages/theme/scripts/oswald_*.py`; venv
  in `fonts/README.md`, Python 3.13). Settled: the dollar's full bar at twice Oswald's stub width up to weight 400,
  stubs as thick as the S's stroke from 500; a comma or period after `1`, `4` or `7` shifted left by half that digit's
  extra space (`TUCK = 0.5`; `1.0` opened a gap after the comma instead). Nothing open; seen only on standalone sheets.

## Decisions taken in conversation and not visible in the code

- weaselchart's grid and snapping (2026-10-19): pipeline mode's route editing takes the same snap change with
  no opt-out (readout-colored guides, Shift locks a bend's direction, Ctrl turns snapping off); grid and
  snapping are chart mode only, and pipeline mode's Look is a pref; kernel3d honors `SnapBegin.omit` but not
  `sources`, which are 2D-typed on purpose, and a 3D host warns once if handed any.
- Slider's slim face was dropped on Mike's word (2026-10-24), when `density` became `trackHeight`, `thumbSize`
  and a `dot` thumb shape.
- Quantity tones (2026-11-27): a ramp is a display option every kind honors, like `infinity`. It ships stepped
  and `blend` modes (blend uses paint's OKLab code, so quantity depends on paint). `html` carries `data-tone`
  and no inline color. `spoken` appends the tone's name. Mike asked for the band-list model moved from ui's
  BandEditor into quantity in the same change.

- skulkr tiers (2026-11-28): `text-shaping`, `diagram-formats` (all four areas) and `pdf` are `low` for saturation
  testing, because Mike wants little audit budget spent on them. The rules live in skulkr's state (`skulkr tier` lists
  them), not in this repo.

## Traps

- Every checkout needs core rebuilt (`npm run build -w @weasel-js/core`) before `dev:forge` loads: the capture
  endpoint imports `@weasel-js/core/json` from core's `dist`.
- onto keeps one tree per repository per node, so parallel arcs want their own nodes, and a full
  `npm run test:fleet` queues behind an arc testing on the same node.
- Run a subagent controller from outside a worktree: a session inside one locks every subagent to it.
- Two sibling worktrees (`fix-keys`, `fix-overlay-theme`, 2026-11-07) ended up holding each other's uncommitted
  tracked edits, new files excluded, while both ran `onto do` jobs; the cause is unknown. Give parallel agents in
  sibling worktrees a brief that forbids `git stash`, and diff any leftover files against the merge before removing a
  tree.
- Two commits in agent batch 7 do not build alone (5b7d0acfe, 11e2b7d6f); the merge's tree is the gated one.

## Not seen in a browser

Passed its tests and was never looked at by a person. Delete a line when someone has.

- 2026-12-02, jsdom only: several children of a layout container (slots, tile grid, quadtree, snap points, a diagram
  lane stack) dragged together landing side by side in drag order, from inside the container and from another.

- 2026-11-29, headless only: the rail `PrefsDialog` pinned at 10% down (`--wzl-dialog-top`/`--wzl-dialog-left`), in a
  real app's prefs, and any app dialog that was centered still sitting centered.

- 2026-11-29, headless only: `Oswald Tabular`'s `$` in a real UI readout (the size sheets were a standalone page).

- 2026-11-18, jsdom only: a lab's Escape out of presentation, now the `lab.presentation.exit` action, leaving a
  focused text field or an open modal its own Escape; `useUndoKeys` in a lab built without `<Lab>`, leaving an
  open menu its own Mod+Z; the long-press ring after its model moved to `@weasel-js/gestures`, on a real touch
  or pen hold.

- 2026-11-14, by eye only (the rest of the day's list was driven headless the same evening): the look of
  kernel3d's axis-move handles in the 3D lab (`npm run dev:3d` in `packages/labkit`), which have no hover state
  beyond the move cursor; the `timeline-frames` demo in a headed Chrome, which asks once before a site saves
  several files; labkit's annotation options bar squeezed beside its siblings.

- 2026-11-09, round thirteen: two 3D views on one surface picking through their own cameras; View › Snapping and
  Mod+Shift+;; MenuBar's Alt+letter only with focus on a title; a press on a selected lens taking focus back;
  a job's Cancel staying put as its count climbs.
- 2026-11-09, round twelve: Cmd/Shift-click selection and the range box; a curved slider's values along its arc;
  an empty prefs fragment's drop slot; the API panel's typedoc links and overloads; Path Edit's Enter yielding to
  slice, pen and spiro.
- 2026-11-09, audit round eleven: right-to-left arrows in `PageTabs`, `TokenField`, `ItemList`, the icon picker,
  `PrefsRail` and `Tree`, and a right-to-left `Tree` drag; a long letter-spaced underline on a retained surface;
  Undo order between marks and settings in a lab; packet and radar editors clamping a typed size.
- 2026-11-08, audit round ten: a thick hatch fill's tile corners (no notches past a 2.8-unit line); an ELK self-loop
  naming one port drawn round a corner; the eyedropper picking and the hand panning over a measurement in draw;
  draw's page clip after a reload; arrow keys then Tab leaving a `SwatchGrid` from the swatch reached.
- 2026-11-08, sweep and tiling: a drag across `ToggleBar` (`sweep`, multiple mode) or `OptionsBar` setting each
  segment it crosses, in a real browser; a wrapped bar (`columns`) drawn as one well rounded only at its outer
  corners, and `lastRow: 'fill'` stretching the short row (ToggleBar stories `Sweep` and `Wrapped`).
- 2026-11-08, eyedropper arc: labkit's Eyedropper toggle and picked-color readout in a trial's toolbar
  (and that a click on the stage picks while it is on); draw's eyedropper on `I` in the tool palette, its
  cursor, and that a pick sets the focused fill or stroke.

- 2026-11-07 night, audit round five: theme-editor's palette lab anchor rows (kit `ColorField`/`NumberField`) and
  preset buttons (kit glyphs); guides drawn with `dash`; devtools rows keeping their place as the buffer drops entries.
- 2026-11-07 night, audit rounds three and four: draw's rulers reading CSS px at 96 to the inch with point and inch
  steps; the Timeline shading a nested timeline's lanes past its declared duration and dimming the keys there; text
  typed through an input method taking an armed style; a line of mixed faces clearing the deepest descent, against the
  edit overlay's CSS; a paste ending in a line break keeping it; draw's Paper select showing Custom.
- 2026-11-07, rulers: draw's View > Show rulers and the site's Rulers demo (`#rulers`). Ticks following pan
  and zoom, labels switching to millimeters over the demo's half-size part, the pointer marker, and dragging
  a guide off a ruler, moving it, dropping it back on a ruler, and undoing each. The look is provisional.
- 2026-11-03, dither demo: the Marks toggle (snapped to dots / as drawn), "By mask" now built from the id
  buffer, and an insert's drag preview fitted to where a size-snapping rule lands it.
- 2026-11-03, draw: a shape hanging off its page, saved as SVG and opened in another viewer (clipped at the page)
  and back in draw (still on its own page).
- 2026-11-03, 3D lab (`npm run dev:3d` in `packages/labkit`): its tool palette and the `ui:cube` box tool, undo
  after a press in the 3D surface, the menu bar in a lab's header after the title, and a narrow lab's header
  wrapping.
- 2026-11-02, measure: a measurement inside a frame declaring `units.drawnAt` reads that frame's true length
  (30 world units in a 0.4× drawer read 75); ends in frames that disagree read in the scope they share.
- 2026-11-02, stroke trim: the site's Stroke trim lab (`#lab-stroke-trim`) holds every case beside its exported
  SVG, with Write PDF. Seen there headless: rounded and stretched rounded paths, inner/center/outer squares, and
  canvas, SVG, and PDF agreeing (wall, zone `weasel`: 190854B0, FED374F8). Not yet looked at: zooming in on a cut
  (it should not move), dashes and Pace set to Anchor on a trimmed run, a start past the end wrapping a closed
  path, and draw's Trim row (Start, End, Pace under the stroke's markers) on a drawn shape.
- 2026-10-30 evening: rows along an arc following the arc's direction (`Bar`, tabs, radio groups, swatch rings);
  the trial status strip's scale readout about 1.5 px higher; `ListEditor` entries holding a draft until blur;
  pattern and simple even-odd fills drawn in the batch; `CurvedLabel` with no bidi engine registered.
- 2026-10-30: small atlas text (16px and below at DPR 1) under area coverage, against the edit overlay;
  `SelectionPanel` drawing a nested `tab`/`panel` in place; a per-vertex-colored shape drawn in the batch; a
  dev server recovering a missed file event (its `[watch]` log line).
- 2026-10-30: the site's ELK demo (`DiagramElkDemo`) under network-simplex placement, which moves its nodes.
- 2026-10-30: `layered` keeping long edges inside the drawing, and `bezier` legs between facing ports kept
  inside their band, on `CLOUD` (before/after on the wall, zone `weasel`: F356DA5C and 9E878B57 before,
  0B209999 and 46CC661B after, each bezier then orthogonal); seen only as SVG drawn from the routed points,
  not in the site's diagram demos.
- 2026-10-29: grid and guide snaps landing a stroked shape's drawn box (and its center or far edge), equal
  spacing and alignment marks on a turned resize, a multi-node move snapping its union box; `layered`'s new
  group ranking and tight group boxes in the site's diagram demos (before/after on the wall, zone `weasel`,
  A017E84F and 8DBF1F36); nested rect clips in the renderer.
- 2026-10-28: the prefs pane's single scrollbar clearance with a mouse connected; the turned `step` symbol's
  title; draw's `registry-enum` radios; the custom shader demo on a clock; the Export literal drawn plain then
  colored; kernel3d's footprint and aim on the ground plane; the view snapped to whole device pixels while
  panning; forge's Issues panel listing through `gh` and its Report page; the `--wzl-workspace` ground in draw
  and the asset editor, light and dark; the 13 text fields under an input method; Roughen, Zigzag and Pucker & Bloat in draw's
  Path menu, their glyphs (wall, zone `weasel`, CABD0CBC), and their keys (Alt+Shift+G, Z, K).
- Agent batches 2–10: the redrawn path and warp glyphs (wall, zone `weasel`, 5FEDE721) and the boolean-group
  glyph (702ADFE6).
- 2026-10-25 batch: the Tooltip fade, the square lens body's line-track zoom, a squeezed `ToolbarDock` row, a
  torn-off bar keeping its state, the disabled-tab dimming, and draw's effect-node titles.
- 2026-10-24 batch: the forge loupe fixes (Follow holds, wheel scrolling under a lens and into an isolated frame,
  Live readouts, nested-lab top canvas, scrolled isolated stories, Pixels on an index page), popovers and context
  menus in a magnified copy, Live copies painting `--wzl-surface`, and the "Nothing under the reticle" background.
- Appearance axes (2026-10-24): every color change: grade and emphasis on panels, dialogs, callouts, badges,
  code and buttons; dot thumbs; `stance="confirm"`; the Callout's accent wash; info badges and toasts on
  `--wzl-info`; Badge `warn` on `--wzl-warning`. `tests/visual/panel-stances.spec.ts` was migrated but not run.
- Forge loupe (2026-10-21): the three CanvasStack lens fixes (zoom reaching the Live copy, the reticle's pose,
  the chrome strip below the handles).
- Menus: the menu bar's pointer and keyboard behavior in real Chrome and Safari, Option+letter on macOS,
  `MenuButton` in `LabSwitcher` and `CommandBar`, the `.frame:focus-visible` ring, and a link row released with
  Cmd held after a long press-drag (`window.open` from a pointerup may be blocked as a popup).
- Renderer: the `u_origin` shader path for large translations, the `a_position` pin, skewed text and images,
  the glyph atlas reclaim, an emoji at any size, and the split SVG export.
- Canvas: the size a kit canvas takes from core's stylesheet, in `apps/draw` and the site's demos; a pre-built
  slot layer.
- Chrome: the rotate ring, a live resize, and gradient handles on a skewed node; the rotate snap; the selection
  chrome on a dragged diagram group; the new layouts under a drag; `MultiSelectDemo`'s corner resize.
- ui: flat buttons; the bevels under `win9xTheme` and `platinumTheme`; "None" on a nested paint; the bar
  overflow menu; `QuantityText`; a label row in `PrefsForm`; the theme editor's dead-draft screen; `Split`'s
  sidebar as a size container; the toast hover and held stepper fixes; the Trim and Merge icons.
- draw: the grid and snap buttons, the path-edit entry, toasts, the Import button, and its two split dev pages.
- Site and demos: the site without its own palette, the source tabs, `AnimationDemo` on the kit's adapter, the
  rig tools demo's live weight stroke, and the `pretty` output in `SvgDemo`.
- forge and labkit: forge's two hot-update fixes (server side; needs `WAKE_PATH=/nonexistent`), and labkit's
  surface ghost and wheel-over-mark fixes.
- Pass 6, renderer: the batch's sampler tree, its per-vertex color matrices, synthetic bold in the run, and a
  gradient measured from its own start.
- Pass 6, canvas and scene: the adopted canvas size rule on a high-density screen, a container's label over its
  children, the text edit overlay under a framed container, draw's page through `pagesLayer`, and a panel slider
  drag with the canvas following.
- Pass 6, ui: `ToggleBar`'s `minimal`, minimal bars at `md`, `ActionBar` on `Bar`, a bar's `menu` overflow, a
  heading leaf in `PrefsForm`, dimmed units in `BandEditor` and `Transport`, the bare `MenuButton` trigger, badge
  padding under scallops and spikes, the slice icon at 16px, and `GradientEditor`'s focus ring and the editor
  inside `PaintField`.
- Pass 6, labkit and forge: `LabSwitcher` on `MenuButton`, the viewport controls as `Button`s, the
  unreadable-records strip, the stage re-fit, a kept story frame through a viewport change, and the twelve
  stories rewritten to render from args.
- Pass 6, site: every package page, the root that no longer scrolls, the color mode control, the demos in light
  mode, and the plasma panel's hover.
- Pass 6, SVG: the `<tspan x dy>` lines and the split marker paths in a viewer.
- Split values in `PrefsForm`: the marks in a heading and in a bar cell.
- Path editing (2026-10-14): Retract and Symmetric in draw's bar, Shift on a handle drag, the Simplify and
  Offset sliders' previews, Cut at Crossings, Join and Average, Cmd+D after a move, rotate, resize, and a
  duplicate-and-move, Space during a shape drag, and a star's Points and Inner rows in the inspector.
- Menus (2026-10-16): a bar's menu flipping above its button near the viewport bottom, the WebGL menu placed
  under a rect, and a menu asset previewing open in the asset editor without taking focus during a rename.
- weaselchart (2026-10-20): the grid, snap to grid, alignment and spacing marks on a move, a route bend snapping
  with Shift and Ctrl, a stencil dropped beside a shape, and the Preferences dialog.
- Overnight pass (2026-10-20): a `ToolPalette` grid's arrow keys, a disabled bar button's tooltip, a cleared
  clearable field in labkit, the corner panel's shape row with no shape, the loupe through a real drag, and a
  scoped container's length fields (no app passes `units` yet).

## Weak evidence

- The animator's frame-cost and churn numbers are single runs on a busy machine.
  `node tests/perf/target-reads/run.mjs` on a quiet one is the check.
