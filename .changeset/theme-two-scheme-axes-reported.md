---
'@weasel-js/theme': patch
---

`derive` reports a second axis carrying a color scheme as an `invalid` issue at `axes`, so `generateTokens` returns it as a problem instead of throwing, and `defineTheme` and `fromDtcg` refuse it counting inherited axes.

<!-- entry: fix -->
