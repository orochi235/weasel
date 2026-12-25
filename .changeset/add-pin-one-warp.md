---
'@weasel-js/path-tools': patch
---

Adding a pin with several separately warped paths selected pins only the warp clicked, not every selected warp

The pin goes on the warp of the topmost selected path or text the click lands in, or of the one whose outline is nearest when it lands in none, and on every selected path sharing that warp. Selected paths with no pin warp and selected text count as one fresh warp, and text converts only when that warp is the one clicked.

<!-- entry: fix -->
