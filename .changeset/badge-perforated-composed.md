---
"@weasel-js/ui": patch
---

A `perforated` badge keeps its outline stroke whole between holes and never sets two holes closer than a diameter, round its corners too.

It is now drawn as the `perforations` effect over a square-cornered `rounded-rect`, so `badgeShapeRendering('perforated')` answers `composed`, `badgeShapeComposition` describes it, and it takes the focus ring composed badges draw. Its holes run evenly round the whole edge rather than per side.

<!-- entry: fix visual -->
