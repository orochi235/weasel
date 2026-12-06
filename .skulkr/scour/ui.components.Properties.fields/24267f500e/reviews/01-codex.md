# ui.components.Properties.part1_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of property group and field presentation, help, and readouts.

## Findings

### [Low] A folded property group still shows the help for its hidden fields

`packages/ui/src/components/Properties/PropertyGroup.tsx:95` puts the group's description outside the collapsible body. Folding a group with a description hides the rows at line 96 but leaves all the explanatory content, including potentially interactive React content, visible and reachable. The user cannot collapse the full content beneath the heading.
