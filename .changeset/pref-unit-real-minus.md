---
'@weasel-js/prefs-kernel': major
'@weasel-js/prefs-schema': major
---

A pref unit's `format` writes a negative with the real minus sign, U+2212, unless the unit brings its own `format`.

Code that reads that text back with `Number` should use `toDisplay`, which answers the number:

```ts
// before
Number(unit.format(stored));
// after
unit.toDisplay(stored);
```

<!-- entry: breaking visual -->
