---
'@weasel-js/labkit': major
---

A loupe's Pixels source shows, picks, and captures the pixel the page shows under the reticle for a canvas in an iframe, fitted with `object-fit`, or mirrored or turned.

`drawSourceLens` takes a `placement` (a `SourcePlacement`, from the new `sourcePlacementIn(source, host)`) in place of `box`, and draws a mirrored or turned canvas in the orientation the page shows it. `sourceBoxIn` still answers an upright rect: the bounds of the part of the bitmap the page shows.

```ts
// Before
drawSourceLens(ctx, { aim, factor, diameter, dpr, source, box: sourceBoxIn(source, host) });
// After
drawSourceLens(ctx, { aim, factor, diameter, dpr, source, placement: sourcePlacementIn(source, host) });
```

<!-- entry: breaking api fix visual -->
