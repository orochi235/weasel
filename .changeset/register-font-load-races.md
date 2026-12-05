---
'@weasel-js/font': patch
---

`registerFont` rejects a variant registered again with other URLs rather than throwing, joins a replacement still fetching when called again with its URLs, fetches an eager replacement of a lazy declaration now, and lands only a variant's newest fetch. A failed replacement no longer makes `warmFonts` reject while the face it would have replaced still draws, and `warmFonts` waits through a superseded fetch for the one that replaced it. A lazy registration that fails no longer leaves an unhandled rejection, and glyph-ready subscribers see a failed load as failed, not loading.

<!-- entry: fix -->
