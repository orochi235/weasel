# labkit.trial.part1_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked trial chrome, scope and context wiring, layer edits, title bar, undocked panel rendering, the eyedropper, and initial camera views.

## Findings

- **Undocking the last settings section can leave an empty sidebar and resize seam** (low). `packages/labkit/src/trial/TrialChrome.tsx:199` decides whether to keep the docked pane from the count of all sidebar contributions. `SidebarRegion` skips sections that are undocked, so when every section is undocked, the still-mounted pane occupies width without showing settings. This is distinct from the ledger's report about losing a section's component state across dock and undock.
