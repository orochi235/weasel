---
"@weasel-js/path-tools": patch
---

Closing a path the pen picked up keeps the handles pulled on its far end when the path changed meanwhile, and a close drawn after the path's picked end moved stays in the new drawing as its last segment, ending at the far end.

The new drawing is left open rather than closed, since closing it would add an edge back to the picked end that was never drawn.

<!-- entry: fix -->
