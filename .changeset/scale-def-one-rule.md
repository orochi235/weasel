---
'@weasel-js/theme': major
---

`ScaleDef` and `ScaleParams` accept exactly one of `step`, `ratio`, and `factors`, as deriving a scale always has.

The types narrow; what a valid scale produces is unchanged. Remove the old rule's key when changing a scale from one rule to another:

```ts
const { step, ...rest } = linear;
const geometric: ScaleDef = { ...rest, ratio: 1.2 };
```

`LinearScaleDef`, `GeometricScaleDef`, and `ExplicitScaleDef` name the three forms.

<!-- entry: breaking api -->
