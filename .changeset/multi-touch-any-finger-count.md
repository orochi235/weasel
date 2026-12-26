---
'@weasel-js/gestures': major
'@weasel-js/routing': major
'@weasel-js/core': major
---

A multi-touch route takes any finger count of 2 or more, so the route `inputRouteOf` writes for eleven contacts parses

`multiTouch(11)` and `multiTouchTap(11)` parse, as any canonical whole number of 2 or more does (`02`, `+3` and `2.0`
are refused). `GestureArgSpec.values` gains a third form, `'count'`, which both gestures' descriptors now carry in
place of the list `'2'` to `'10'`. Code that reads `values` as a list or `'free'` handles the new form:

```ts
const text = arg.values === 'free' ? 'any string'
  : arg.values === 'count' ? 'a count of 2 or more'   // new
  : arg.values.join(' | ');
```

<!-- entry: breaking fix api -->
