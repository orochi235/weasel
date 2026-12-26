---
'@weasel-js/prefs': major
---

A condition in words writes a negative with the real minus sign, U+2212: `is at least −5`.

Code that compares `printOperators`' text with a hyphen in it needs the new sign:

```ts
// before
printOperators(test) === 'is at least -5';
// after
printOperators(test) === 'is at least −5';
```

<!-- entry: breaking visual -->
