# apps.forge review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: Forge shell and frame, themes and fonts, accessibility shards and focus checks, browser smoke tooling, and build configuration.

## Findings

1. **The keyboard focus sweep skips story controls rendered in portals.** The walker tabs into portal controls and counts them toward its stop limit, but calls the focus appearance check only for elements contained by the story host (`apps/forge/a11y.ring.ts:103`). An out-of-host story control can therefore receive keyboard focus with no visible indicator without appearing in the focus-ring failures reported by the sweep (`apps/forge/a11y.suite.tsx:69`).
