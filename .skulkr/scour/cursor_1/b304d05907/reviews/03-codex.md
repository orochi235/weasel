## An invalid unquoted fallback URL can stall cursor resolution
- where: packages/cursor/src/cssTokens.ts:65 (scan)
- scenario: Build an unquoted fallback URL for a long localized filename by CSS-escaping its non-ASCII characters as hex escapes, and leave the suffix ` icon.png` unescaped after an ASCII character. With dozens of escaped characters, the URL regex can spend exponential time backtracking before rejecting the literal space. The malformed URL should fail promptly, as it does for a short filename.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: URL regex retries overlapping escape lengths and then retries the same suffix for every combination
- confidence: sure

## Clearing the sink's override also clears a later override from another owner
- where: packages/cursor/src/cursorSink.ts:105 (paintedWriter)
- scenario: Set a brush as the sink's base, set its CSS grab override, then have another writer call `painted.setOverride('none')`. Clearing the sink's override calls `clearOverrides()` because the sink owns the base and makes the brush draw again. The later writer's suppression should remain. The existing "keeps an override other code set over the sink's CSS one" test describes this sequence. Owning the base permits a full reset of the slot, but the documented per-owner behavior also promises that withdrawing the sink's override preserves a later writer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordinary override withdrawal shares the whole-slot cleanup path
- confidence: sure

## A style observer that reasserts the same cursor can recurse during the acceptance probe
- where: packages/cursor/src/cursorSink.ts:167 (elementWriter.begin)
- scenario: A custom element observes its style attribute and synchronously reapplies its current tool cursor via `sink.setBase(grab)` when the inline cursor changes. Starting with inline `help` and an uncached `grab`, the acceptance probe clears `help` and triggers the observer. The nested write restores `help`, triggering the observer again before a verdict is cached. That call clears `help` again and the same cycle repeats, potentially exhausting the stack. Reasserting the same tool cursor should settle on `grab`.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: synchronous probe restoration can restart an equivalent uncompleted probe
- confidence: sure

## Releasing the sink overwrites a cursor set by a synchronous style observer
- where: packages/cursor/src/cursorSink.ts:215 (elementWriter.show)
- scenario: A custom element notices a final assignment of `grab` and substitutes inline `wait` in its style observer without calling the sink. The verdict for `grab` is already cached, so the observer runs on the final write. The sink records `wait` as its own declaration, and release restores the previous `help`. The style observer's `wait` should survive release, just as an external write after the call survives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-assignment readback treats an observer's replacement as the sink's serialization
- confidence: sure

## A synchronous target callback can move painted state back to an obsolete target
- where: packages/cursor/src/cursorSink.ts:242 (createCursorSink.write)
- scenario: A host's element resolver completes a deferred surface swap on its next call, updates both targets, and reissues `setBase` for the new surface. The outer write has already captured the old painted store. With `none` cached on the new element by the nested write, the outer call reaches `writePainted` and moves the painted base back to the old store before checking its generation. The new element still hides the native cursor and its painted store is empty. The nested write should own both tiers.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generation is unchecked after calling the target resolvers
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 5 findings, files read: 7 -->
