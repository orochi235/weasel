---
'@weasel-js/diagram': patch
---

Adding a stage or wire in `EffectEditor` no longer hides a group or crashes the drawing. `nextStageId`, `nextWireId`, and `nextClusterId` mint an id no stage, group, or wire has.

<!-- entry: fix -->
