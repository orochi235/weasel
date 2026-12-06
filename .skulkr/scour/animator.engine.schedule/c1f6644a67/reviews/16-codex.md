# animator.engine_5 single-pass review

Reviewed the nine files in the Skulkr manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Timer and voice clocks, animation registration and retirement, tween endpoints, and target reads | 1 |

## ANIM5-01 · P3 · A failed initial target read can leave a registered animation without a handle

At `packages/animator/src/engine/table.ts:237`, registration adds the animation to the roster before its immediate target show. The target book catches exceptions from the show callback, but evaluates the displayed value first. If the caller's getter or axis conversion throws during that read, registration exits before returning the handle or requesting a frame. The registered animation and its voices can remain attached after the caller receives an error. Registration should retire a partially registered animation if the initial read fails.

Evidence is from tracing registration through `showNow` and `readTarget`. No tests ran. Stopped after the requested single pass.
