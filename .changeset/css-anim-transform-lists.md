---
'@weasel-js/svg': minor
---

`parseSvg` imports a CSS `transform` animation of several functions, interpolated as a browser interpolates it.

Neighboring keyframes that list the same primitives go function by function; others go through a decomposed matrix. The track names `<id>.transform.css:<schema>` and moves the element's whole transform, and `svgClipBinder` binds it. A CSS transform animation no longer imports as `<id>.transform.rotate` and the other SMIL-type names, and it starts or ends at the element's own `transform` where its keyframes give none.

<!-- entry: rank=10 new data -->
