---
'@weasel-js/svg': patch
---

Media queries now answer `forced-colors`, `prefers-contrast`, `prefers-reduced-transparency`, `inverted-colors`, `color-gamut`, `dynamic-range`, `video-dynamic-range`, and `scripting`, from new optional `SvgMediaEnvironment` fields that default to no forced colors, no preference, sRGB, standard range, and no scripting.

<!-- entry: fix -->
