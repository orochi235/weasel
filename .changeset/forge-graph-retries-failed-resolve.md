---
'@weasel-js/forge': patch
---

The component graph asks vite again for an import whose resolution failed, so a transient failure no longer drops the component's edge until its file is edited.

<!-- entry: fix -->
