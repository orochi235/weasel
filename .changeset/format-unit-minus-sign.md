---
"@weasel-js/quantity": major
"@weasel-js/prefs-kernel": major
"@weasel-js/guides": patch
---

`formatUnit`, `formatScoped`, `formatAxes`, and a linear pref unit's `format` write a negative value with U+2212 (`MINUS_SIGN`), as the `unit` display kind does, so a ruler's negative ticks and a `unit()` readout show the same sign.

Code that reads this text back with `Number()` or `parseFloat` gets `NaN` for a negative: parse it with `parseSignedNumber`, or replace `MINUS_SIGN` with `-` first.

```ts
formatUnit(-60, 'ft', IMPERIAL_INCHES); // '−5ft' (was '-5ft')
```

<!-- entry: breaking fix visual -->
