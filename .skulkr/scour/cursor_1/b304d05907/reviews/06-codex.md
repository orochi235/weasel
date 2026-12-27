## Bake clamps a rounded hotspot one pixel short of its intended position
- where: packages/cursor/src/bake.ts:161 (bakeFrame)
- scenario: Bake a 24-unit custom glyph at 24 px with hotspot [23.75, 12] and paint fully inside the box. The right-side padding calculation uses the unrounded 23.75 and adds no pixel. The serializer rounds it to 24 and then clamps it to 23. Padding should fit the integer hotspot the bake will actually write, as it does for a hotspot exactly on the far edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: padding and serialization use different hotspot rounding
- confidence: sure

## Clearing the base owner's override removes a newer writer's override
- where: packages/cursor/src/cursorSink.ts:70 (clearOverride)
- scenario: Create a sink over a painted state, set a painted base, set a CSS override through the sink, then call painted.setOverride('none') as another writer. Calling sink.setOverride(null) clears the whole override map and exposes the painted base. The later writer's entry should still suppress it, as the existing “keeps an override other code set over the sink's CSS one” test expects. Clearing the sink's entry here is distinct from clearing all entries when leaving an old painted state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordinary override withdrawal uses the full-slot reset
- confidence: sure

## Reasserting an override during its first style probe repeats the probe indefinitely
- where: packages/cursor/src/cursorSink.ts:187 (takes)
- scenario: A custom element's style observer reasserts the active drag's grab cursor through sink.setOverride when it sees the inline cursor become grab. On the first grab request, the probe assigns grab and invokes that observer before saving the verdict. The nested write restores the pre-probe declaration and probes grab again, invoking the same observer until stack exhaustion. Reasserting the same cursor should settle, as it can after a verdict is cached.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reentrant same-value write restarts an in-flight CSS verdict
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 3 findings, files read: 7 -->
