---
'@weasel-js/routing': major
'@weasel-js/core': major
---

`SelectionApi.get()` and `adapterMethods.getSelection()` return `readonly NodeId[]`, so code that sorted or pushed onto the live selection no longer typechecks.

The array is the store's own; changing it changed the selection with no subscriber told. The selection getters and setters on core's adapter contracts (`SceneAdapterSelection`, `CommitSelectionMethods`, the area and lasso select deps, `getSelection`/`setSelection` on the commit and paste adapters) now read and take `readonly` arrays too. Copy before changing it:

```ts
const ordered = [...selection.get()].sort(byName);
```

<!-- entry: breaking fix -->
