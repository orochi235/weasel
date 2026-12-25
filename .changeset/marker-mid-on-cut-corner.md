---
'@weasel-js/stroke': minor
'@weasel-js/svg': patch
---

A mid marker on a rounded or cut corner is drawn once, halfway along the corner's cut and pointing along its bisector, on canvas and in SVG export.

`markerSites` takes an optional fifth argument, the `anchorSources` that `resolveCornersWithSources` gives the path, to place mid sites on authored vertices.

<!-- entry: fix visual api -->
