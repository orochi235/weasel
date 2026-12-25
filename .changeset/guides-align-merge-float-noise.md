---
'@weasel-js/guides': major
---

Alignment guides merge only lines that coincide, so edges a hair apart stay separate lines in a scene in small units

`deriveAlignmentGuides` merged candidates within 0.001 world units of each other; it now merges only offsets equal up to float noise relative to their coordinates. Code that counted on near-coincident edges coming back as one guide gets one per edge, each spanning its own boxes.

<!-- entry: breaking fix -->
