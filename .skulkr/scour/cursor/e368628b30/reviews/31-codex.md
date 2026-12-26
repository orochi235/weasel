## Cursor acceptance follows the old element after the sink changes targets
- where: packages/cursor/src/cursorSink.ts:170 (takes)
- scenario: A sink is attached to a host whose style implementation rejects a cursor value, then moves to a DOM element that accepts that same value. Setting the same override again reuses the first host's rejection and leaves the override hidden. In the reverse direction a cached acceptance can suppress the painted base even though the new host refuses the CSS override.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: acceptance cached by CSS without the element
- confidence: sure

## A refused rest cursor can leave the native pointer hidden after a painted tool is deselected
- where: packages/cursor/src/cursorSink.ts:203 (write)
- scenario: A canvas has a painted brush and a rest cursor with an unsupported keyword. Deselect the brush while still over the canvas. The sink clears the painted base and tries assigning the rest value over the inline 'none' it wrote for the brush. CSSOM ignores the invalid assignment, so the old 'none' remains and neither tier shows a pointer. Clearing the sink's declaration when the rest value is refused would let the element's underlying cursor show.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rest bypasses CSS acceptance handling
- confidence: sure

## Clearing a CSS override can undo another writer's later suppression of the painted cursor
- where: packages/cursor/src/cursorSink.ts:71 (clearOverride)
- scenario: A host using only the sink's override slot starts with a painted override. The sink writes a CSS grab override, setting the store to 'none'. A separate store writer then explicitly calls setOverride('none') to keep that layer suppressed. Clearing the sink's override resurrects the prior painted cursor because the store's current 'none' is indistinguishable from the sink's write. The sink's documented conditional restoration should preserve the later store write.
- evidence: read
- severity: low
- fix: packages/cursor/src/paintedCursorState.ts
- size: design
- cause: painted override ownership inferred from a shared sentinel
- confidence: sure

## CSS math rejects a numeric hotspot calculated by dividing percentages
- where: packages/cursor/src/cssMath.ts:17 (unitType)
- scenario: Pass a fallback such as 'url(cursor.png) calc(50% / 10%) 5, crosshair'. In CSS typed arithmetic the percentage dimensions cancel, leaving the number 5 for the first hotspot, just as dividing two lengths does. The tokenizer delivers percent dimensions but the math reader has no percentage type and bakeFallback throws.
- evidence: read
- severity: low
- fix:
- size: function
- cause: percentage missing from CSS math dimensions
- confidence: likely

## Fractional property-test run overrides are silently rounded down
- where: packages/cursor/src/pbt.fixture.ts:12 (runs)
- scenario: Run the cursor properties with WEASEL_PBT_RUNS=2000.5 and a test whose normal floor is below 2000. The fixture runs 2000 iterations and raises the matching timeout, although its whole-number condition says a fractional setting should leave the test at its configured floor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flooring before checking whether the override is a whole number
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/path.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 5 findings, files read: 16 -->
