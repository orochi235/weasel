## Near-identical colors are reported as identical
- where: packages/forge/src/shell/a11y/reasons.ts:17 (plainReason)
- scenario: The contrast recheck finds black text on a #010101 background. Its ratio is about 1.006, so the floor-to-two-decimals test in a11yContrast.ts returns equalRatio. The panel says that the colors are the same and suggests deliberate hiding. The explanation should cover nearly identical colors as well.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/reasons.ts
- size: line
- cause: a rounded ratio is described as exact
- confidence: sure

## Screen readers receive no status announcement when a recheck succeeds
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:214 (TrialA11y)
- scenario: A screen-reader user activates Re-check and axe returns no violations. Only ordinary text changes and the temporarily disabled button becomes available again. The result has no live status announcement, so the user has to navigate away from the control to discover completion and the result.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: function
- cause: audit progress and results use non-live text
- confidence: sure

## In-document audits report results for the render-error fallback
- where: packages/forge/src/shell/TrialHost.tsx:137 (TrialHost)
- scenario: Change a knob so a story's render throws, then open Accessibility or click Re-check. StoryBody's boundary replaces the story with its error UI. TrialHost treats the painted and connected host as ready and runs axe over that error UI, presenting its counts as the story's audit. The isolated path reports the story fault as an audit failure for the same render throw.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx, packages/forge/src/shell/StoryTrial.tsx
- size: design
- cause: audit readiness observes host visibility without story render status
- confidence: sure

## A refreshed audit leaves the highlight on a replaced DOM node
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:192 (TrialA11y)
- scenario: Hover a finding for an unlabeled input. While the pointer stays over the finding, the story replaces the input with another using the same id, and the user rechecks with the keyboard. The refreshed report still names the same selector. The effect sees the same serialized selectors and does not resend them. The highlighter's observers keep measuring the detached element and the replacement has no outline.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx, packages/forge/src/frame/a11yHighlight.ts
- size: function
- cause: the panel compares selector strings while the highlighter retains DOM identities
- confidence: sure

## Back after reload skips the intended trial when a second trial shows the destination
- where: packages/forge/src/shell/Workshop.tsx:139 (RouteOpener)
- scenario: Open two trials showing A, then swap the first trial in place to B, reload, and press Back. The first trial stays on B because the second trial already shows A and the route handler returns before consulting the stamped trial or the in-place marker. Back should restore A in the first trial, as it does while the session's replay records remain in memory.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx
- size: function
- cause: existing-story shortcut precedes in-place history handling
- confidence: sure

## VoiceOver loses findings and targets as navigable lists in Safari
- where: packages/forge/src/shell/a11y/A11yPanel.css:48 (findings and nodes list styles)
- scenario: Open a report with multiple violations and review its hierarchy in Safari with VoiceOver. Both levels use list-style none outside a navigation landmark and their ul elements have no explicit list role. Safari drops list semantics in this case, so the user loses list boundaries and item counts for both findings and their targets.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: line
- cause: marker removal suppresses implicit list semantics in Safari
- confidence: sure

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts
<!-- done: 6 findings, files read: 6 -->
