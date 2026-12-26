---
'@weasel-js/diagram': major
---

An effect stage writes its negative parameters and values with the real minus sign, U+2212.

Code that reads `formatParam`'s text back should read the control's `value` instead:

```ts
// before
Number(formatParam(control));
// after
control.value;
```

<!-- entry: breaking visual -->
