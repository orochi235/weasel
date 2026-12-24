---
'@weasel-js/svg': minor
---

`@weasel-js/svg` exports `CascadeLayers`, which ranks cascade layers in the order CSS gives them as they are declared.

Call `declare(parent, name)` or `declareAnonymous(parent)` for each `@layer` in source order, then read `ranks()`: higher wins for normal declarations, and unlayered rules (`''`) rank above every layer.

<!-- entry: api -->
