---
'@weasel-js/ui': major
---

Undo after editing two curves through one `SetCurveAdapter` with the same `coalesceKey` restores both curves

A `createSetCurveOp` op's `coalesceKey` now names the curve as well as the key, so edits of different curves never fold into one history entry. The key you passed is still in `op.args.coalesceKey`; code that compared `op.coalesceKey` with it reads the new form:

```ts
createSetCurveOp({ id: 'easing', from, to, coalesceKey: 'drag' }).coalesceKey;
// before: 'drag'
// after:  '["easing","drag"]'
```

<!-- entry: breaking fix -->
