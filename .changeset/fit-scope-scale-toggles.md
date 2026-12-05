---
'@weasel-js/ui': patch
---

`useFitScope` starts its scale stage when given `scale` after mounting and ends it, taking its published property off the element, when `scale` goes, rather than keeping the mode it mounted with.

<!-- entry: fix -->
