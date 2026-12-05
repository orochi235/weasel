## A press on a guide handle with a modifier held loses the handle's claim bindings, so Shift-then-drag on a handle can be dropped
- where: packages/symmetry/src/controller.ts:174 (createSymmetry, contribution.bindings)
- scenario: the user holds Shift (the snap constrain for 15° steps, per handleDrag's doc), then presses a guide handle. The drag binding takes `mods: ANY_MODS`, but the `pointerDown` and `click` claim bindings carry no `mods`, and a spec with no `mods` matches only an unmodified input. The comment and diagram's `claimPressBindings` ("keep a port's claim from dropping the press") both say these bindings are what keeps the exclusive handle claim from dropping the press. So with Shift (or Alt/Mod) held at press time, nothing matches the pointer-down: the press is dropped, or other modified bindings under the handle run, when the handle should take it as it does unmodified.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/controller.ts
- size: line
- cause: claim bindings missing `mods: ANY_MODS`
- confidence: likely

## Dragging the angle, step or row handle jumps the value to the pointer on the first move instead of carrying the press offset
- where: packages/symmetry/src/handleDrag.ts:31 (symmetryHandleChange)
- scenario: a press takes a handle anywhere within `hitRadiusPx` (9 px) of it. For `angle`/`step`/`row`, the first frame sets the angle to `atan2(pointer − center)` and the spacing to `|pointer − center|`, not to the group's value plus the pointer's movement. Press the knob 9 px to the side of its 64 px spot and move 1 px: the axis turns by up to about 8°, and a step or row spacing jumps by up to 9 px over screen scale. `unmoved` covers only a pointer back on exactly the press point, so the value goes from the group's own value to the jumped one in one pixel of movement. The `center` handle carries its offset (`origin.center + to − from`), so the four handles answer the same question two different ways.
- evidence: read
- severity: medium
- size: function
- cause: absolute pointer position used in place of a delta from the press
- confidence: likely

## With the snap "hold" modifier, an angle drag goes to the press direction, not the group's angle
- where: packages/symmetry/src/handleDrag.ts:76 (createSymmetryHandleAction start, rotate session)
- scenario: the rotate session gets `theta0: atan2(from − c)`, the direction of the press point. In `packages/core/src/domains/snap/angle2d.ts:56-58`, `mods.hold` pins theta to `theta0`. Press the knob slightly off its axis, drag with hold: the axis moves to the press direction (up to about 8° off) when it should stay at `origin.spec.angle`. For a `row` handle, `theta0` is not the row direction either (`spec.angle + spec.rowAngle`).
- evidence: read
- severity: low
- size: line
- cause: theta0 taken from the press point rather than the handle's own angle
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
