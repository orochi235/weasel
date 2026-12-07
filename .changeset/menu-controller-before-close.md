---
'@weasel-js/menu': minor
---

`createMenuController` takes a `beforeClose` option, called as the menu closes, before a chosen item runs and while value rows still take a write.

```ts
createMenuController({ entries, onClose, beforeClose: () => commitTypedFields() });
```

<!-- entry: api -->
