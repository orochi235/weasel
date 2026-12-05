# symmetry: blind review findings

## A press on a guide handle with Shift (or any modifier) held at pointer-down is dropped, so a Shift-constrained handle drag never starts
- where: packages/symmetry/src/controller.ts:170 (createSymmetry, contribution.bindings)
- scenario: the user holds Shift, which `createSymmetryHandleAction`'s doc gives as the 15° constraint, and presses the angle knob, then drags. The guide's `hitTest` returns an `exclusive` claim, so only bindings that consult the affordance are eligible. The drag binding takes `mods: ANY_MODS`, but the `pointerDown` and `click` bindings have no `mods`, and a spec with no `mods` matches only an unmodified input. With Shift down, nothing eligible matches at pointer-down. Commit 43441bfee3 added these bindings because "the handle's exclusive claim dropped a press nothing bound at its pointer-down stage", so the press is dropped (a dev warning names the owner) and the knob does not move. Expected: the drag runs and snaps to 15° steps. Pressing Shift only after the drag has started does work, because `snapMods` is read on each move.
- evidence: read (controller.ts bindings; docs/taxonomy.md:219-227 and ":605" on exclusive claims; `git show 43441bfee3` message)
- severity: medium
- fix: packages/symmetry/src/controller.ts
- size: line
- cause: pointerDown/click specs missing `mods: ANY_MODS`
- confidence: likely

## The guide recomputes `reachFrom` on every draw and every pointer-move hit test, for every kind, at a cost equal to the product of nested copy counts
- where: packages/symmetry/src/controller.ts:150 (guide source `current`), packages/symmetry/src/frames.ts:55 (reachFrom)
- scenario: `current()` calls `reachFrom` unconditionally. Both `draw` and `hitTest` call it, and `hitTest` runs on every hover move. `reach` only places the angle knob, which exists only for mirror, both and kaleidoscope, yet it is computed for repeat, wallpaper, point and radial too. `reachFrom` composes the copy lists of nested groups (`copies.flatMap(m => [m, ...own.map(...)])`) and recomputes `worldPoseOf` and `copiesFromPose` for every descendant each time. With a wallpaper group (up to 4096 copies) nested inside another wallpaper inside the active group, one hover move builds about 4097² ≈ 16.8M affines, times four corners per descendant, and the canvas freezes on pointer move. A single nested wallpaper still costs about 4097 × corners × descendants on each move. Expected: compute reach only for kinds with a knob, and cache it per scene change rather than per pointer event.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/frames.ts
- size: function
- cause: unbounded nested-copy product recomputed per pointer event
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

<!-- done: 2 findings, files read: 11 -->
