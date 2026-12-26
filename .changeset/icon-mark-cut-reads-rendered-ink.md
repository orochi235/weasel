---
'@weasel-js/icons': patch
---

The cut under an icon's mark follows the ink the mark draws, through styles, joins, caps, dashes, transforms, and nested viewports.

Invisible parts no longer widen the cut, and the band of clearance stays the same width under a scaled or clipped mark. A mark holding something the cut cannot read, such as text, is cut along its outline with the band added to every painted part. `@weasel-js/icons` now depends on `@weasel-js/geom` and `@weasel-js/stroke`.

<!-- entry: fix visual -->
