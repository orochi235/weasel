---
'@weasel-js/prefs': major
'@weasel-js/prefs-editor': patch
---

A bundle's id is the `bundle` id its group holds, and a copied bundle takes an id of its own

`bundleIdOf` no longer reads an id from a group's key: a group keeps its `bundle` id through any rename that does not
write a new one. Rename a bundle with the new `renameBundle` (or `renameInAsset`), and copy one with the new
`copyInAsset`, which gives each copied bundle a free id, or `withOwnBundleIds` after a `copyNodes` of your own.

```ts
// before: renameKey(root, 'pkg/edit', 'editing') read back as the id `editing`
// after
renameBundle(root, 'pkg/edit', 'editing');
copyInAsset(assetSet, 'bundles', ['pkg/edit'], { parentPath: 'pkg', index: 1 });
```

<!-- entry: breaking fix api -->
