---
'@weasel-js/editing': patch
---

Dragging several shapes at once lands each where it would go dragged alone. One nested in a group still reparents on drop while another changes page, and one already on the page still lands above the shape under the pointer.

<!-- entry: fix -->
