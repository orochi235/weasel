# forge.vite.part2_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered module bindings, native story export detection, package and path handling, plugin lifecycle, and generated prop controls.

## Generated controls let users change the length of a fixed-length tuple

Low severity. Confirmed by source inspection in `packages/forge/src/vite/propTypes.ts` at `shapeOf` and `packages/forge/src/csf/argsToSchema.ts` at `shaped`. A tuple whose items all have the same shape is converted to an array shape. The schema builds a variable-length list from that shape, so a user can add or remove elements even when the component expects a fixed number. Preserve tuple length in the control or skip generation for tuples the control cannot represent.
