# apps.chart.src.part1_1 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: workspace and mode wiring, chart creation and commands, plot data, sequence and stencil panels, app CSS, auto layout, and chart document defaults.

## Findings

1. **The Fragment picker silently skips selected fragments that cannot change type.** The picker offers every fragment type and says a choice applies to all selected fragments (`apps/chart/src/SequencePanel.tsx:67`, `:98`). The setter leaves a multi-section fragment unchanged when the chosen type supports only one section (`packages/diagram/src/sequence/authorSteps.ts:221`). With both single- and multi-section fragments selected, the choice can therefore edit only part of the selection and leave the picker showing Mixed. The tool default changes even when every selected fragment rejects the change.
