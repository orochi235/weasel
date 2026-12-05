---
"@weasel-js/diagram": patch
---

A `DiagramView` whose `bounded` view bounds arrive or change after mount keeps its fit inside the new bounds, so a later refit no longer mistakes the canvas's own clamp for a view the user moved.

<!-- entry: fix -->
