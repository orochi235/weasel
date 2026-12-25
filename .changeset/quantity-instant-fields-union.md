---
'@weasel-js/quantity': major
---

`InstantDisplay.fields` takes a style or single fields, never both, so a display `Intl.DateTimeFormat` would throw on no longer typechecks

The type narrows to `InstantFields`, a union of `InstantStyleFields` (`dateStyle`, `timeStyle`) and `InstantComponentFields` (`year`, `hour`, `timeZoneName` and the rest), both exported with `InstantComponentField` and `InstantSharedFields`, the keys they split. Options that go with either, such as `hourCycle`, `calendar` and `numberingSystem`, stay on both.

```ts
// before: typechecked, then threw when shown
instant({ fields: { dateStyle: 'short', hour: '2-digit', minute: '2-digit' } });
// after: one or the other
instant({ fields: { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' } });
```

<!-- entry: breaking fix api -->
