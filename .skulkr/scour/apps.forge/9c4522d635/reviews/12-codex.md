## Unswept check can pass after the recorded rendering fault is fixed
- where: apps/forge/a11y.suite.tsx:37 (judgeFile)
- scenario: The documented ClockFrames timeline error is fixed, but a story rejects with an unrelated rendering error. The check increments faults for any rejection and passes as though the recorded error still occurs, leaving the file outside the sweep.
- evidence: read
- severity: low
- fix: apps/forge/a11y.known.ts
- size: function
- cause: unqualified rejection count
- confidence: sure

## Font weight selection stops at the LabRoot boundary
- where: apps/forge/fonts.ts:236 (fontRule)
- scenario: Open a labkit story with bare text, choose Inter, then switch Weight from 300 to 700. The host changes weight, but the text inside the frame decorator's .lk-root inherits the light weight declared directly on .lk-root by packages/labkit/src/theme/base.less, so changing Weight leaves that text unchanged.
- evidence: read
- severity: medium
- fix: apps/forge/forge.frame.tsx
- size: function
- cause: font weight set on the host only
- confidence: sure

## Frame config disposal abandons active theme applications
- where: apps/forge/mode.ts:31 (followScheme)
- scenario: Hot-replace the frame config while a themed story is open, then dispose its target. The hot disposer clears last before the target's callback can retrieve its undo. The old theme rule stays held if no replacement application reaches that element, and the detached element retains its theme attributes.
- evidence: read
- severity: low
- size: function
- cause: disposal discards theme cleanup callbacks
- confidence: sure

## Font overrides leave the React theme context reporting the original family
- where: apps/forge/forge.frame.tsx:43 (TrialTheme)
- scenario: Pick Inter in the Font global. The host's CSS resolves --wzl-font-ui to Inter through fontRule, while a story reading the same token through the provided useTheme().resolved API gets the selected theme's original family. The labkit decorator also publishes the unmodified theme.
- evidence: read
- severity: medium
- fix: apps/forge/fonts.ts
- size: function
- cause: typography applied only to CSS
- confidence: sure

## Persisted smoke mode can pass without a persistent browser profile
- where: apps/forge/e2e/smoke.mjs:19 (smoke script)
- scenario: Invoke the documented relaunch check with --expect-persisted but omit --profile. The script launches a fresh context and waits 15 seconds for a record it cannot recover. With a URL that already renders a button named taps: 1, this path can even report successful persistence on the first launch.
- evidence: read
- severity: low
- size: line
- cause: missing dependency between CLI flags
- confidence: sure

## Files read

apps/forge/DevtoolsDock.tsx
apps/forge/a11y.files.ts
apps/forge/a11y.known.ts
apps/forge/a11y.ring.ts
apps/forge/a11y.shards.ts
apps/forge/a11y.suite.tsx
apps/forge/devtools.module.css
apps/forge/devtools.tsx
apps/forge/e2e/cli.mjs
apps/forge/e2e/csf.mjs
apps/forge/e2e/smoke.mjs
apps/forge/e2e/stories.d.mts
apps/forge/e2e/stories.mjs
apps/forge/fonts.ts
apps/forge/forge.frame.tsx
apps/forge/forge.shell.tsx
apps/forge/frame.css
apps/forge/icons.gen.ts
apps/forge/icons/index.mjs
apps/forge/libraries.css
apps/forge/libraries.ts
apps/forge/mode.ts
apps/forge/themes.ts
apps/forge/vite.config.ts
apps/forge/viteShared.ts
<!-- done: 5 findings, files read: 25 -->
