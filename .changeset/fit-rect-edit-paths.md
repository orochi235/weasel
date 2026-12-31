---
"@weasel-js/core": major
"@weasel-js/path-tools": patch
---

Path edit places rectangle anchors on their painted corners after a resize or flip.

`classifyPathStorage` now returns the stored path for rect-backed nodes. Use `resolveEditablePathOf` when you need the world-space polygon.

<!-- entry: breaking fix visual -->
