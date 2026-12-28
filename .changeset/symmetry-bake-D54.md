---
"@weasel-js/symmetry": "major"
---

The pose returned by `carryPose` has optional rotation and transform fields.

Use `rotation ?? 0` and an identity transform fallback when a caller needs explicit frame values.

<!-- entry: rank=0 breaking fix -->
