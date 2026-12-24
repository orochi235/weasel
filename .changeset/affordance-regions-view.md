---
'@weasel-js/core': major
---

An affordance's `regions(state, view)` is handed the view it is painted or pressed in, so chrome left out at a zoom is left out of the slops and hitbox overlays too

An affordance that ignores `view` needs no change. Code that calls `regions` itself has to pass the view:

```ts
affordance.regions(state);       // before
affordance.regions(state, view); // after
```

<!-- entry: breaking fix -->
