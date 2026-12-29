---
"@weasel-js/ui": major
---

Adding a gradient stop preserves the paint returned when an open color or position edit finishes.

GradientEditor change handlers can return the applied paint, null to clear it, or nothing. Wrap callbacks that return an incidental result, such as a call to `array.push()`, in a block body with no return.

<!-- entry: rank=10 breaking fix -->
