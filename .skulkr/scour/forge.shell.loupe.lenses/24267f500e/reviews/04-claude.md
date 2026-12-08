# Findings: forge.shell.loupe_2

## A capture lays the story out at its host's width rounded to whole px, not the width it is shown at
- where: packages/forge/src/shell/loupe/capturePayload.ts:94 (capturePayload)
- scenario: a trial host whose layout width is fractional (a flex or grid pane splitting the lab body, e.g. 333.33 px) → `box` sends `host.offsetWidth`, an integer (333), so the capture renders the story 0.33 px narrower than the host it is compared with. Centered or percentage-sized content shifts by a subpixel, and text at the wrap edge can wrap differently, so the Pixels lens shows pixels the real story does not draw. It should take the unrounded layout size (e.g. `getBoundingClientRect()` undone by the pane's zoom, as `layoutBoxOf` already does in `trialAt`).
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/capturePayload.ts, packages/forge/src/shell/loupe/trialAt.ts
- size: function
- cause: offsetWidth/offsetHeight round to integers
- confidence: likely

## Files read
packages/forge/src/shell/loupe/capturePayload.ts
packages/forge/src/shell/loupe/conditions.ts
packages/forge/src/shell/loupe/frameScroll.ts
packages/forge/src/shell/loupe/liveLenses.ts
packages/forge/src/shell/loupe/liveSource.ts
packages/forge/src/shell/loupe/loupe.css
packages/forge/src/shell/loupe/pixels.fixture.ts
packages/forge/src/shell/loupe/pixelsLens.ts

<!-- done: 1 findings, files read: 8 -->
