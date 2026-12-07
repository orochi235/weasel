---
'@weasel-js/routing': patch
---

The active-tool context's `hotkeyStack` is a frozen, `readonly string[]`, so reordering it can no longer make releasing one held tool drop another. Code that changed it in place uses `pushHotkey` and `popHotkey`.

<!-- entry: fix -->
