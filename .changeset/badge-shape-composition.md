---
'@weasel-js/ui': minor
---

`badgeShapeComposition(shape, params?)` gives the base, base params, and effects a composed Badge shape is drawn from.

A badge given them as `base`, `baseParams`, and `effects` draws that shape's outline and effects, so a preset or an editor can start from a named shape without copying its recipe. It returns `undefined` for a shape that is not composed.

<!-- entry: api -->
