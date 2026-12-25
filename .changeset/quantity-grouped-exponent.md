---
'@weasel-js/quantity': major
---

`parseNumber` refuses an exponent written with group separators: `1e0,003` is NaN rather than 1000

An exponent is plain digits. Text that grouped one, which no formatter writes, read as a different number than it shows.

```ts
// before
parseNumber('1e0,003', undefined, 'en-US'); // 1000
// after
parseNumber('1e0,003', undefined, 'en-US'); // NaN
parseNumber('1e3', undefined, 'en-US'); // 1000
```

<!-- entry: breaking fix -->
