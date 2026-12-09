# labkit.controls_4 single-pass review

Reviewed Weasel main at `c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3`. Scope included matrix rows and popovers, group reset, field adapters, the config source, dialog rendering, and the panel editing story.

## Findings

- **Cancel leaves auto changes made inside a custom dialog in effect** (medium). `packages/labkit/src/controls/inDialog.tsx:154` gives the body draft-backed setters for the value but passes the live `setAuto` callback through from the row context. A body using that callback changes the preference's auto state immediately. Cancel discards the draft value and leaves the auto state changed.

The parent ledger already records the matrix popover's Clear and Inherit controls staying active when the cell becomes disabled.
