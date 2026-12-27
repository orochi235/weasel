## Fallback identifiers use Unicode case folding where CSS requires ASCII
- where: packages/cursor/src/cssTokens.ts:36 (identifier)
- scenario: Pass `-webKit-grab` as a baked cursor fallback, with U+212A KELVIN SIGN in the vendor prefix. The tokenizer folds it to the allowed keyword `-webkit-grab`. The baker emits the original spelling, which CSS does not recognize and which invalidates the entire declaration. The validator should reject the fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Unicode lowercasing of CSS identifiers
- confidence: sure

## Bake padding misses fractional hotspots that round past the last pixel
- where: packages/cursor/src/bake.ts:161 (bakeFrame)
- scenario: Bake a 24-unit custom glyph at 24 px with a hotspot of `[23.75, 12]` and paint entirely inside its box. The frame adds no padding because 23.75 is inside the box. The baker rounds the x coordinate to 24 and then clamps it to 23. With one pixel of padding the rounded hotspot would fit and the cursor would retain the intended alignment to the nearest pixel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: padding uses the continuous hotspot while output uses the rounded pixel
- confidence: sure

## Changing a sink's base moves its existing override ahead of newer overrides
- where: packages/cursor/src/cursorSink.ts:104 (paintedWriter)
- scenario: Use the supported shared painted-state setup with two writers and one sink owning the base. The sink sets a painted override, then the second writer sets a different painted override. Changing the sink's base while both overrides are held calls `setOverride` for the sink again, moving its existing entry to the end and replacing the newer override on screen. A base change should leave the order of existing override entries alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: base synchronization republishes an unchanged override
- confidence: sure

## Releasing the cursor sink can overwrite an inline cursor written by a style observer
- where: packages/cursor/src/cursorSink.ts:215 (elementWriter.show)
- scenario: On a custom element observing its style attribute, cache the verdict for `grab` using a prior set and clear. Then set `grab` again and have the observer synchronously replace it with `wait` during the assignment. The sink reads `wait` back as its own serialization and clearing the override restores the original cursor over `wait`. The documented ownership transfer should preserve the observer's cursor.
- evidence: read
- severity: low
- fix:
- size: design
- cause: post-assignment read conflates serialization with another writer's update
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 4 findings, files read: 7 -->
