---
'@weasel-js/core': major
---

A drag that leaves its surface keeps publishing that surface's pointer, over another surface sharing the pointer store included.

The surface holding a drag wins, innermost first, because its camera is the one the drag is measured in; a pointer nobody holds is published by the innermost surface under it. A release off that surface clears the point wherever its events were targeted, and a cancel clears it anywhere. A position another writer set, a store subscriber during a publish included, is never cleared.

Breaking for surfaces sharing a pointer store: which one publishes a pointer used to follow the order their listeners registered, so an outer surface mounted first could take a pointer from a nested one or from the surface holding the drag. A subscriber that read the outer surface's point while over a nested surface now reads the nested one's.

<!-- entry: rank=10 breaking fix -->
