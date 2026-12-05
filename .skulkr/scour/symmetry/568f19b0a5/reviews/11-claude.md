## A modified press on a guide handle has no pointerDown/click binding, though its drag has one
- where: packages/symmetry/src/controller.ts:170 (createSymmetry, contribution.bindings)
- scenario: the drag binding is declared with `mods: ANY_MODS`, but the `pointerDown` and `click` grab bindings declare no `mods`, and a spec with no `mods` matches only an unmodified input (root CLAUDE.md, "Interaction"). Shift is the documented way to hold the axis to 15° steps (handleDrag.ts doc), so the user holds Shift and presses the angle knob. The drag is claimed, but the press's pointerDown, and a Shift+click that never becomes a drag, match no symmetry binding. That is exactly the case the comment above them says needs a binding, so the press falls to whatever the grab bindings exist to stop (for example a select tool's Shift+click on a shape under the handle). Expected: the grab bindings match any modifiers, as the drag binding does.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts
- size: line
- cause: `mods: ANY_MODS` missing on two of three bindings
- confidence: likely

## The guide computes the active group's reach on every draw and hover hit-test, through an unbounded product of nested copies
- where: packages/symmetry/src/frames.ts:70 (reachFrom), packages/symmetry/src/controller.ts:150 (guide source `current`)
- scenario: `current()` calls `reachFrom` on every `draw` and every `hitTest`, so on every pointer move over the canvas, for every kind. Only the angle knob of mirror/both/kaleidoscope reads `reach` (guide.ts `guideHandles`). `reachFrom` builds `copies.flatMap(m => [m, ...own.map(k => multiply(m, k))])` for each nested copying group, so the list's length is the product over nesting levels. Up to 4096 copies per wallpaper means a wallpaper nested in a wallpaper inside the active group builds about 16.7M affines, and then transforms 4 corners per descendant through each, on every hover. Even one nested wallpaper with 4096 copies and 100 shapes is about 1.6M point transforms per pointer move. Expected: reach is computed only when a knob uses it, cached per scene change, and the copy product is capped.
- evidence: read
- severity: low
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/controller.ts
- size: function
- cause: uncached, uncapped per-event recompute
- confidence: sure

## A fine wallpaper lattice sorts up to ~1M points on every copiesFromPose call
- where: packages/symmetry/src/wallpaper.ts:93 (latticePoints)
- scenario: the step and row handles let `spacing` and `rowSpacing` go down to 1 world unit (`Math.max(1, …)` in handleDrag.ts). With the default 720×480 extent, that puts about 346k lattice points in the extent, under `SEARCH_BUDGET`. Every call then builds all of them, copies them and sorts them by `Math.hypot` to keep 4097. `copiesFromPose` → `symmetryTransforms` → `latticeOf` runs this, and the renderer calls it several times a frame (buildSceneTree, copiesAbove, sceneVisibility), so the canvas stalls for hundreds of ms per frame while the group is on screen. Expected: select the nearest `limit` points without a full sort (or search outward from the center's indices and stop at `limit`), or cache by spec.
- evidence: read
- severity: low
- size: function
- cause: full sort of the over-budget set on every call
- confidence: likely

## Files read
packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 3 findings, files read: 11 -->
