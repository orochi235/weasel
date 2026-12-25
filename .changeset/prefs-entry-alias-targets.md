---
'@weasel-js/prefs-kernel': minor
'@weasel-js/ui': major
'@weasel-js/prefs': major
'@weasel-js/labkit': major
---

An alias in a list's or a map's entry is disabled while the leaf it shows is, where variants of the item point it at different leaves.

`applyPrefEntryConditions` takes `aliasOver` and `aliasHolds`, as `applyPrefConditions` does, and `entryApplier` takes them as a third argument. `PrefsForm`, `PrefsBar`, the panel cells, `createAliasTargets`, and labkit's config dialogs pass them.

```ts
const entryAt = entryApplier(judge, markHidden, { aliasOver: over, aliasHolds: targets.holds });
```

<!-- entry: fix api -->
