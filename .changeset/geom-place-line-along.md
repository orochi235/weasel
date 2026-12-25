---
'@weasel-js/geom': minor
---

`placeLineAlong` lays a line of items along a track shape upright where the line sits, carrying it past a closed shape's seam; `lineCenterAlong` finds where an aligned line's middle falls.

```ts
const center = lineCenterAlong(shape, runLength(widths, 0), 'start', offset, direction);
const { places, drawn } = placeLineAlong(shape, widths, center, { direction, shift });
```

<!-- entry: api new -->
