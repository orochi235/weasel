---
'@weasel-js/routing': minor
'@weasel-js/core': minor
---

`keymapActionShortcuts(def, action, params?, overrides?)` gives the keys a keymap binds to one action, so each variant's menu row can show its own key through the leader.

`keymapShortcuts` lists every variant's keys under the action's id; a menu row for one variant reads this instead:

```ts
keymapActionShortcuts(loupe, flip, { axis: 'x' }); // [Loupe ▸ H]
```

<!-- entry: api -->
