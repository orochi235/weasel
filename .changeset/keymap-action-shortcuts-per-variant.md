---
'@weasel-js/routing': minor
'@weasel-js/core': minor
---

`keymapActionShortcuts` gives the keys a keymap binds to one action or variant, so a variant's menu row shows only its own key.

`keymapShortcuts` lists every variant's keys under the action's id; a menu row for one variant reads this instead:

```ts
keymapActionShortcuts(loupe, flip, { axis: 'x' }); // [Loupe ▸ H]
```

<!-- entry: api -->
