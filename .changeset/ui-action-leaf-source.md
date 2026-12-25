---
'@weasel-js/ui': minor
---

An action leaf's `run` pressed on a `PrefsForm` or a bar reads and writes the form's values.

`ActionLeaf` takes `source`, the surface's `PrefsSource`, and `useLeafAction` a fifth argument for it; the form passes its own. This follows a breaking change to `PrefActionContext`, which now carries `read` and `write`.

<!-- entry: fix api -->
