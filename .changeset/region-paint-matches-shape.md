---
'@weasel-js/core': major
---

An affordance region's type accepts only a paint its shape can be drawn with

`'square'` goes over a `point`, `'annulus'` over an `annulus`, and `'custom'` over any shape. `AffordanceRegion` is now a type rather than an interface, so an interface can no longer extend it when it names `shape` or `paint`; build on `AffordanceRegionBase` instead. A helper that returned `AffordanceRegion['paint']` names the paint for its shape:

```ts
function markPaint(): PointRegionPaint { … } // or AnnulusRegionPaint, CustomRegionPaint
```

<!-- entry: breaking api -->
