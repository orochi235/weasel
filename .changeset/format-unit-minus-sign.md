---
'@weasel-js/quantity': major
'@weasel-js/prefs-kernel': major
---

`formatUnit`, `formatScoped`, ruler labels, and a linear pref unit's `format` write a negative with the minus sign U+2212, as the `unit` display kind does

Text they return no longer reads back through `Number()`. Parse it with `parseSignedNumber`:

```ts
Number(formatUnit(-5, 'mm', METRIC_MM, { suffix: false }));            // before -5, now NaN
parseSignedNumber(formatUnit(-5, 'mm', METRIC_MM, { suffix: false })); // -5
```

<!-- entry: breaking fix -->
