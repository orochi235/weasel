# Findings: labkit.controls_2

No defects found that I would defend to a fixer. I checked these specifically:

- ControlMatrix's fold: `MatrixFrame` holds its fold state through `useCollapse` and hands `PropertyPanel` the result as controlled props, so the two can't disagree.
- ControlMatrix clearing an open cell during render when it stops drawing.
- MatrixPopover's Inherit button respecting `inherit={false}`.
- ControlPanel's panel-level and section-level fold keys (`''` via direct index vs `getOwn`; `''` is not a prototype key).
- The `appearance` rest props: every non-appearance prop is destructured first in both components.
- `usePanelAuto` under a schema resolved again on every render, as the stories do: it is keyed by the schema's shape, so pins survive.
- Alias rows over `over` in the AliasesIntoAnotherSchema story.

## Files read
packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 0 findings, files read: 4 -->
