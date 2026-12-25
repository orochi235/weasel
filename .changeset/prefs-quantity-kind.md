---
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
'@weasel-js/prefs-editor': minor
'@weasel-js/routing': minor
'@weasel-js/ui': minor
---

`pref.quantity` declares a setting that keeps the unit it was given in, and forms, panels, bars, and menus draw it.

```ts
pref.quantity('Margin', { value: 12, unit: 'mm' }, METRIC_MM, { min: 0, max: 100 });
```

The control is a number field with a unit picker, and picking another unit keeps the amount. `min`, `max`, and conditions are in the base unit of the system. A `switch` over `PrefKind` or `BuiltinPref` that must be exhaustive needs a `'quantity'` case.

<!-- entry: rank=10 new api -->
