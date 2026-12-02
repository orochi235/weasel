---
'@weasel-js/theme': patch
---

`generateTokens` reports a second axis carrying a color scheme as a problem instead of throwing.

`derive` reports it as `invalid` at `axes`, and `defineTheme` and `fromDtcg` refuse it, counting inherited axes.

<!-- entry: fix -->
