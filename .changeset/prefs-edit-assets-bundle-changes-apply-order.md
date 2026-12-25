---
'@weasel-js/prefs': major
---

`bundleChanges` lists its changes in the order they apply, removals first, and keeps a removed bundle apart from one that takes its id

The list now runs removals, renames, repackagings, new bundles, membership, then orders, so a rename or a new bundle
that reuses a removed bundle's id applies after the removal; a removed bundle's members go with it rather than
reading as moves out of it.

```ts
// before: [create fresh, rename a → alpha, remove b]
// after:  [remove b, rename a → alpha, create fresh]
```

<!-- entry: breaking fix data -->
