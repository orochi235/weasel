---
'@weasel-js/geom': minor
---

An ARAP solve whose untangling pass runs out of rounds folded traces its result under a new stage, `'fallback'`

So no two steps of a trace share a stage and round. `ArapStage` gains `'fallback'`, and a map keyed by every stage needs an entry for it:

```ts
const label: Record<ArapStage, string> = { /* … */ fallback: 'out of rounds' };
```

<!-- entry: fix api -->
