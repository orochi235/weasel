---
'@weasel-js/diagram': patch
---

`nextStageId`, `nextWireId`, and `nextClusterId` mint an id no stage, group, or wire has, so adding a stage or wire in `EffectEditor` no longer hides a group or crashes the drawing.

<!-- entry: fix -->
