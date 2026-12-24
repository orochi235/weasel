---
'@weasel-js/prefs-schema': major
'@weasel-js/prefs': major
'@weasel-js/ui': major
---

A `PrefAction` has to name an `action` or carry a `run`, and one that has lost its `run` to JSON draws disabled

`PrefAction` is a union now, so an interface can no longer extend it; extend `PrefActionBase`, which holds the fields both forms share:

```ts
const reset: PrefAction = { kind: 'action', name: 'Reset', description: '', default: undefined };                       // before
const reset: PrefAction = { kind: 'action', name: 'Reset', description: '', default: undefined, action: 'edit.reset' }; // after
```

<!-- entry: breaking fix api -->
