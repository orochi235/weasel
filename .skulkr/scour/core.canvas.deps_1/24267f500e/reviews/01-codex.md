# Weasel single-pass review of core.canvas.deps_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 14 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Dependency registration, edit and insert adapters, and region picking | 1 |

## D1. Marquee selection can hit only the clipped-away part of a node

- Where `packages/core/src/canvas/deps/hitTestArea.ts:150` (`regionPickQuery`)
- Severity medium
- Scenario A triangular clip occupies the first quadrant up to the diagonal `x + y = 10`. A rectangular node spans `x=6..10, y=1..6`, and the marquee spans `x=1..9, y=5..9`. The clip intersects each rectangle separately, but the node and marquee meet only outside the clip. The query can select the node even though the marquee touches none of its visible area.
- Evidence Static geometry and source trace. The clip check tests each rectangle separately. The remaining hit check compares the marquee against the unclipped node. No runtime probe.

Stopped after the requested single pass.
