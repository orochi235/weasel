---
'@weasel-js/ui': minor
---

`badgeShapeComposition(shape, params?)` gives the base, base params, effects, and insets a composed Badge shape is drawn from.

A badge given them as `base`, `baseParams`, `effects`, and `insets` draws that shape's outline and effects around a box the same size, so a preset or an editor can start from a named shape without copying its recipe. It returns `undefined` for a shape that is not composed.

Badge's new `insets` prop replaces a `base`'s declared insets: the least the label is padded by on each side, which a base whose outline dips into its box still grows.

```tsx
const c = badgeShapeComposition('cloud')!;
<Badge base={c.base} baseParams={c.baseParams} effects={c.effects} insets={c.insets}>Sale</Badge>
```

<!-- entry: api -->
