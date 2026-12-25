## Seeking the runner updates its shared clock only after a run publishes
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:53 (bridgeClock)
- scenario: With a seekable clock playing at 1 second, call runner.seek(5) while a slow evaluator is pending. seek updates runner.state.time without emitting, so the clock keeps ticking from 1 second. The next clock frame overwrites the requested 5 seconds through toRunner before the queued run can use it. The shared clock should move when the seek is issued.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: clock synchronization waits for a state notification that seek does not emit
- confidence: sure

## Resetting a running non-seekable clock can restart effect playback
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:42 (bridgeClock)
- scenario: Attach a non-seekable clock whose opening rate is 1, let it advance, and call runner.reset(). The bridge first sets rate to zero, then clock.reset() restores the opening rate and synchronously notifies follow, which calls runner.play(). The subsequent pause guard now sees a playing runner. Reset should leave both paused at the start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the bridge lets its own reset notification override the requested pause
- confidence: sure

## Downward symbols skip transposing registered overrides of built-in outlines
- where: packages/diagram/src/effect/symbolFlow.ts:24 (outline)
- scenario: Register an asymmetric override under the name 'rect', as the outline registry allows, then draw a switch downwards. Its marks and ports transpose, while its outline keeps the original orientation. The outline and its content geometry should turn with the symbol, as they do for an override of 'trapezoid'.
- evidence: read
- severity: low
- fix:
- size: line
- cause: symmetry is inferred from the name before registry resolution
- confidence: sure

## Downward bars can place adjacent cut labels on top of one another
- where: packages/diagram/src/effect/symbols.ts:40 (bar)
- scenario: Render a downward bar with cuts at 10000 and 20000 and a control inlet. The 90 px bar becomes horizontal and the cut labels remain upright, centered 30 px apart at the same height. At typical diagram font sizes five-digit labels are wider than 30 px, so they overlap. The vertical bar gives the same values separate lines.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/symbolFlow.ts, packages/diagram/src/effect/symbolParts.ts
- size: function
- cause: the layout transposes label anchors without accounting for upright text widths
- confidence: sure

## Files read
packages/diagram/src/effect/runner/types.ts
packages/diagram/src/effect/runner/useEffectRunner.ts
packages/diagram/src/effect/skipFixture.ts
packages/diagram/src/effect/stageTypes.ts
packages/diagram/src/effect/symbolFlow.ts
packages/diagram/src/effect/symbolParts.ts
packages/diagram/src/effect/symbols.ts
packages/diagram/src/effect/types.ts

<!-- done: 4 findings, files read: 8 -->
