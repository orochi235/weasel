# Retained decisions and traps

For anyone about to change an area named in a heading below. Each section is what a finished arc
left that the code and `git log` do not say: a decision made in conversation, or a trap met on the
way. None of it is open work; that lives in `docs/TODO.md`.

# Retained from capability tags as `noun.verb` — merged into `main` (2026-12-14)

Mike's words (2026-12-13): "give capability tags a structure, verb then noun … A mode should be able to allow or
bar by pattern, either part a wildcard", then "i think i'm changing my mind, obj.verb" and "unless there's actual
benefit to this being different from every other property accessor notation, it's not worth the complexity".

## Decisions made in conversation that the code does not explain

- **`noun.verb` with a dot**, like any property access. Rejected: `/` (MIME style), `:` (it already namespaces ids,
  and routing's `kind:text` targets read as the same grammar), and `create(text)` (reads as a call and invites lists).
- **The verb list is closed**: create, select, edit, transform, sample, apply, navigate. `select` was added to Mike's
  six so that `*.create` doesn't take selecting with it. There is no `delete` verb: delete is `scene.edit`.
- **`CROP` allows `page.edit` and `path.edit`, and bars `scene.edit`**: a call without a ruling, listed in
  `docs/unruled.md`. `path.edit` stays because draw slices during a crop (5c69cbb108, 2026-11-09, made Enter finish
  a cut in progress there before it commits the crop).
- **The noun registry is separate from `NodeRouting`.** Routing is per canvas, classifies one node differently under
  different tables, and lives in core above modes. The `rig` noun is registered by modes with the other shipped
  nouns, not by `@weasel-js/rig`.
- **Selection count stays out of tags.** It is live state, and the `selection:` selector already covers it.
- **Tags stay strings**, with no object form. Patterns are compiled once in `capabilitiesAllowing` and
  `capabilitiesBarring`.
- **Left out:** a devtools view flagging tags whose noun nobody registered. Devtools has no registry browser to put
  it in.

# Retained from weasel onto `@msb235/blits` 1.9.1 — merged into `main` (2026-12-09)

Mike's words (2026-12-08): "blits 1.9 is dropping; we should update our references from the local copy".

## Decisions made in conversation that the code does not explain

- **Repeated `keys` stops jump again.** blits 1.9.0's D14 kept only the last stop at a shared `at`; weasel's
  SMIL/CSS import and `sampleTrack` need the jump. Reverted in blits (`c5049ac7` on blits `main`).
- **1.9.1 shipped off the `v1.9.0` tag** (blits branch `release-1.9.x`, pushed), because blits `main`'s Unreleased
  has a Breaking entry and would have released as 2.0.0. Tagged by hand, so blits-panel got no lockstep 1.9.1.
  blits `main` records the 1.9.1 section (`3d080c67`); both commits are unpushed beside the scour session's.
- **Endless tweens are fixed in weasel, not blits** (changed course from the plan Mike agreed to): blits 1.8.2 also
  refused an infinite tween `ms`, only later. animator's `cueQueued` clamps to `Number.MAX_VALUE`.
- **EasingPicker tests moved to curves that keep a cubic**: blits 1.9.0 deliberately dropped the bezier of
  overshooting Penner curves (`8982ce84`).

# Retained from the WebGPU backend — merged into `main`

Where it lives now: `packages/renderer/README.md` ("Writing WGSL"), the GPU layer in
`packages/renderer/src/gpu/types.ts`, and the WebGPU and SwiftShader traps in `docs/traps/testing.md`.
The design spec is deleted.

## Decisions made in conversation that the code does not explain

**Custom shaders bring their own WGSL; nothing compiles GLSL to WGSL** (2026-11-06). Mike chose "both":
a program registers `{ glsl, wgsl }`. So the renderer is one draw path over a GPU layer with two
implementations, not a GL shim on WebGPU and not a second renderer.

**WGSL coordinates are top-left everywhere; GLSL keeps its bottom-left ones** (2026-11-06), so each
language reads natively. The one place the two contracts differ.

**The layer's rects count from the target's bottom-left, as GL's do** (2026-11-06): the draw code's tile
and read arithmetic is bottom-up, and the WebGPU backend flips once. A retained group's tiles keep one
projection and slide the viewport, because a projection per tile rounds differently at the seams.

## Traps this work hit

- On an exact tie (an edge exactly on a row of pixel centers), WebGL and WebGPU give the row to opposite
  sides, on SwiftShader and Metal alike; the parity suite pins it. SwiftShader snaps vertices to 1/16 px, so
  it manufactures such ties where a GPU does not.
- WebGPU validates viewport bounds, so a viewport past its target is clamped and the remainder folded into
  clip position (`weasel_clip`, bind group 2) in every WGSL vertex entry point.

---

# Retained from contributions as the feature unit, and the stage overview — merged into `main`

Where it lives now: `docs/extending.md` (the extension-unit map and the minimap
worked example), `docs/taxonomy.md` §1 "Contribution",
`packages/minimap/README.md`,
`packages/labkit/src/canvas/AGENTS.md`, `packages/labkit/src/overview/AGENTS.md`.
The design spec is deleted; its decisions are in those and in the commits.

## Decisions made in conversation that the code does not explain

**The overview is an engine feature, not a labkit component.** Mike rejected a
labkit `overview` capability and then a `TrialPlugin` seam: "if there isn't an
obvious way to express something like this, there should be." taxonomy §6's
deferred `WeaselPlugin` is `SurfaceContribution`; its "≥2 features first" gate
was the consumer-gating the root CLAUDE.md bans.

**labkit trial content moves onto weasel's dispatcher.** Mike chose this over
labkit binding engine pieces under its own `usePanZoom`, which is now deleted.

**The overview ships outside labkit's main bundle** (`@weasel-js/labkit/overview`).
Mike's "d3dx sense": optional helpers on the core API, not in it. The loupe
has since moved onto the same shape (`@weasel-js/labkit/loupe`).

---

# Retained from forge stories in the workshop document — merged into `main`

Stories render in the workshop document; `isolate` keeps one in an iframe.
`packages/forge/README.md` describes the result.

## Decisions made in conversation that the code does not explain

**A URL goes into the focused trial.** Typed, linked or pasted, a story's hash
swaps into the focused trial the way a tree click does; only a lab with no
trial gets a new one, and Shift-click is what opens another. The earlier
"a typed hash opens a trial of its own" is gone on purpose.

**The wake dev plugin reloads a tab that hot-updated in place.** Its stamp
moves on every JS update and its client treats a tab still on the old stamp
as stale, so with wake loaded a story edit applies in place and the page
reloads a few seconds later anyway. Noted in `~/src/wake/TODO.md`; run the
forge dev server with `WAKE_PATH=/nonexistent` to see the in-place reload.

---

# Retained from the CSS Vars scale editor — merged into `main`

**A sparse canvas absorbs a real regression at the default baseline
tolerance.** `assertMatchesBaseline` allows 2% of pixels to differ; on the
diagram demos a node moving 10px is half a percent, and the baseline passed
with the node moved. `tests/visual/diagram.spec.ts` runs at 0.4%. Check any new
baseline by breaking the demo and watching it fail.

---

# Retained from the gradient arc — merged into `main`

The branch and its worktree are gone; `git log` carries what landed. What is kept
here is the part the tree does not explain on its own.

## Decisions made in conversation that the code does not explain

**A gradient carrying `interpolate` keeps its native SVG element and takes no
paint fallback.** A conic gradient has no SVG form at all, so it needs the
fallback; an OKLCh linear gradient has one, and a renderer that ignores the
attribute paints the same gradient with a moved midpoint. A fallback there would
trade a shifted midpoint for a flat color, which is worse.

**The mesh kind went in through the public registry slots on purpose.** It could
have been a sixth branch in `draw.ts` beside patterns. Registering it is the proof
that `registerPaintKind` can carry a paint this rich — its one concession is living
in core, because that is where the shader registry is.

**The mesh renders as a bake, not as geometry.** A patch maps `(u,v)` to a
position; a paint has to answer the inverse. Rather than invert a bicubic per
fragment, the kind rasterizes forward into a bitmap the shader samples, sized
to the device pixels the paint covers, which also makes it compose with
clipping like any other texture paint.

**Corner colors blend as three lerps, not four weights.** OKLCh hue is an arc, and
an arc is defined by two endpoints — there is no meaningful four-way mix.

## Traps this work hit

**The tensor patch's interior control points sit at transposed indices** from the
obvious reading of PDF's boundary walk. `surface.test.ts`'s "agrees with the tensor
form" case is the one that catches it; it failed first with a 0.01 error, which is
small enough to look like rounding and is not.

**A rasterizer that tests pixel centers drops the outermost row** when the paint's
box maps to texel *edges*. `bake.ts` maps it to texel centers and the shader
undoes the half texel; the coverage test is what found it.

**`MeshGradientFill` is not a member of `FillStyle`.** The union stays closed over
the built-in kinds, so a registered kind's shape only travels through `asPaint`.
Every editor callback for one emits `FillStyle`, not its own type.

**`eslint-disable` for a rule this repo does not configure fails the lint run.**
`react/no-array-index-key` is not installed here.


# Retained from completed work — the theme editor and palette lab

Both phases of the theme engine and editor design are merged, and its spec is deleted.
These notes are kept because nothing else records them. Do not read them as open work.

## Traps from phase 1

**Parallel implementers in one worktree collided.** Two agents committing at
once swept each other's staged files into the wrong commit, and one reset
undid another's commit. Run one implementer at a time; reviewers can run
alongside, read-only.

**`tests/visual` loads engine source through Node's own type stripping**, which
rejects TypeScript parameter properties (`constructor(private readonly x)`),
enums and namespaces. `tsc` and vitest accept them, so only the Playwright run
fails, with a `SyntaxError` naming no file you'd suspect.

**chrome-devtools MCP screenshots must be saved inside the workspace.** A path
under the job's tmp directory is refused; `node_modules/.cache/` works and is
ignored.

## The palette lab — the arc before phase 1, kept for its traps

The palette lab at `apps/theme-editor`, `#/palette`, generates a categorical
color set from constraints. Its generator now lives in the engine,
`packages/theme/src/engine/color/generate.ts`; the named crayons stay in the app.

Run it with `npm run dev:theme-editor` (port 33454). Tests are in the `draw`
vitest project: `npx vitest run --project=draw apps/theme-editor`.

The generator takes a count, a hue-gap floor,
a WCAG contrast floor against a named surface, two perceptual-distance floors, a
lightness law, a chroma fraction, an equalize amount, and any number of pinned
hues; it searches hue positions in two phases (repair the gates, then maximize
chroma) and returns the set plus its measurements.

## Decisions made in conversation that the code does not explain

**The theme package becomes a generic engine; weasel becomes one theme in it.**
That was the answer to "how far should this stop being about weasel" — configurable
prefix, a universal semantic vocabulary, and weasel's component tokens
(`tb-height`, `slider-thumb-mix`, `prop-*`) as a separate layer another project
omits. The portable artifact is the *emitted CSS*, not a runtime dependency,
which is what keeps the engine in-scope. The `components` layer is built; the
configurable prefix is not, and the spec names it as the next arc.

**Derivation fills in what you have not decided; it does not replace authoring.**
Mike's read — that full derivation is aspirational — is correct and the design
follows it. Zero seeds and 101 pins is today's `interstellar`, unchanged. The one
piece that genuinely earns its keep is assigning semantics *by ramp index* rather
than by hex, because that is what makes one definition produce both modes.

**Equalizing chroma was tried and rejected: the spread is the gamut, not a
defect.** `equalize` stays at 0 by default. Raising it buys the weak hues' chroma
by moving their *lightness* — teal goes to L 0.896 and becomes the second
brightest thing in the set — so it relocates the inequality rather than removing
it. Cyan, teal and amber cannot reach the set mean at *any* lightness.

**Why a palette sorted by hue oscillates in chroma.** The even hue spacing is
selection pressure; the oscillation is sRGB's shape traced. Tailwind's 500 row
sits at a mean **97%** of the most chroma available at each of its hues, so its
chroma curve *is* the gamut curve — lumpy because the cube's six corners are
neither evenly spaced (gaps 33°–81°) nor equally strong (cyan 0.155, magenta
0.322). Flattening it means dropping everyone to ~0.13. Chart:
`~/colors/oscillation.html`.

**Perceptual distance here is chroma-weighted, and the weight is load-bearing.**
`CHROMA_WEIGHT = 3` in `packages/theme/src/engine/color/oklch.ts`. Plain OKLab distance ranks a pale
gray as further from white than a pale blue, which is backwards from CIELAB and
from the eye — OKLab's chroma range is small beside its lightness range.
`surfaceDistance.test.ts` pins the weight to CIELAB's ordering on a reference
table. **CIELAB dE thresholds do not port to these numbers**; they are a
different scale.

**Anchors carry chroma, and that was not decoration.** Hue and lightness alone
can only describe *vivid* colors, so `tan` came back an amber and
`anchorFromHex` silently saturated any muted brand color pinned into it.

**Yellow is the sharpest case for pinning, not a special case.** Its chroma peaks
at L 0.95, higher than any hue; below ~0.86 it reads gold. A lightness law chosen
for legibility yields gold and reports nothing.

**Source provenance, deliberately chosen.** LEGO comes from Brickset's
`status-Current` because that is the one field LDraw's `LDConfig` lacks —
production status. Copic uses `meodai/copic-colors`' *sampled* value rather than
the tidied hex the same dataset carries, because a marker's color is a
measurement. Both are generated by `apps/theme-editor/scripts/gen-brand-colors.mjs`.

## Settled 2026-09-10

**The swatch set stays as landed: ten colors, no anchored yellow.** Ten is the
conventional count, and the farthest-point order means a consumer who wants
fewer takes the first N. A true yellow only exists near L 0.95 and would stand
far brighter than the rest; `citron` holds that hue slot at the set's lightness.

**`--wzl-border-strong` and `--wzl-border-raised` became one token,
`border-strong`** — `gray-400` in dark, `gray-500` in light, clearing 3:1 against
every surface. `border-raised` is gone.

**The regenerated neutral ramp becomes the theme editor's worked example** — the
ramp it generates for a new theme, shown beside weasel's pinned one. weasel's own
values stay pinned; landing the ramp would move every surface color and is a
visual-baseline event. The proposal, at 1.81× step spread against the shipping
ramp's 3.6× (ΔL 0.043 → 0.154, dark end crushed so 700/800/900 read as one field):
`#f5f6f7 #e0e1e4 #c6c8cb #a7a9ae #85888e #64676f #464a51 #2f3137 #1c1e22 #0c0e12`.

## Traps this work hit

**The dev server executes stale modules while serving fresh ones.** Twice. It
showed as 37 `lego-undefined` React key collisions — old component, new data —
and the orphaned buttons then made every source tab look like it held the same
colors. A hard reload is the only thing that settles it, and *the browser is not
evidence* until you have done one.

**This project's jsdom provides `window` but no `localStorage` at all.** Under
Node 26 the `draw` vitest project reads `window.localStorage` as undefined and
prints "localStorage is not available because --localstorage-file was not
provided", so `persistDraft` and friends silently store nothing (seen
2026-09-14). A test that reaches for storage asserts a stub, nothing more:
`ThemeEditor.test.tsx` swaps in an in-memory one with `vi.stubGlobal`. `presets.ts` splits
parsing from storage for exactly this reason.

Measured 2026-09-16: **Node 26 is not the problem — a loaded box is.** `npm test`
on Node 26 passes 1050 files / 11576 tests, the same counts two fleet nodes get
on Node 24. An earlier local run failed 7 tests (four in `ThemeEditor.test.tsx`,
two in `SemanticsLayer.test.tsx`, one in labkit's `Specimen.test.tsx`) as six 5s
timeouts and a missing `listbox` role, while another repository's vitest had the
CPU; it took 712.90s against 149.66s for the clean run and 63.76s on the fastest
node. The config sets no `testTimeout` and no `maxWorkers`, so the suite alone
drives this 12-core machine to load ~50 against a 5000ms default — anything else
running turns that into timeouts that read as failures.

**`Callout` from `@weasel-js/ui` is a React Aria popover, not an inline banner.**
Rendered inline with no trigger it never opens and renders *nothing*, silently.
There is no kit component for an inline status message.

**`.lk-shell-body` is a block container**, so `flex: 1` on a child resolves to
nothing. Take `height: 100%`. labkit's own stylesheet carries a comment saying so,
three lines from where this was got wrong.

**labkit's `theme/base.less` points at `./fonts/`**, correct for its published
`dist/` and resolving to nothing from source — so every dev load 404'd and the lab
rendered in a fallback face while Chrome tried to parse an HTML error page as a
font. `apps/theme-editor/vite.config.ts` serves them; any source-tree consumer of
labkit hits this.

**A palette search that scores the whole set per candidate move is O(n²) for O(n)
of change.** That, plus a distance function re-parsing both hexes inside the hot
loop, cost 1.7 seconds per slider tick at 16 colors. `cost.test.ts` guards both
the budget and the resulting chroma, because a speed test that lets quality slide
is not a guard.

## Verifying

```sh
npm run typecheck
npx vitest run --project=draw apps/theme-editor
npm run lint
npm run dev:theme-editor                           # port 33454, #/palette
```

`npm run check:test-projects` is the one that fails if a new app's tests are
collected by no project.

# Retained from completed work — the draw-coalescing arc

## Where it stands

Solid geometry, image quads, text, gradients, patterns, per-vertex colors, even-odd
fills and aligned strokes share one draw, up to fifteen textures of their own. **Nothing
is left of step 4**, and the batched dispatch spec is deleted; the arc's history is in
`git log`. What still ends a run is listed in `docs/traps/rendering.md` ("No built-in
paint is a run-breaker any more"). A run-breaker costs about 21 us a flush
(`flush-anatomy.spec.ts`, 2026-10-17), most of it the vertex upload.

## Decisions made in conversation that the code does not explain

**All three gradients batch for one reason, and it is not the obvious one.**
Only a linear gradient's ramp position is affine in position. What is affine in
all three is the *coordinate* the ramp position is computed from — so a vertex
carries that, and interpolation across a triangle is exact. A linear gradient's
coordinate is the ramp position itself, which is why it needs no paint mode; the
other two carry a gradient-space point and the shader takes a `length` or an
`atan` of it.

**A branch in this shader is safe; a branch around a derivative is not.** The
paint mode is a flat varying, so every fragment of a quad takes the same arm.
`batchFill.test.ts` now guards the thing that actually matters — the brace depth
of the `glyphCoverage` call, and no `fwidth`/`dFdx`/`dFdy` inside any block —
instead of forbidding the token `if`, which the gradient arm would have tripped
for no reason.

**The branch has to carry the sample, not just the coordinate.** Selecting a uv
and sampling once afterwards makes every fragment in the program read a texture
at a coordinate the shader computed, which the hardware cannot schedule the way
it schedules a read from a varying. 65.1% of a fragment that way against 4.9%
splitting the fetch across the arms. This is the single most surprising number
the arc produced, and it is invisible to every test but `fill-rate.spec.ts`.

**A row index and its sampling coordinate stay fixed until the row is recycled.**
The first ramp allocates the atlas at its full height, so several ramp lookups in
one paint binding can hold their coordinates. Recycling rewrites an occupied row,
so the batch checks `GradientRampAtlas.wouldReshape` and flushes before that upload.

**`gradFill` had never applied the group color matrix.** Every other paint
program did. It only became visible because a batched gradient does, which would
have made the same paint differ by which route it took.

**A test reaching for "a paint the batch cannot express" wants per-vertex
colors now.** Five files used a gradient for that; all of them go on passing for
the wrong reason otherwise. Also in `docs/traps/rendering.md`.

## The measurement instrument, which is the part that misleads

**A shader variant a compiler can fold measures nothing.** `fill-rate.spec.ts`
gated its glyph-math variant on `u_color.a * 0.0` — folded to zero, and every
line feeding that arm deleted with it, so the variant timed the control. The
glyph math costs about 100% of a fragment that is not a glyph, not the 1.4%
recorded when text landed. A runtime zero that is not a compile-time zero
(`u_color.a - 0.5` where the uniform is 0.5) is what keeps the code alive. The
text decision survives the correction because a wall is draw-bound, but every
"with and without" shader pair has this trap in it.

**`gl.finish()` does not block in Chrome** — commands go to the GPU process and
the call returns, which timed 43M fragments at 0.003 ms and read as free; a
one-pixel `readPixels` is the real sync point. Samples must be long enough that
the GPU clock is not still ramping through them, and variants must run forward
then mirrored (ABBA, or ABCCBA for three) — under ABAB whichever runs second
sits later on that ramp every time.

**Do not compare a perf number against one recorded on another day.** The same
unchanged tree measured 1.85 ms where `docs/PERF.md` records 1.50 for the same
rung. Always take the A/B back to back in one sitting, and quote the pair. A
worktree at the parent commit is how: `git worktree add <dir> HEAD~1`.

**`transition-matrix` cannot resolve a change of this size.** Three runs in one
sitting spread ~50% on an unchanged fixture. What it can say within a sitting is
that mixing is free: 512 alternating solids and gradients came in below 512
gradients alone. Draw counts, not milliseconds, are what the tests assert.

**`tests/visual/batch-pixels.spec.ts` exists because no screenshot can see a
batched run's composition** — the atlas quad covers the ground rect it
corrupted. Its gradient cases go further and check arithmetic too, because no
baseline covers a radial or conic gradient at all. Two lessons are built into
them: a conic probe on the `dy = 0` axis sits on the seam, where `fract` sends
one side to 0 and the other to 1; and a conic at a right angle or none cannot
catch a rotation going the wrong way, because one of `sin`/`cos` vanishes.

**Sixteen slots, not more, and the white texel owns slot 0.** WebGL2 guarantees
16 fragment texture units, so sixteen is safe without a `getParameter` — which the
GL recorder would answer with a recording function rather than a number. Bitmaps and
font atlases fill the slots above it from 1 up, and the one ramp atlas takes the last
(`RAMP_SLOT`, `packages/renderer/src/shaders/batchFill.ts`).

**A bitmap wanted at two MAG_FILTERs still breaks the run.** That is state on
the texture object, not on the unit. A font atlas has no such quarrel, and must
not: filtering a distance field destroys it. The ramp atlas filters LINEAR in
both axes and each ramp is sampled at its row's center, where the neighbouring
row's weight is exactly zero.

## Verifying

- `npx vitest run --project=weasel-ui packages/renderer/src/` — the batch's
  buffer-replay tests.
- `npx playwright test --config=tests/visual/playwright.config.ts` — the 51
  baselines plus `batch-pixels`.
- `npx playwright test --config=tests/perf/playwright.config.ts fill-rate` —
  fragment cost, and nothing else.
- `npx playwright test --config=tests/perf/playwright.config.ts atlas-wall` —
  the wall ladder. Draw-bound, so it cannot see fragment cost.

# Retained from the animation targets, the core split, skinning, and the prefs surfaces (2026-10-11 to 2026-10-13)

Where it lives now: `docs/concepts.md` ("Animation target", "Clip", "Rig and skin"),
`packages/animator/src/`, and "Combining animations" and "Timelines and rigging" in
`docs/TODO.md`. Calls nobody has ruled on are in `docs/unruled.md`.

## Decisions made in conversation that the code does not explain

- **blits stays in its own repository** (2026-10-11). Do not re-propose moving it into the
  monorepo. What weasel learned about its costs is in `~/src/blits/NOTES-FROM-WEASEL.md`.
- **Animation targets fold**, chosen over "steps as written", and they combine as additive
  offsets, chosen over a crossfade between absolute values (2026-10-11). Do not re-propose a
  crossfade. The costs of moving values onto blits were accepted on 2026-10-04 and 2026-10-08.
- **A skin blends on the CPU over a path's own points**, not on the mesh or in a shader. A
  skeleton lives in a node's data, and joints are not scene nodes.
- **No color, token, or gate changes for a contrast ratio** (2026-10-12). A fix to the default
  theme's status, code, and secondary text colors was built, shown, and reverted in both modes.
- **The prefs editor's tree has no General branch**; a root's loose nodes are listed under
  Unplaced (`8c830675d`, confirmed 2026-10-11).
- **Two-column prefs rows keep the label beside the control** and wrap per row only when it does
  not fit. Stacking every label over its control was tried first and rejected.
- **The prefs dialog** is capped at 900px and settles at 800px, and the editor's preview starts at
  800px. A 600px cap was tried and withdrawn. `as: 'page'` draws as the default wherever there is
  no rail.
- **Stored prefs records are `{ $at, value }`** (ruled 2026-10-11), so an older build reads a
  stamped store as defaults. **Keys and paste go only to the canvas last pressed or scrolled in**
  (ruled 2026-10-11): `claimKeys` takes them on mount.

## Traps this work hit

- A target is shown as an animation starts on it, not only on frames, so a test counting `show`
  calls or `view.set` writes has to count that one. A target is moved by one animator at a time;
  a second throws.
- `npm run check:size -- --update` rewrites other sessions' allowlist entries. Lower your own by
  hand.
- A new package needs more than its directory: the `fixed` group in `.changeset/config.json`,
  `paths` and `include` in the root `tsconfig.json`, the dependents' manifests, the README table, and `package-lock.json`
  entries. `git show 01d6e4ec0 --stat` is the list.
- A test file that needs the scene stays in core even when what it tests moved to the animator;
  one that needs only the animator runs under the `weasel-ui` project. `vi.mock` of a renderer or
  animator module from core has to name the package and spread `importOriginal`.
- astv reads these packages' built `dist`. Its `npm run weasel:watch` rebuilds core, ui, and
  labkit's stylesheet only; a change in `packages/prefs` or labkit's source needs `npm run build`
  in that package, and labkit's build empties `dist` first, blanking astv's page until it ends.
- astv keeps its own reader for stamped records (`recordValueOf` in its
  `packages/model/prefRecords.ts`). If the `{ $at, value }` shape changes, that copy has to follow.
- `ui/src/components/Tabs` exists (react-aria `Tabs`, `TabList`, `Tab`, `TabPanel`), and
  `GroupTabs` in `components/Prefs` is the one tab strip every schema surface uses.

# Retained from moving draw's SVG into `@weasel-js/svg` (2026-12-03)

## Decisions made in conversation that the code does not explain

- Reading legacy `wd:` files lives in draw (`apps/draw/src/svgLegacy.ts`), not the kit: only draw ever wrote
  `wd:`. Save still writes `wd:paperSize` for readers from before pages.
- A selection export (`roots`) reads its nodes at the call, not through `captureExport`, so a Cut right after a
  Copy does not empty the clipboard's SVG.
- Open mints every scene id; a file's own ids only link a path effect to its sources.

# Retained from moving draw's generic code into the packages — merged into `main`

The plan (`DRAW-MIGRATE.md`, 2026-12-03) is deleted; each move's commit and changeset say what went where.

## What stayed in draw, and why

Each of these was read in the 2026-12-03 survey and kept on purpose; don't re-propose moving it without a new reason.

- `svgLegacy.ts`, `persistence.ts` (`migrateLegacyPaint`), `docPersistence.ts`, `sceneLoading.ts`, and
  `surfaces/prefsMigration.ts`: draw's own legacy formats, storage keys, and prefs history. The runners are already
  the packages' (`@weasel-js/prefs`, editor's session store).
- `prefs.ts`, `surfaces/`, `constraintKeys.ts`: draw's settings schema, chrome layout, and choice of keys over the
  kit's `ActionTunings`.
- `useGrid`, `useViewBounds`, `useRulers`, `useRightSidebarWidth`, `useSymmetry`: thin prefs adapters over editor's
  `usePageGrid` and `useEditorRulers`, the canvas's `viewBounds`, ui's `ResizeHandle`, and `@weasel-js/symmetry/react`.
- `dev/registryProbe.tsx`, `registryData.ts`, `registryEntries.ts`, `dev/detail/`: catalogs of draw's own registries,
  on devtools' `RegistryBrowser`.
- `opacityScrub/OpacityHud.tsx`: draw's chip over the percent `useOpacityScrubTool` returns.
- `exportPage.ts`: draw's file naming and PNG scale over editor's `downloadExport`, which chart shares.
- The loupe's `usePickColor` and icons, `enteredGroup.ts`'s tint, `useModality`'s prefs wiring,
  `recording/useRecording.ts` and its F9 key, draw's blue initial fill, and its session keys.

# Retained from the releases page, icon dropdowns, and forge's Globals (2026-12-02)

Calls nobody has ruled on are in `docs/unruled.md` under the same names.

- `composes` makes a CSS-module class two names, so `querySelector(`.${s.x}`)` on it finds nothing; `alignOverTrigger.tsx`
  queries `s.optionLabel`, so its second class goes on the element.
- A lone `npm run build -w @weasel-js/ui` against a stale `ui-input` `dist` leaves `ui`'s `dist` half-written: build
  `ui-input` first.
- A fetch with `--to .` had left theme's whole `dist` in the repo root, where `react.js` shadowed React in forge and on
  the fleet; moved out.
- skulkr's heat ramps use `pref.ramp`. On 2026-12-01 its dashboard typecheck failed in four files that change did not
  touch, which nobody checked against the commit before it.

# Retained from the numeric face, `Oswald Tabular` (2026-11-29)

Tuned with Mike (`packages/theme/scripts/oswald_*.py`; venv in `fonts/README.md`, Python 3.13), and seen only on standalone
sheets. Settled: the dollar's full bar at twice Oswald's stub width up to weight 400, stubs as thick as the S's stroke
from 500; a comma or period after `1`, `4`, or `7` shifted left by half that digit's extra space (`TUCK = 0.5`; `1.0`
opened a gap after the comma instead).

# Retained from the guided fix rounds, hand batches, and TODO lanes (2026-12-08 to 2026-12-29)

Guided rounds and batches merged by hand ended when skulkr began landing one branch at a time (2026-12-29, `docs/fleet.md`). Their
merges are in `git log`.

## Decisions made in conversation that the code does not explain

- **If guided rounds are run by hand again**, the maintainer's words: "we should be running multiple parallel guided fix rounds and passing the
  baton until the queue is empty", "keep the fix runs going, 4 at a time. landing doesn't count" (2026-12-24), "make sure we don't spawn any
  more small batches", "we're supposed to be batching by default" (2026-12-24), "you can batch areas into one fix round", and "12? i thought the
  number was either 16 or 32 lol" (2026-12-25), so 16 open defects is the floor for a pool. On merging: "no, YOU do the merging, not me"
  (2026-12-25). A fleet job names no `--node`, so that it can't get stuck on one machine (2026-12-25).
- **Changeset levels.** On a fix whose changeset had been raised, the maintainer said "that doesn't need a major bump" and "don't change the signature if it's
  worse that way" (2026-12-24, gestures.recognizer D10: `ClickMemory.last.pointerType` stays required). The sessions' own standard since: `major` when
  an exported function answers differently for input callers already pass, newly refused input included, or a required member is added to an
  exported interface.
- **Types over runtime checks (2026-12-08).** The maintainer's words: "in a lot of these cases, we could have just tightened the type system instead", and "we
  want to be a little more strict than it says, because we're an engine: we DO need to protect against weird-but-valid input cases, although we
  can narrow the definition of valid to meet that", and "if we're sacrificing like 30% performance for them, then i don't think it's worth the
  dev ergonomics". Settled: a value weasel's declared types accept is valid input, however unusual, and must
  work; a value weasel shouldn't accept is refused by a narrower type, not a runtime check; runtime validation stays only where untrusted input
  enters (parsing, loading, pasted data, snapshots). Numeric-range checks (integer, positive) stay: TypeScript can't express them without branded
  types, which cost callers more than the checks cost. A finite check goes by `docs/conventions.md`, "A `number` is finite" (2026-12-17).
- **Limits on speed the maintainer gave (2026-12-16):** any control's drag 0.01 ms more a move, and a one-node ghost drag 10.3%. They are no precedent for
  other cases.
- **The snippet font (2026-12-26),** in the maintainer's words: "yeah i like noto extracondensed. at 13 90% is better, above that, 100%".
- **svg's folders (2026-12-26):** a new file in `packages/svg/src` goes in the folder of its topic. Folders sit directly under `src` with ten or
  more source files, because skulkr folds a smaller or a nested one into its parent's area. `svg.smil` is still the largest; cutting it further
  means splitting files, not moving them.

## Traps this work hit

- **`.git/index.lock`** in this repository is usually live and gone within seconds: retry, check that the command went through, and chain nothing
  after it that assumes it did. One that is empty, minutes old, and held by no process (`lsof`) was left by a killed git, and until it is
  removed it fails skulkr's landings and holds its triage drain.
- **A full `test:fleet` half never runs the property suites**, though it counts them as sent: `vitest.config.ts` leaves `*.pbt.test` out unless
  `WEASEL_PBT=1`. Run a changed package's own by hand. A package other than core runs under `--project=weasel-ui`, `editing` and `guides` included: with
  `--project=core` they are skipped and the run passes.
- **A fast-check double is nearly always tiny,** so a position drawn from one lands on the minimum: mix in evenly spread values.
- **`npm run test:fleet -- HEAD --since <sha>`: say `HEAD`.** Given a sha there, the runner sees no branch and selects every test. A changed
  fleet trigger file or `package-lock.json` selects everything too.
- **`npm run gen:engine-entry` run in a worktree** reads the main checkout's packages and writes a wrong file: generate it on the fleet.
- **A fleet node's first `tsx` script in a fresh tree** can fail with `ERR_MODULE_NOT_FOUND` under this Mac's `packages/*/dist`, because alpo's
  generated config still points there until a `CI=1` vitest start rewrites it. Run one small test file first in the same job.
- **A batch worktree has no install,** so no vitest runs in it here; send even one file to the fleet. Its other checks start from `scripts/link-workspaces.mjs`.
- **Two branches can merge without a conflict and still break:** list what each side moved (`git diff --diff-filter=DR --name-status -M <base> <tip>`)
  and search for the old paths.
- **An `onEnd` that reads the scene again** sees the drag's own preview pose on `scene.overrides`. A unit test that calls the action
  directly has no preview, so test it with the preview held through `scene.overrides.hold()`.
- **A filling canvas reports a measured 0 × 0 to `onResize`** (since run 1764), so a jsdom test of anything that reads it stubs the canvas's
  `getBoundingClientRect`.
- **Updating vitest:** npm refuses the bump (ERESOLVE) while the lockfile holds the `@vitest/*` family at the old version, since they peer on each
  other exactly. Drop the `vitest` and `@vitest/*` entries from `package-lock.json`, then install.
- **A browser test that fails only on GitHub's Linux:** KeyBank did only with DejaVu Sans as `system-ui`. Studio has a container, `wl`, and
  `~/weasel-ci-linux/tryw.sh <name> [test files…]`, which applies `patches/<name>.diff` (a diff from `99ce4696d6`) there and runs the browser project, one
  at a time (kept until someone deletes them; CI has been green since `fb3a850a9b`). A change to the browser project's flags needs the whole
  project run on Linux, not only the tests it was made for.
- **skulkr:** never wrap `skulkr fix record` in `timeout`. It writes the records into `.worktrees/audit-scour-hand` before it commits; killed
  midway, it reports nothing unrecorded while they sit uncommitted there. A recut that removes an area named in `.scour/ledgers/names.json`, whose
  new id is a real area, makes every skulkr command on its ledgers refuse ("still keep ledgers under ids they no longer have") until
  `skulkr area unname <old computed id>`.
- **transom:** `transom post` takes its flags before the file, and an HTML page may never arrive, so post PNGs and check `~/.local/state/transom/daemon.log`.

# Retained from package families (2027-01-01)

`CLAUDE.md` says what a family is ("What gets its own package"). What it leaves out:

- **`ui` and `text` are possible later families**, for tidiness only. `paint` and `icons` are too small to be one.
- **No package build cache.** In 10 of the last 12 batches with timings, the tests finished after the post-build, so a cache would have saved
  no waiting.
- **Run the gate on a fleet node as `vitest run --project=gate`**, not `npm run checks:gate` in a bare `onto do`, which read a node's own old
  blits and failed both typechecks.
- **Not run since the move:** the benchmarks `ab.mjs` and `bench-move-drop`, whose package paths were changed for it. `measure/stryker` takes
  `MEASURE_PKG` as a path under `packages/`, so a nested package is `prefs/prefs-kernel`.
