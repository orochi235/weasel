# Handoff: weasel main

For the session picking this up: what is in flight and what has no other home. Open work is
`docs/TODO.md`. Calls made without a ruling are `docs/unruled.md`. Decisions and traps from finished arcs are
`docs/retained.md`.

## In flight: releases page, icon dropdowns, forge Globals (2026-12-02 ~00:20)

On `main`, unpushed; `git log --oneline @{u}..HEAD` lists it. Nothing has had a batch run: each piece passed its own
files, lint, and typecheck on the fleet. All of Mike's requests below are built and committed:

- Mike, 2026-12-01: "on the sites releases page, we need to do a better job of separating new functionality from bugfixes,
  most of which probably shouldn't be listed at all unless you seek them out, the same way you'd specify --verbose on a
  cli cmd".
- Mike, of `LastOperationPanel` moving to `ui-canvas`, 2026-12-02: "sure, move it".
- Mike, 2026-12-02, of the ragged ramp swatches: "can we treat the dropdown items like table rows and basically show a
  table where each row is two left-aligned cells?"
- Mike, 2026-12-02: "in forge, can we divide the global settings into subpanels? one for font-related things"

Left, none of it asked for: the batch run; a rebuild of `ui`'s `dist` (`npm run build -w @weasel-js/ui`), which skulkr's
dashboard reads, so it still draws the old dropdown. `/forge`'s built page (`forge/index.html`) has not been built.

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

- **Animator over blits, branch `animator-over-blits` (this worktree).** Mike, 2026-11-30 ~23:20: "oh, right,
  finish animator over blits". The TODO entry "Rebuild animator as a front end over blits" lists the open arcs;
  `git log --oneline main..animator-over-blits` shows what landed (voice clocks, handoff sampled from blits, alpo
  wiring, tsconfig paths moved into `tsconfig.base.json`, the alpo pin).
  - **Interrupts arc landed (`84c1001559`, 2026-12-01):** all 131 animator test files pass unchanged, run here one
    at a time against the linked blits. **Its types are unchecked**: the hook here refuses tsc. Its agent rebuilt
    blits' gitignored `dist` on the fleet, because the linked `dist` predated `9be26320`; rebuild it the same way
    after any blits change, or vitest reads stale blits.
  - **Same-tick spring-on-spring velocity fixed in blits (Mike's call, 2026-12-01):** a voice no frame has played
    yet reads at its start, so `replaces` lends it (blits `c0338d3c`, fleet suite green, 4112 tests; typecheck
    clean). Pinned in animator by `useAnimator.target.test.tsx` ("before any frame has drawn it").
  - **Delays-and-staggers arc landed (`8aee4d30f0`, `f9259cdf3b`, 2026-12-01):** every wait is a silent blits
    timer voice (`engine/timers.ts`), woken by `marks`; a stagger sleeps on its own timer until its next item.
    `wakes.ts` is gone. All 130 animator files passed here one at a time, plus `timers.test.ts`; types unchecked.
    No changeset (nothing consumer-visible).
    - `Table.defer` renamed `sleep` on Mike's ruling (2026-12-01), with the one `frame.due.test.ts` call.
    - Unpinned: a timer re-armed as `clock + (next − clock)` can land a float step short, starting a stagger
      item one frame late if a frame falls exactly there. The old heap had the same kind of edge.
  - **Fleet can't carry the alpo link** — filed as onto TODO (P1) "A job does not carry the libraries its
    repository reads through alpo" (onto `9cf07b9`). Until it lands, a full animator pass is ~50 min of one core
    here; Mike noticed the machine slow. Prefer running only the files an arc touches.
  - weasel pins alpo 0.4.1, which fixed `vitest list` over every project hanging (alpo `6d8e48b`).
  - **blits:** everything the arcs asked for is on `~/src/blits/.worktrees/replaces-velocity`, green on the fleet
    after merging `axis-vec` in (293 files, lint and typecheck clean): `replaces: tag` (`85f6b217`), marks indexed
    by mix time with timers as silent voices (`3666e844`, `a519a000`), `mix.velocity(subject, { tag, channel? })`
    and `patch(..., { velocity })` (`9be26320`), and `vec([sum(), angle({ turn })])` per-axis channels with lanes.
    weasel links it through alpo (`.alpo.local.json`; re-link with `alpo link blits --from <that worktree>`).
    Mike, 2026-12-01: "don't release it yet. you might change your mind and need more changes". So blits stays
    unreleased until the arcs are done, and never pushed or published without his word.
  - **Holds fold through blits' `role()` (`5776d54dd4`, 2026-12-01):** a mix of hold voices cost
    10–15× the old fold, and no shape of voices came near 2× (a mix pays 0.35–1.2 µs a subject).
    blits gained `role(channel)` (`568edbfb`, quat support `04f65939`): a role's fold over flat
    arrays, tested against a real mix on and off lanes. 1000 held rows now cost 1.4× the old fold
    here under load 30. All 53 hold-touching files passed here one at a time; types unchecked.
    The throwaway benches (`packages/animator/src/engine/*.bench-tmp*`, untracked) stay until the
    fleet figure is taken, then go.
  - **Testing while linked:** the fleet can't see an alpo link (it installs blits 1.7.0), so arc tests run here,
    one file at a time with `--maxWorkers=1`. A hook here refuses `tsc`, `npm run typecheck` and multi-file
    vitest, so typecheck can't run until blits is released; say so in each arc's report. Once blits is released,
    `alpo sweep` moves the pins and each arc gets a real `test:fleet`.
  - **Angle lanes landed (`c387b01b0b`, 2026-12-01):** a target's angle axes play on blits'
    `angle()`; absolute springs and tweens keep plain lanes. blits may answer a blended angle a whole
    turn off (seen in `codec.angles.test.ts`); nothing in the suite noticed.
  - **What is left, in order** (Mike, 2026-12-01: "don't stop until it's done"):
    1. **Holds on the fleet:** rerun the bench above on one node once blits is released. Closes at
       within 2× old.
    2. **Quaternion target landed (`12b9443ddb`, 2026-12-01):** `TargetAxes.rotations`; every offset
       goes through `engine/offsetMath.ts`; lanes play a block as a `quat()` member of blits' `vec`
       (blits `5d69b388`, on `replaces-velocity`, fleet green, 295 files); holds fold it through
       `role(quat())`. Its own tests pass here; **types unchecked**. The full animator pass (133
       files, one at a time) was at 65/133 with no failure when this was written, but blits' `dist`
       was rebuilt mid-pass, so **rerun files 1–70** of `find packages/animator/src -name '*.test.ts*' | grep -v
       bench-tmp | grep -v .browser. | sort`, one at a time with `--maxWorkers=1` (the hook refuses more).
       Mike, 2026-12-01 ~23:00, on this arc: "build the whole fucking thing", then "gogogo". Known approximation: two voices on one rotation compose
       in the order the target reads them (slot, adjust, moves, beside), which matches cue order
       except when a `replaces` spring cues its rest before its move.
    3. **Fleet before/after for Arc 5** (handed-off spring start 85–97 µs vs 32–50 µs) and the holds
       change, on one node, `--kind bench`, once blits is released (the fleet can't see the alpo link).
    4. **Release blits** only on Mike's word: `replaces-velocity` worktree, then `alpo sweep`, then
       typecheck (`npm run typecheck`) and a real `test:fleet`; then a batch to merge to `main`.
    5. Retire the animator TODO entry and write the weasel–blits seam doc (TODO "Write down the
       weasel–blits seam"), then delete this section.
  - Decisions made in conversation (2026-11-30), not in code:
    - Frame loop: the host decides when frames happen (`useVisibleRaf`), blits says what is due. Recorded in TODO.
    - A `cancelKey` is a blits **tag**, not a role: animations under one key add, and a role's members blend.
    - Interrupts-arc gaps and their fixes: a handed-off spring reads `mix.velocity` before it interrupts; a
      compositor run being interrupted is read through its blits handle; path voices lend velocity through
      function-patch velocity; row targets are one subject per row, in animator; fades and `lanes.leave` wait
      until the interrupting start has cued; `cueSpring` carries velocity in the patch options, not as a `push`.
    - Rotations: Mike approved all three: the per-axis `vec` in blits, all-angle targets, **and a new quaternion
      target in animator inside this arc**.
    - `replaces` sums velocities axis by axis, unweighted, not through the channel's merge.
    - Link through alpo, never a hand-made symlink or a prerelease alpha.
  - Arc 5 cost a handed-off spring's start about 85–97 µs, against 32–50 µs before, on a loaded local machine. A
    fleet before/after is owed before merge (CLAUDE.md "Architectural changes ship with numbers").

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
