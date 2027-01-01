---
"@weasel-js/renderer": major
---

Custom and isolated draws claim their pick ID when their alpha equals the requested threshold, even at fractional group alpha.

Hand-written ID writers now receive the alpha row directly in `u_weaselIdMap`. Use its dot product with straight RGBA as the mapped alpha. Custom WGSL modules that read the color uniforms now receive the full matrix and a two-component alpha uniform, `weasel_colorAlpha`, containing alpha and a flag that indicates whether the mapping is set.

<!-- entry: rank=10 fix visual breaking -->
