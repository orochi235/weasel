---
"@weasel-js/gestures": major
"@weasel-js/routing": patch
"@weasel-js/ui": patch
---

A keymap key keeps its path (`Loupe ▸ 2`) when its leader is unbound or no chip can draw it.

`keymapShortcuts` and `keymapActionShortcuts` give every chip a `leader` step. A step's `shortcut` is now optional in
`ShortcutInput`, and is absent when no key a chip can draw opens the keymap. Code that reads it needs a fallback:

```ts
// before
step.shortcut.key
// after
step.shortcut?.key ?? step.label
```

<!-- entry: breaking fix -->
