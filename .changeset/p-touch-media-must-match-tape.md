---
'@weasel-js/p-touch': major
---

`renderLabel`, `labelRenderPlan`, `labelGrid` and `printableBand` throw a `RangeError` when the printer's media is for another cassette than the label's tape.

Before, a label laid out for 12mm tape printed with 24mm media loaded took in the scene around the label, and a narrower cassette cropped it. Lay the label out for the loaded cassette:

```ts
const media = (await printer.queryMedia()) ?? Printers.ptP710bt.media(12);
const tape = tapeForWidthMm(media.tapeWidthMm)!;
```

<!-- entry: breaking fix -->
