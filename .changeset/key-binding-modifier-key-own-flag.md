---
'@weasel-js/routing': major
---

`matchesKeyBinding` matches a binding on Shift, Control, Alt or Meta against that key's own keydown, as a `key` gesture spec does

A modifier key's keydown reports its own flag held, and that flag no longer counts against the binding, so `{ key: 'Shift' }` now fires on the Shift key and `{ key: 'Control' }` on Control, on a Mac too. Another modifier held beside it still refuses. A binding that relied on never firing there needs a guard:

```ts
if (e.key === 'Shift') return; // before handing the event to matchesKeyBinding, to keep the old behavior
```

<!-- entry: fix breaking -->
