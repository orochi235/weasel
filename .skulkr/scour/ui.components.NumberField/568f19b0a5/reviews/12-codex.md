# ui.components.NumberField — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of numeric input, step controls, and draft settlement.

## Findings

### [Medium] Pausing during text composition can commit an unfinished number

`packages/ui/src/components/NumberField/UnitField.tsx:228` forwards every input change as ordinary typing. `packages/ui/src/components/NumberField/useUnitTyping.ts:56` and line 103 can settle a parseable draft on the idle timer. The composition guard at line 161 applies only to keyboard commands. With idle settlement enabled, an input method that publishes intermediate numeric text can therefore trigger a committed edit while the user is still composing, even if they later cancel the composition.
