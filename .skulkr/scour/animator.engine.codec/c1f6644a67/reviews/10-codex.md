# animator.engine_1 single-pass review

Reviewed the eight files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Animation entry points, numeric axes, queued and active voice clocks, and completion lifecycle | 1 |

## ANIM1-01 · P3 · Sparse arrays pass numeric-axis validation with missing values

`packages/animator/src/engine/axes.ts:67` uses `Array.every` to check that every axis is numeric. It skips missing slots. An input such as `[1, , 3]` is therefore accepted as a three-axis numeric value, matching the shape of a dense three-number destination. Tween and physics callers pass those axes to the numeric engine without an initial value for the second axis. Numeric-axis inference should reject the missing slot at the call boundary.

A read-only JavaScript probe confirmed that validation accepts the sparse array and its copy still yields undefined at the missing axis. The downstream path was inspected statically. No animation tests ran.

Stopped after the requested single pass.
