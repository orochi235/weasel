---
'@weasel-js/quantity': major
---

`formatUnit` and `formatScoped` write a negative with the real minus sign, U+2212, as every other quantity display does.

Text read back with `Number` needs the sign put back; `parseNumber` and unit fields read either sign. Reading the number rather than its text avoids both.

```ts
// before
Number(formatUnit(-5, 'mm', METRIC_MM, { suffix: false })); // -5
// after
Number(formatUnit(-5, 'mm', METRIC_MM, { suffix: false }).replace('−', '-'));
```

<!-- entry: breaking visual -->
