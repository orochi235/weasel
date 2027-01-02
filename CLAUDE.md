# weasel canvas-kit

Generic scene-graph engine, published as `@weasel-js/core` and its sibling packages. Core renders
2D; `@weasel-js/kernel3d` hosts 3D scenes on the same scene graph and dispatcher.

**weasel is not 2D-only.** kernel3d puts a `Pose3` in core's `Scene`, drives core's dispatcher with
screen points, and has each dep build its ray from its own camera
(`docs/superpowers/specs/2026-08-22-3d-kernel-design.md`). So a pipeline designed in core —
a dep, an action, a ranking rule — gets designed so a 3D host can use it too, and a type that bakes
in `{x, y}` does so as a stated choice. Before calling anything "2D" in a spec, a TODO entry or a
recommendation, check `packages/kernel3d` and `@weasel-js/geom/3d`.

**Charts and diagrams are set up so 3D falls out (2026-11-19).** `plot`, `diagram` (and its
`-elk` / `-formats`), `d3`, `scale` and `apps/chart` don't need 3D designed in, but their models
can't foreclose it: a layout, a scale, an axis or a mark answers positions as the geometry it
lives in, rather than `{x, y}` hard-wired below the point where a renderer picks a dimension. New
work there keeps that seam; work that finds one closed opens it in the same change.

**Animation's kernel is blits (2026-11-25).** `@msb235/blits` (`~/src/blits`) is the innermost
kernel — voices, clocks, easing, mixing — and weasel's animation infrastructure runs on it
(animator already does). A timing or curve capability is built in blits first and carried by
weasel, never reimplemented beside it; a gap found here gets fixed at the source.

**animator becomes a front end over blits (2026-11-25).** Its start/cancel/replace API stays.
Underneath, every command turns into a blits schedule (cues, retargets, roles, fades) rather than
scheduling of its own. The condition is that animator's test suite passes unchanged. A behavior
that fails it is fixed in blits, or its loss is stated and decided.

## Scope: weasel is an engine

weasel is not a utility library, and it is not a depository for features
surgically cut out of an app and cloned in. It is an engine. Features get added
because the engine should have them.

**Correctness comes first (2026-12-18).** "Does this make the engine more correct?" is the primary
consideration in any change, ahead of compatibility, the size of the change, speed, and convenience.
A breaking change to public types is fine where it fixes a concrete wrong behavior.

**Do not gate a feature on finding a consumer for it.** "Who is the second
consumer?", "wait until a real app asks", "this doesn't earn a package yet",
"defer until a concrete use case appears" — none of these are arguments here,
and none of them should appear in a spec, a TODO entry, or a recommendation.
Consumer pressure is not the input. Mike decides when a feature goes in.

Nor is release overhead an argument: version churn, package count, bump
blast radius, and maintenance surface are not reasons to scope something down.
weasel has no SLAs.

What *is* fair to argue: that a design is wrong, that a foundation is missing
underneath it, that two things should be one thing, or that the work is bigger
than it looks and should be split into arcs. Argue the engineering, never the
demand.

When a feature does go in, design it as engine surface — general and composable
on its own terms — not as the minimum some demo happened to need.

## What gets its own package

**Plan for two consumers at once: a composer and its player (2026-11-25).** A common shape is a
full authoring app (an editor, a timeline, a level builder) that takes in most of weasel, beside a
distributable player for what it makes that ships only the runtime pieces. So package lines are
drawn where a player would cut: playing, rendering or loading a document must not pull in authoring
(editing, tools, chrome, prefs, devtools), and a feature split into "runtime" and "authoring" halves
puts them in separate packages or subpaths rather than one barrel. A design that forces a player to
install the composer's dependencies is wrong on these grounds alone.

A package either exports functionality that does not need the rest of weasel
(`geom`, `paint`, `stroke`, `renderer`), or is an obviously well-defined
functional area (`minimap`, `parallax`, `diagram`). Code that needs core and is
neither stays in core: `usePoseRun` was kept there on 2026-10-11 for this
reason. The aim is a smaller core, but not at the cost of a cluttered package
list.

A tool lives in the package that owns the action it binds. A tool is a
declarative shell over an action, so it leaves core only with its whole action
family, and only into a package that qualifies above. A package that ships
tools also ships `ToolSet`s naming them (editing's `SHAPE_TOOLS`, path-tools'
`RESHAPE_TOOLS`) and a hook that builds them all (`usePathToolsTools`).

Every package's manifest declares `weasel.tier`: `base` (core depends on it), `core`, `plugin`
(high-level functionality a canvas takes in through core's or the renderer's extension points), or
`other`. `npm run check:tiers` holds `base` to core's dependency closure and a `plugin` to reaching
core or the renderer; `npm run graph:packages` draws the result.

**The preferences engine stays in this repo, behind a boundary (2027-01-01).** A repo of its own was weighed and
dropped: an internal boundary serves as well. `prefs-kernel` depends on nothing (`check:react-free`), and
`check:tiers` holds each package in the family to the siblings it may bring along.

**A family is a directory in `packages/` with no `package.json` of its own, holding packages under their full names**
(2027-01-01): `packages/prefs/` holds `prefs`, `prefs-kernel`, `prefs-schema`, and `prefs-editor`, and `packages/diagram/` holds
`diagram`, `diagram-elk`, and `diagram-formats`, so a package's directory name is still its npm name without the scope. It groups
related packages behind one boundary: `FAMILIES` in `scripts/lib/package-tiers.mjs` lists what each may depend on, and
`check:tiers` fails on anything else. It does not cut test runs, which follow imports. A new family takes a `packages/<family>/*`
entry in the root `workspaces` and a `FAMILIES` entry. A script that lists packages or reads one out of a path asks
`scripts/lib/package-dirs.mjs`.

## Todo list

Active todos live in `docs/TODO.md`; the ones about a cost (runtime time, frames, allocations and
memory, or how fast the suite and dev servers run) live in `docs/PERF.md`, under the same tags.
Consult both when planning new work or picking up a task.

**Never read `docs/TODO.md` whole** (66 KB). Search it — `grep -n '(P2)'`, `grep -n '\[agent\]'`, a
keyword — and read only the lines around a hit.

When work merges, update `docs/TODO.md` or `docs/PERF.md` in the same change — retire the entry, or
rewrite it around what is actually left. An entry describing work that shipped is
worse than no entry: a reader plans against it. Don't reintroduce a summary index
at the top: the one that used to live there drifted to listing 21 of 41 P2s, three
of them P3s, because nothing recomputes a hand-maintained copy. `grep '(P2)'` is
the index.

**The list exists to shrink: finish entries, don't narrow them.** Open entries fell from 222 to
109 between 2026-09-01 and 2026-10-01, then were back at 219 by 2026-10-16, because work kept
filing about as much as it retired. So:

- **Finish what you pick up.** A minor follow-up on an entry is done in the same pass, never
  appended to it. "Rewrite around what is left" is not done; it is a reason to keep going.
- **Fix what you find.** A bug or gap met along the way is fixed then. File one only when it is
  genuinely too big for the pass, and the report says why for each.
- **An audit produces fixes, not entries.** Never file a sweep's findings wholesale.
- **Every entry says when it closes**: a number or a condition. Meet it and retire the entry.
  An improvement that falls short leaves the entry as it was, apart from its new measurement.
- **A report leads with the net count**: "TODO 121 → 108".

**Weight the last open items in a mostly-done section above their P-number.**
When a section is mostly landed work kept as context for a few open entries,
finishing those lets the whole section be deleted, so rank them ahead of
same-priority work elsewhere when recommending what to pick up.

## Plans

A plan is scaffolding for work in flight. **When the work merges, delete the
plan** — `git log` is the archive, and a plan that outlives its branch becomes a
confident description of a codebase that no longer exists. Never leave a merged
plan on disk: its unchecked boxes read as open work, and nothing recomputes them.

Don't write completion notes (`*-done.md`). "What landed" belongs in the commit
message, and the changeset if it has one.

A lesson worth keeping past the merge goes in this file or a design doc, and only
if it clears the bar in "Comment sparingly" below: not derivable from the code,
still true, and costly to rediscover. Verify it against the tree before writing
it down — most such lessons cite paths that have since moved.

## Releases: honest changeset levels, the release level set when versioning

**A plain fix takes no changeset**: one that corrects a defect and does nothing else a reader must act on says what
now happens in its commit's trailers, `Fix-note: <one sentence>`, and is listed on the site's Releases page only
("Plain fixes" in `docs/releasing.md`). Everything else takes a changeset.

**Write each changeset at the level semver gives the change**: `patch` for a fix that moves pixels or data,
`minor` for new API, `major` for a breaking change. Never write a lower level to
keep a release small (2026-11-11).

What a release ships as is chosen when versioning, not by the changesets:
`npm run version-packages -- --bump <patch|minor|major>` sets every package's
next version at that level, and is `patch` without the flag; each changelog
entry stays under its own changeset's level. Every package is
in one changesets `fixed` group, so one level moves every package; weasel reached
1.0.0 by accident on 2026-08-12, from two `major` changesets an unrelated release
consumed. So **`--bump minor` and `--bump major` are Mike's calls**, made in the
message where he makes them, and never inferred from the changesets.

If a change is genuinely breaking or genuinely additive, say so in the
changeset *prose*. The words are what a reader acts on; the number can always
be raised deliberately later. Don't otherwise discuss the number.

Whether a publish really landed, and how to check: `docs/releasing.md` ("Checking a publish").

**Read "Writing a changeset" in `docs/releasing.md` before writing one.** One change per changeset,
a title saying what a consumer sees, and a closing `<!-- entry: … -->` marker naming its tags;
`npm run check:changesets` checks them by hand (no gate or CI runs it, 2026-12-25), and
`version-packages` refuses a changeset with no marker. An audit or TODO pass that fixes five things makes
five commits, each with its own `Fix-note:` or changeset. Leave `pick` alone: highlights are chosen at release time with `release:pick`.


## Package manager

npm is the package manager: `package-lock.json` is the committed lockfile and `workspaces` lives in `package.json`. pnpm 10 ignores the `workspaces` field and links no workspace package, so it cannot install this repo; `pnpm-lock.yaml` is gitignored so a stray one never lands. Don't introduce `pnpm-workspace.yaml`, `preinstall` hooks blocking npm, or `workspace:*` deps without an explicit decision to migrate.

## Reference implementations

When building new tools, read these first:

- **`packages/core/src/tools/builtin/hand/useHandTool.ts`** — the smallest declarative tool: one binding routing a drag to the `viewport.dragPan` action, with `axis` and `inertia` passed as thunked params. No ops, no adapter. Start here.
- **`packages/editing/src/tools/rect/useRectTool.ts`** — canonical pattern for tools that create scene objects. A tool is a *declarative shell*: it declares `bindings` (`{ kind: 'drag' } → actionId: 'insert'`) and nothing else. The dispatcher owns the gesture, `insertAction` owns the live preview and the commit, and the `insert` dep mints the node. Consumers wanting a custom node factory override the dep (`useDepSource('insert', …)` or `<SceneCanvas insertNodeFactories>`), **not** the tool.
- **`packages/editing/src/tools/polygon/usePolygonTool.tsx`** — the same, plus the two things a tool with its own state needs: a tool option (its side count, which `insert` reads as a tool option, so a change mid-gesture reaches both the preview and the commit) and `ToolDef.actions` for actions the tool owns (here the one that steps the side count). Declare those on the def; a tool hook must not call `useAction` itself, because it may run above the `<ActionsProvider>` and the registration will silently no-op.

Do **not** write a tool that runs its own gesture (`useDragRect`) and commits with `ctx.applyBatch([ops.insert(...)])`. That was the previous guidance here, and the code it pointed at had been dead for some time — see the 2026-07-27 layer-audit handoff.

## Module shape

**A helper takes what it reads and returns what it produces. No module takes
another's scratch whole.** A function handed a 28-field bag can be moved to
another file and is no more separate for it. Split an action's state by when it
changes — captured at press and readonly, replaced each frame, or private to one
behavior — and pass each function the part it uses.

`npm run check:size` reports a source file over 400 lines or a function over
120. It is advisory and never fails a run (2026-12-03); split what it reports anyway. Files already over are recorded in `scripts/check-size.allow.json`, and an
entry only comes down: `npm run check:size -- --update` lowers it after a split
and never raises it.

## Architectural changes ship with before/after numbers (2026-11-19)

A change to how the engine works, rather than what it offers (the render walk, an index, a cache,
the scene's change tracking, a renderer pass, how ops apply), is benchmarked before and after on the
same fleet node and its report states the impact. That means the win it was made for and the
overhead it adds where it can't help (small scenes, the edit path, memory), with raw runs on disk
and measured figures marked apart from estimated ones. Perf jobs go to the fleet one at a time
(`--kind bench`). A regression past noise is stated and either removed or argued in the same change.

## Frame loops

Every frame loop runs behind `useVisibleRaf` (`@weasel-js/react`), never a bare
`requestAnimationFrame` or `setInterval` — `npm run check:frame-loops` fails the
build on one, and on a second use in a file its allowlist names. A
loop that measures elapsed time also needs `onResume` to rebase its clock, or an
hour in a background tab arrives as one hour-long frame and it reports that as
real. Full rule: `docs/proposals/2026-08-26-loops-stop-when-unseen.md`.

A timer whose delay is not a constant waits through `after` (`@weasel-js/registry`), which waits out a delay
past 2^31 − 1 ms and never fires on `Infinity`, where `setTimeout` fires both at once. `npm run check:timers`
fails a bare `setTimeout` with a computed delay.

## Drawing icons

Where glyphs live, how code names one, and how a build trims them, and the rules for drawing
one: `docs/icons.md`. Read its "Drawing rules" before drawing or editing any glyph.


## Demo conventions

**A demo is a reference implementation.** Its job is to show the proper way to
build something against this API, so it uses the platform's fundamental pieces —
the scene graph, the gesture system, tools/actions, layers — **wherever they
apply**. A demo that hand-rolls around a kit system is teaching consumers to
hand-roll it too, and that is a defect regardless of how well the demo runs.

Bypassing a system is acceptable in exactly two cases: the example is trivial
enough that the system is genuinely out of scope, or the bypass *is* the point
and the demo's own blurb says so. Anything else gets rebuilt on the system.

Demos under `apps/site/demos/` are **terse and single-purpose** — each one exists to show a specific kit feature in the smallest plausible form. If a demo accumulates code that isn't directly pertinent to the feature it's demonstrating (custom hit-testers when defaults exist, hand-rolled adapter wiring, per-consumer index inversions), treat that as a signal that the kit's defaults / helpers should absorb the boilerplate. Being able to trim a demo or a simple consumer use-case is a legitimate driver for kit changes — there's limited value in showing consumers how to reimplement parts of the kit they could just find in source.

## Worktrees and the fleet

**Work that takes more than one commit, and anything handed to agents, happens in a worktree of
its own and merges to `main` through a batch whose fleet run is green.** The main checkout's working tree
stays clean. A one-commit side request can still go straight to `main`, committed by path. On
2026-10-11 several sessions made 729 commits to `main` from the one checkout, each having run
only its own test files; nothing checked the combination, and a fleet run of `main` failed on
another session's uncommitted stylesheet.

**A batch's run is the only suite-sized run (2026-11-03).** Nothing else gets one: not a pull, not
`main` after it fast-forwards, and not a branch unless the fleet has been idle for the last three
minutes (2026-11-13): `onto jobs --since 3m` lists no running job and none started in that window.
An idle fleet would otherwise sit unused, so a ready branch takes its own `test:fleet` then, and still
goes through the batch run to merge. Here this replaces the global rule of a full run after every
merge to `main`. A pull, merging `origin/main` into `main`, goes straight in with no batch: what origin
adds is the release bot's version bump or work CI already tested. Resolve its conflicts on `main`
itself; the next batch's run covers the result.

**Everything ready to merge shares one fleet run: the batch's (2026-10-30).** A feature branch, an
agent's arc and a quick fix finish on the test files their diff touches, `typecheck:packages` for their
packages, eslint on their named files, `check:size`, and `npm run check:unnameable -- --build <their package dirs>`
(it reads `dist`, so unrun it waits for the batch's postbuild), then report ready. Only one short test file runs locally at a
time, with `--maxWorkers=1`, and never in a loop or from parallel agents: assume something important is running on this
machine. More than one file, or any that takes minutes, goes to the fleet as one job (2026-12-04): the test files go to the fleet as one `onto do --kind test` job or as `npm run test:fleet` on the branch, which runs only the files that use
what it changed, by imported name, less those the pass ledger has seen pass unchanged (`docs/fleet.md`; never with `--full`; it does not stand in for the batch run). On 2026-11-26 a stream
of single-file local runs, with agents briefed to do the same, took the controller to a load average of 500. Every
brief to an agent says this up front.
Quick fixes from a `docs/TODO.md` pass go in as one commit each; grouping them is the agent's call,
not Mike's, and the report says which went in. The controller merges every ready branch and fix into
one `batch/<date>` branch in a worktree, and runs `npm run test:batch` once on its tip, which runs
`test:fleet` (with the `gate` project) and `test:fleet:postbuild` at once on separate nodes; it covers the whole batch, since a branch run selects tests
from the diff against the merge-base. Green, `main` fast-forwards to that tip, and that run is
`main`'s post-merge run, since `main` is then the commit it tested; delete the batch's branch and worktree then, and those of every branch in it. Red, the failing file says whose it
is: fix that branch or drop it, and rerun the batch. Hold a ready branch for the next batch rather
than running one for it alone, unless the fleet is idle as above; a batch touching a `triggers` path, dependencies or build tooling gets a
full run, which is one more reason to fold such a change in rather than run it separately. The
`gate` project runs typecheck, lint and every check at once, so it runs only inside a fleet run; on a
fleet node, `npm run checks:gate` runs the same checks outside vitest (a skulkr fixer's last step). Perf measurements
are not test runs and still go to the fleet, one job at a time. On 2026-10-30, seven agents each
finishing with a branch run and then a run of `main` per merge put 2–3 suite-sized runs behind every
change.

**No suite-sized run goes out until every test in it has been seen passing (2026-11-20).** A batch merged with
anything unseen since its last green tip (`main`, another branch) first runs `npm run test:fleet -- HEAD --since
<green sha>`, which selects only what changed since; the batch run then confirms rather than discovers.

**A failed fleet run is fixed locally, every failure of it, before the next one goes out.** Rerun each
failing test file on its own here (`--maxWorkers=1`) until it passes, and each failing gate step as the
step's own command, the whole of it: `lint -w <pkg>` is every check that script chains, not eslint on
the files you touched. A failure that cannot run here (a `browser` test) goes back to the fleet alone,
by its file, before the batch run does. On 2026-10-30 a batch took three suite-sized runs, the third
for a design-token check inside labkit's `lint` that the local pass had skipped.

**A fleet run tests a commit: `npm run test:fleet`, never a bare `onto test`.** `onto test` ships
the working tree, so from a checkout someone else is editing it tests their half-finished files
and blames the commit. `test:fleet` checks the commit out into a throwaway worktree first. Run
it on the branch before merging and on `main` after. `onto` keeps one tree per repository on a
node and every worktree syncs into it, so a run counts only if its log has `fleet-tree: N changed
path(s) match <sha>` and that gate test passed rather than skipped. The sha comes with the job,
never from the tree (`armTree` in `scripts/lib/fleet-tree.mjs`), so two branches can run on one node
at once: the later sync fails the earlier run, naming both commits. Give each run a log file of its
own, named for its branch: subagents of one session share its scratchpad, and on 2026-10-21 two of
them wrote `fleet2.log` over each other and each read the other's run as its own. `scripts/fleet-tree.setup.ts`
checks each node's tree, so a sharded run (`npm run test:fleet -- HEAD --spread 0`) prints that
line once per shard. A run whose tree another sync moved before it finished ends with `fleet-tree:
the tree changed during the run (…); this run is void`, after the summary: none of its failures are real. Sharding is not a way to make a run faster: each of its slices starts vitest
afresh, and on 2026-10-20, with only teitou free, it took 11.4 min and 132 core-minutes where an
unsharded run took 4.5 and 35. A run starts the `browser` project beside the rest whenever the node's idle
cores, less 3 kept for it, leave jsdom at least 4 workers and its GPU is at most 30% busy
(`scripts/vitest-overlap.mjs` prints its reading); that saved 16–23% on 10-, 14- and 18-core nodes on 2026-10-21. The reserve came from
`scripts/bench-overlap-reserve.mjs`, whose runs are in `scripts/bench-overlap-reserve.runs.jsonl`. On
10 cores or more each of the browser project's tabs gets a Chromium of its own, 12 beside the rest
and 18 alone (`scripts/lib/browser-shape.mjs`, 2026-11-07), or fewer where the node has fewer cores or less than
3.5 GB of memory for each: 18 beside the rest took CPU from the jsdom
projects, which finish last, and slowed the suite.

**Nothing outside the batch's runs gates a merge (2026-11-03).** A compatibility check (another Node
version, another platform) runs on GitHub CI if it runs at all, never on the fleet and never before
a merge; its failure is a TODO entry, not a blocker. Node is `.nvmrc`'s 24 only: CI's matrix and
the fleet's Node 22 run are gone, and `engines` promises `>=24`.

**A dev server on this machine starts through emilia (2026-11-16):** `emilia up dev:forge` (or
`dev:draw`, `dev:kit`) from the checkout holding the change, never `npx vite` or `npm run dev:*` in a
background shell. emilia reuses a running server, keeps it past the session, and lists it in `emilia ls`;
`emilia down` stops it. `npm run dev:fleet` serves from the fleet instead, when this checkout can't.

What a branch run selects, the gate, `test:fleet:postbuild`, the draw view checkout and
`dev:fleet`: `docs/fleet.md`.


## Test and typecheck commands

Every test runs under the root vitest config's projects: `npx vitest run --project=core <file>`
from the root, or `npm test -- <file>` inside a package, which runs its files from the root under
whichever projects own them (`scripts/package-test.mjs`). `npm test` at the root runs every project but `gate`.
`packages/text` and `packages/bidi` run under the `weasel-ui` project, not `core`.
`npm run check:test-projects` prints which project owns each directory, and fails on a test file no
project collects.
A check that needs a real browser — layout, real IndexedDB, CSS jsdom can't resolve — is a
`*.browser.test.{ts,tsx}` file, not a story `play`: the `browser` project runs it in headless
Chromium (`npm run test:browser`, part of `npm test` and CI).

Typecheck is `npm run typecheck`. It runs two programs: the root `tsconfig.json`, and
`packages/tsconfig.json` for every `*.browser.test.*` file, which the root one excludes because
those use `@vitest/browser`'s matchers and the rest use jest-dom's — the two declare
`toHaveTextContent` incompatibly, and in one program load order picks the winner. A bare
`npx tsc --noEmit` checks only the first, and with the wrong compiler: both scripts run
TypeScript 7 (the `typescript-7` alias), while `typescript` stays on 6.0 for typescript-eslint,
typedoc and tsup's `.d.ts` build, which need the compiler API 7.0 dropped. `npm run typecheck:packages`
typechecks each package alone under its own `tsconfig.json`, every sibling read from source: the
program an editor shows for a file in that package. Name packages after `--` to check only those.

## Traps

Things that pass every test and are still wrong.

**The git stash stack is shared by every worktree of this repo.** A `stash`/`pop` pair run in one
worktree can pop another session's work into it. Use a throwaway worktree for a baseline instead;
if you must stash, `push -u -m <tag>`, `apply` by SHA, and drop your own entry by tag.

Read the file for the area before changing anything in it:

| Touching | Read |
|---|---|
| the renderer, shaders, paints, the batch, GL tests | `docs/traps/rendering.md` |
| jsdom or browser tests, test helpers, perf loops | `docs/traps/testing.md` |
| tokens, themes, stylesheets, `:where()` defaults | `docs/traps/css-theme.md` |
| package exports, `.d.ts`, vite config, dev servers | `docs/traps/build-dev.md` |


## States every feature has to work in

Most of weasel's recurring defects are a feature that works alone and fails in a state nobody tried it in. Before building or changing a feature, say what it does in each state below,
and in two at once, and test the ones it can meet:

- mid-gesture or mid-edit, including a second pointer, a cancel, and the target changing under it
- nested, grouped, or cloned
- replaced, remounted, or handed new props after mount
- hidden, locked, disabled, or read-only, including becoming so partway through
- zoomed, rotated, mirrored, or far from the origin
- driven by keyboard, and where focus lands after
- undone and redone
- right-to-left, vertical, or non-Latin text

Where several readers must agree, prefer one test over random scenes to a test per case, as the drawn-walk
differential test does.

## Terminology

UI words have specific referents — don't conflate them:

- **workspace** — the striped/gray area surrounding the rendered page. In WeaselDraw this is `.wd-canvas-host`; in ToolkitBuilder there's no separate host so the `<canvas>` element itself plays this role.
- **canvas** — the HTML `<canvas>` element. In WeaselDraw it fills the workspace, and the page is one layer drawn on it; in ToolkitBuilder the canvas spans the visible area.
- **document** / **page** — the white paper drawn on the canvas, at world (0, 0) and the paper size (`paper.width × paper.height`). When the user says "document" they mean the page, not the canvas element.
- **scene** — the kit-owned tree (`Scene<TData, TLayer, TPose>`). Logical, not visual. Don't say "scene" when you mean "document" or "canvas".
- **group** — a structural `GroupNode` (`kind: 'group'`). The real Cmd+G group; `group`/`ungroup` create/dissolve a group and reparent the selection under it; round-trips to SVG `<g>`. Persistent and id-bearing. **Not** a membership list — there is no membership "group" type (the old `Group`/`GroupAdapter` was removed in 2026-06).
- **selection** — the transient, immutable set of active ids (`SelectionApi.get()`/`set()`). "Operate on these N as a unit" with no persistence and no id; not a scene entity. Don't reintroduce a persistent membership-list "group" — a saved selection is just a consumer-held `string[]` passed to `selection.set`. See `docs/taxonomy.md` ("Group vs Selection — not the same axis").
- **params** — the settings-editing surfaces as a family: `PropertyPanel`, `Prefs` and labkit's `ControlPanel`. Not a component. The `--wzl-params-label-*` properties are named for it; see `docs/conventions.md` ("Panel labels").

When positioning HUDs / overlays, pick the right anchor: "inside the workspace" means `.wd-canvas-host`'s rect, and "on the page" means the paper's rect on the canvas, which moves with the view.

## Gesture / action / interaction taxonomy

Before making API changes (renames, new fields, new exports) touching anything named `gesture`, `action`, `interaction`, `binding`, or the dispatcher/routing layer, **read `docs/taxonomy.md` first**. The terms have specific referents that are easy to conflate:

- **Gesture** = form of input (click, drag, wheel, keystroke, drag-rect, drag-radial) — *how* input arrives.
- **Action** = user-intent operation (move, marquee, lasso, resize, rotate, insert, delete) — *what to do*.
- **Interaction** = a gesture composed with an action (the binding).

Don't name a field `gesture` if its values are action-shaped (`'move'`/`'marquee'`/etc.), or vice versa.

**The dispatcher is not canvas-only.** `useGestureDispatcher` mounts on any element — labkit's
overlays, `SegmentedBar`'s sweep row — and it already settles who owns a press: which surface hears
it, which binding wins (view, tier, specificity, context, then registration order), and that one
gesture runs one action unless that action hands it on. Before writing a pointer handler or a
component for a new way of dragging, ask whether it is an action bound to an existing gesture on a
dispatcher; usually it is, and the new code is the action. The ranking and the press-ownership
rules are under "Interaction" in `docs/taxonomy.md`. Two things that bite: a spec with no `mods`
matches only an unmodified input, and an ongoing action whose `start` returns an empty handle
hands the drag to the next candidate rather than taking it.

## Key concepts

- **Tools** declare bindings from a gesture to an action and handle nothing themselves. The action reads its `InvocationCtx` (world and screen point, modifiers, deps) and either moves the viewport or writes to the scene with ops.
- **Ops** are the scene-mutation primitive, built by `@weasel-js/core/ops` (`ops.insert`, `ops.delete`, `ops.setPose`, etc.). Always prefer ops over direct adapter calls so changes are undoable.
- **`useDragRect`** is a spatial input primitive (user draws a rectangle). It is not an insert mechanism — tools decide what to do with the bounds.
- **Scene vs adapter**: `Scene<TData, TLayer, TPose>` is the kit-owned tree. `adapter` is the low-level contract actions use for mutation. `SceneCanvas` synthesizes an adapter from the scene so you rarely touch the adapter directly.
