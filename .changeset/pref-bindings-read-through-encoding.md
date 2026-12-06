---
'@weasel-js/prefs': patch
---

`usePrefToggle` and `usePrefChoice` read and write an encoded leaf through its `encoding`, as a prefs form does, so a toggle over a stored `'italic'` shows on and stores `'italic'` again.

<!-- entry: fix -->
