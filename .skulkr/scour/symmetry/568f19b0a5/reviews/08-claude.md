## A Shift- or Alt-held press on a guide handle has no pointerDown or click binding, so the handle's claim no longer covers the press
- where: packages/symmetry/src/controller.ts:170 (createSymmetry, contribution.bindings)
- scenario: The drag binding takes `mods: ANY_MODS` so that Shift can constrain the axis to 15° steps (handleDrag's `snap.constrain`). The `pointerDown` and `click` bindings that stand next to it have no `mods`, and a spec with no `mods` matches only an unmodified input (CLAUDE.md, "Gesture / action / interaction taxonomy"). The comment above them says the handle's claim bars every other binding for the whole press, so its pointer-down and its click each need a binding of their own. With Shift held, a press on the knob, or a Shift-click that never turns into a drag, matches neither of these. The press then behaves as though the handle had no binding for that phase, which is the case the comment says the bindings exist to prevent. Expected: the pointerDown and click bindings accept every modifier, as the drag binding does. diagram does this for a click beside a drag at packages/diagram/src/contribution.ts:166.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts
- size: line
- cause: `mods: ANY_MODS` on the drag binding only
- confidence: likely

## The guide works out the contents' reach over the whole subtree on every hit test and every redraw, with no cache and no bound for nested groups
- where: packages/symmetry/src/controller.ts:150 (guide source `current`), packages/symmetry/src/frames.ts:56 (reachFrom)
- scenario: `current()` calls `reachFrom` each time. The guide's `hitTest` calls `current()`, and hitTest runs on every pointer move over the canvas, so every pointer move walks every descendant and runs `worldPoseOf` and `visualBoundsViaDescriptor` on each. The guide's `draw` calls it again. Copies multiply through nested groups (`copies.flatMap(...)`). Take an active group holding a wallpaper group, which draws up to 4096 copies, with 200 shapes inside: that is about 3.3M `transformPoint` calls on each pointer move. A wallpaper nested inside another nested wallpaper reaches 4096² ≈ 16.8M affines for each corner of each descendant, which effectively hangs the tab. Expected: the reach is cached against the scene version, and the nested copy product is bounded, for example by measuring the subtree's bounds once and transforming only those bounds.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/frames.ts
- size: function
- cause: uncached per-hit-test recompute; unbounded copy product
- confidence: sure

## symmetrySpecOf and symmetryGroupSpec hand out DEFAULT_SYMMETRY's own `extent` object
- where: packages/symmetry/src/group.ts:46 (symmetrySpecOf), packages/symmetry/src/group.ts:107 (symmetryGroupSpec)
- scenario: Both `{ ...DEFAULT_SYMMETRY }` and `{ ...DEFAULT_SYMMETRY, ...opts.symmetry }` are shallow copies. So whenever the stored spec has no `extent` of its own, the spec that is returned, and the data stored on a new group, hold the same object as `DEFAULT_SYMMETRY.extent`. `DEFAULT_SYMMETRY` is not frozen. A consumer that edits `read(id).spec.extent.width` in place, for example a control bound to the spec it was handed, changes the default for every group created afterward and for every group that stores no extent. The fallback at line 57 already copies the extent (`{ ...DEFAULT_SYMMETRY.extent }`), so these two paths answer the same question two different ways. Expected: copy the extent on every path, or freeze `DEFAULT_SYMMETRY`.
- evidence: read
- severity: low
- fix: packages/symmetry/src/group.ts, packages/symmetry/src/kinds.ts
- size: line
- cause: shallow copy of a default with a nested object
- confidence: sure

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
