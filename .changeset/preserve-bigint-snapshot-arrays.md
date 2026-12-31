---
"@weasel-js/core": major
"@weasel-js/geom": major
---

Snapshot JSON preserves signed and unsigned 64-bit typed arrays at full precision.

If you consume `untagTypedArray` directly, narrow its result before using it as a number-backed array. Handle the new `i64` and `u64` tags in exhaustive tag switches.

<!-- entry: breaking data fix -->
