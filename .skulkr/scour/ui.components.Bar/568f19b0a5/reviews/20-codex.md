# ui.components.Bar single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on overflow measurement, orientation changes, menu and popover state, and reorder presentation.

## Findings

- **The earlier overflow measurement findings are addressed in the main paths.** `packages/ui/src/components/Bar/useBarOverflow.ts:67` clears cached dimensions when orientation changes. Line 83 normalizes transformed measurements against the bar's layout size, and the effect follows the mounted element rather than only its ref object.
- **The earlier disabled menu and popover findings no longer match main.** `packages/ui/src/components/Bar/BarMenu.tsx:70` closes a menu when it becomes disabled, and line 99 rejects activation while disabled. `packages/ui/src/components/Bar/BarPopover.tsx:39` clears held open state when disabled.

No new distinct finding confirmed in this pass.
