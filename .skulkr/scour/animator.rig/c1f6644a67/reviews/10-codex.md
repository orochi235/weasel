# animator_2 single-pass review

Reviewed the 11 files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Rig transforms, inverse kinematics, skin weights, stagger lifecycle, and row motion | 1 |

## ANIMRIG-01 · P2 · A stretched parent can make a reachable IK target look unreachable

`packages/animator/src/rig/solveIk.ts:184` treats the sum of the links' current skeleton-space lengths as an upper bound on reach. A parent with nonuniform scale changes those lengths as its descendants turn. For two unit links under a parent with scale `(2, 1)`, start with both links pointing up and aim the tip at `(3, 0)` relative to the root pivot. Their initial skeleton-space lengths sum to 2, so the solver takes the unreachable branch. Straightening them toward the target places the tip at `(4, 0)`. In the parent's frame, two unit links at opposite angles with cosine 0.75 reach `(1.5, 0)`, which maps to the requested `(3, 0)`. The early exit prevents the solver from trying a bend for this reachable target.

Evidence is from tracing the branch and checking the geometry with a read-only calculation. No rig tests ran. Stopped after the requested single pass.
