---
'@weasel-js/ui-input': minor
---

`tabBefore(declared, isBefore)` says whether one target comes before another in the tab order `tabSort` makes, for `tabStep` to step from a target out of that order.

```ts
tabStep(order, from, 'next', tabBefore((el) => (el.tabIndex > 0 ? el.tabIndex : undefined), follows));
```

<!-- entry: api -->
