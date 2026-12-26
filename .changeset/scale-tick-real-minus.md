---
'@weasel-js/scale': major
---

Tick labels write a negative with the real minus sign, U+2212, so a chart's axis matches the readout beside it.

This covers `formatTick`, `formatNumber`, and the `format` and `tickFormat` of every numeric scale. Code that reads a label back with `Number` needs the sign put back:

```ts
// before
Number(formatTick(value, ctx));
// after
Number(formatTick(value, ctx).replaceAll('−', '-'));
```

<!-- entry: breaking visual -->
