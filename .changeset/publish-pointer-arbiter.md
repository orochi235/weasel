---
'@weasel-js/core': patch
---

A drag that leaves its surface keeps publishing that surface's pointer, over another surface sharing the pointer store included.

The surface holding a drag wins, innermost first, because its camera is the one the drag is measured in; a pointer nobody holds is published by the innermost surface under it. A release off that surface clears the point wherever its events were targeted, and a cancel clears it anywhere. A position another writer set, a store subscriber during a publish included, is never cleared.

<!-- entry: rank=10 fix -->
