---
'@weasel-js/ui': patch
'@weasel-js/prefs-editor': patch
---

`Tree` calls `onDragOutside` with `null` when a drag comes back or ends even if the outside target refused it, so `PrefSchemaEditor`'s live preview stops drawing a drag it could not take.

<!-- entry: fix -->
