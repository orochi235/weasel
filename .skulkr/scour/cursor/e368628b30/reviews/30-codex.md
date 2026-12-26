## A cached CSS verdict from the old element overrides the new element's verdict
- where: packages/cursor/src/cursorSink.ts:168 (takes)
- scenario: A sink writes a grab override to an HTML element, then its target callback switches to a typed style adapter that only accepts default and pointer. Reapply the override with a pointer base. The old element's cached acceptance makes the sink write grab to the adapter, which refuses it, so the sink skips the pointer base and can suppress painted state as if grab had been installed. The current target should determine whether the override falls through.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: verdict cache keyed only by CSS text
- confidence: sure

## An invalid rest value leaves a cleared cursor override visible
- where: packages/cursor/src/cursorSink.ts:199 (write)
- scenario: On an HTML element whose original inline cursor is wait, call setBase(null, 'hand'), setOverride({kind:'css', css:'grab'}), then setOverride(null). The CSS setter rejects hand and leaves grab installed. Clearing the override should withdraw grab even when the rest value is refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rest bypasses CSS acceptance checking
- confidence: sure

## A style change callback can cause an older sink write to replace a newer override
- where: packages/cursor/src/cursorSink.ts:168 (takes)
- scenario: A custom element observes its style attribute and clears the sink override when a grab cursor is applied. Its first grab write runs the acceptance probe, which sets grab and invokes the callback synchronously. The nested clear finishes, then the original write restores the probe's old style and installs grab from its captured override. The CSS cursor stays on grab even though the override was cleared.
- evidence: read
- severity: low
- fix:
- size: design
- cause: style probing happens outside the reentrancy guard
- confidence: likely

## A fractional property-test run count silently enables the deep run
- where: packages/cursor/src/pbt.fixture.ts:11 (runs)
- scenario: Set WEASEL_PBT_RUNS=10000.5 and call runs(1000). The helper floors the value to 10000 and runs that many cases. Its documented whole-number requirement says this value should leave the baseline at 1000.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounding before validating the run count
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

<!-- done: 4 findings, files read: 16 -->
