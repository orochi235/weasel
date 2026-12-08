# ui.components.Keycaps_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of legend rendering and parsing, key placement, fit, and held-key tracking.

## Findings

### [Low] A diagram tracking another window can keep keys lit after focus leaves

`packages/ui/src/components/Keycaps/useHeldKeys.ts:10` accepts a caller-supplied event target for key events. Lines 40–45 subscribe to blur on the module's global window, regardless of the target. A diagram tracking a same-origin iframe or popup window therefore misses that window's blur and can continue showing a key as held when the release is delivered elsewhere.
