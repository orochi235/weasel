---
'@weasel-js/diagram': minor
---

`checkPipeline` reports stages that feed each other in a loop as a `wire-loop` problem.

A run never reaches those stages. There is one problem per loop, control wires included: `EffectProblem`'s new `stages` field lists every stage in it, and `stage` is the first.

<!-- entry: fix api -->
