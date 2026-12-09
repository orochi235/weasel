# Weasel single-pass review of core.canvas.part2_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 24 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Level-of-detail selection, paint and pick helpers, and canvas registrations | 1 |

## D1. A one-rung level-of-detail override is ignored

- Where `packages/core/src/canvas/lod/lodWalk.ts:135` (`createLodWalk`)
- Severity low
- Scenario Give a group the supported node override `lod: [{ as: 'box', fromPx: 0 }]` to show its box at every size. The walk resolves that rung, then returns no choice because its list contains fewer than two rungs. The group's ordinary content is visited instead of using the configured box.
- Evidence Static trace. The public node override accepts a list with one entry, the built-in box rung skips children, and the choice guard discards that rung before recording it. No runtime probe.

Stopped after the requested single pass.
