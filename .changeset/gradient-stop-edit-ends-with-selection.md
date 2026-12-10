---
'@weasel-js/ui': patch
---

Moving a `GradientEditor`'s selected stop while its opacity or color is mid-edit cancels that edit on the stop it began on, restoring it, rather than carrying the edit over to the newly selected stop.

<!-- entry: fix -->
