# ui.components.Select — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of selection, list rendering, and trigger alignment.

## Findings

### [Low] Changing the selected value while a list is open can leave it aligned to the old value

`packages/ui/src/components/Select/alignOverTrigger.tsx:61` resets placement when aggregate list text changes. A controlled selection update among the same options changes the row carrying the selection marker without changing that text. If the initial measurement has already settled, the new row is not revealed by the alignment code at line 109, and the exhausted-pass branch at lines 78–80 can skip measuring it entirely. The selected row can remain off its intended position over the trigger.
