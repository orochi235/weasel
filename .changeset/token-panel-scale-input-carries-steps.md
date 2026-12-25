---
'@weasel-js/ui': major
'@weasel-js/labkit': major
---

`TokenPanel`'s `onScaleInput` carries the steps to put back when a drag returns its rule to the start, so a canceled drag leaves no overrides behind

A host that regenerates a scale's steps as overrides and passes `onScaleInput` alone was left with those overrides after Escape. Now, when the rule is back where the drag began, `onScaleInput` gets a third argument: each generated step's state from the drag's start (its override, or `null` for none). Apply it in the same preview. `onInput` is no longer sent that list, so a host that relied on it must read `steps` instead:

```tsx
// before
onScaleInput={(group, scale) => preview(regenerate(group, scale))}
// after
onScaleInput={(group, scale, steps) => preview(applyAll(regenerate(group, scale), steps ?? []))}
```

<!-- entry: breaking fix -->
