---
'@weasel-js/quantity': major
---

`normalizeBands` and `withSeams` take the range's `min` and `max`, and always return bands that cover it

A seam past either end of the range, or behind the seam before it, goes to the nearest place that keeps the bands in
order, so a band can come out empty but never reversed. `withSeams` returns the bands it was given when the list is not
one number per seam.

```ts
// before
normalizeBands(bands, min);
withSeams(bands, seams);

// after
normalizeBands(bands, min, max);
withSeams(bands, seams, min, max);
```

<!-- entry: breaking fix api -->
