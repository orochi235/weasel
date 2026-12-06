---
'@weasel-js/editing': patch
---

Resizing a selection stretches a member whose rotation only its pose descriptor's `getRotation` reports along the axis it is drawn on, and holds it to its minimum as a turned member, as it does a rect pose with `rotation`.

<!-- entry: fix -->
