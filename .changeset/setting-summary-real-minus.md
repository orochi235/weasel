---
'@weasel-js/labkit': major
---

A setting's one-line summary and a sweep's labels write negatives with the real minus sign, U+2212.

Code that reads `summarizeValue`'s text back should read the value it was given:

```ts
// before
Number(summarizeValue(value));
// after
value;
```

<!-- entry: breaking visual -->
