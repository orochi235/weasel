---
'@weasel-js/ui': patch
---

`ShortcutSheet`'s search reads a chord such as `Ctrl+L` as keys pressed together, so it no longer finds a keymap shortcut whose leader and key only share those keys between them.

<!-- entry: fix -->
