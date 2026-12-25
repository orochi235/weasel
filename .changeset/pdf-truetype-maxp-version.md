---
"@weasel-js/pdf": patch
---

PDF export draws text as outlines, rather than embedding the face, when a TrueType face's `maxp` table is not a whole version 1.0 profile.

<!-- entry: fix -->
