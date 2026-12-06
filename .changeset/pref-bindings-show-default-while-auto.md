---
'@weasel-js/prefs': patch
---

`usePrefToggle` and `usePrefChoice` hand a control the leaf's default while it is auto with no `auto.value`, never `undefined`, so the control stays controlled.

<!-- entry: fix -->
