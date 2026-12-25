---
'@weasel-js/diagram': major
---

`many` belongs to a stage's inputs alone: it moved from `EffectPort` to the new `EffectInputPort`, so an output declaring it is a type error.

This breaks types. `EffectStage.inputs` and `EffectStageType.inputs` are `EffectInputPort[]`; outputs stay `EffectPort[]`. Code naming `EffectPort` for an input that sets `many` names `EffectInputPort` instead:

```ts
import type { EffectInputPort } from '@weasel-js/diagram/effect';
const sum: EffectInputPort = { id: 'in', type: 'audio', many: true };
```

A saved document whose output carries `many` still loads; the setting never did anything there.

<!-- entry: breaking api -->
