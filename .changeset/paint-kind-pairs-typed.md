---
'@weasel-js/renderer': major
'@weasel-js/paint-kinds': major
'@weasel-js/core': major
---

A paint kind with half of a conversion pair no longer typechecks

`toLocalUnits` with `toBoundsUnits`, and `stopsOf` with `fromStops`, are each both or neither, as registration already
required. `PaintDrawKind` and `PaintKindEntry` are now type aliases, so an interface cannot extend them; intersect
instead:

```ts
type MyKind = PaintKindEntry & { extra: string };
```

Their parts are exported as `PaintDrawSlots`, `PaintUnitConversions`, `PaintEditorSlots`, and `PaintStopConversions`.

<!-- entry: breaking api fix -->
