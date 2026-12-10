# apps.devtools-extension review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: build and packaging, toolbar badge and popup, frame and panel connection lifecycle, hook discovery, and test ports.

## Findings

1. **Delayed badge checks can repopulate a badge during navigation.** A loading update invalidates probes already in flight and clears the badge, but leaves timers scheduled for the previous completion (`apps/devtools-extension/src/background/badge.ts:30`). If one fires while the old page is still current during navigation, it starts a fresh probe and can write the old page's canvas count after the badge was cleared. Timers are canceled when the tab is removed, but survive loading updates (`:46`).
