---
"@weasel-js/font": patch
---

`ResolveResult.substituted` is documented as covering a registered family with no usable face

It is set whenever the fallback policy draws the text in another family, including when the family asked for is
registered and its atlas failed to load.

<!-- entry: fix -->
