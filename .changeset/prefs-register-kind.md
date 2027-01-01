---
'@weasel-js/prefs-kernel': minor
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
---

`registerPrefKind` says how an app's own kind of pref is checked, compared in conditions, and laid out.

```ts
registerPrefKind('date', {
  check: (stored) => (typeof stored === 'string' && !Number.isNaN(Date.parse(stored)) ? stored : undefined),
  compares: 'number',
  scalar: (held) => Date.parse(held as string),
});
```

The kind is declared first, by adding its leaf to `PrefHostKinds` with `declare module '@weasel-js/prefs-kernel'`. One nothing registered still reads as stored.

<!-- entry: new api -->
