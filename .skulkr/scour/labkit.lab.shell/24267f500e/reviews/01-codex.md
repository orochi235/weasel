# labkit.lab.part1_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked shell and switcher behavior, lab providers, pane and surface composition, transport and zoom wiring, and the trial workspace and drag grip.

## Findings

- **Overlapping Lab shells can restore a stale browser tab title** (low). `packages/labkit/src/lab/LabShell.tsx:51` saves the title each shell sees on mount and restores it unconditionally on cleanup. If shell A sets the title and shell B later takes over, removing A first overwrites B's title while B is still mounted. Removing B then restores A's title after both shells are gone.

The stale hash-route marker in the switcher is already in this area's ledger.
