## Compound text lists bypass entry-specific renderers
- where: packages/labkit/src/controls/CompoundRow.tsx:49 (CompoundControl)
- scenario: Supply a renderer keyed to `tags.0` for a plain string list named `tags` and open its ControlPanel dialog. The dialog uses native list fields because it checks only for a renderer keyed to `string`. The standard prefs list renderer recognizes entry paths and invokes the supplied renderer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx
- size: function
- cause: incomplete renderer lookup in the text-list fast path
- confidence: sure

## Compound dialog conditions read stale values from other auto rows
- where: packages/labkit/src/controls/CompoundRow.tsx:122 (CompoundRow)
- scenario: Give an object field a visibility condition on a sibling setting that resolves to true in auto mode while its stored value is false. The panel resolves that sibling to true, but opening the object dialog hides the field because the dialog overlays its draft on raw config. The field should be shown using the sibling's effective value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: line
- cause: dialog draft is based on stored config
- confidence: sure

## An external alias falls back to stale fields when its draft hides the target
- where: packages/labkit/src/controls/CompoundRow.tsx:94 (externalLeaf)
- scenario: Alias an object in another schema whose own showIf reads a boolean field in the object. Open the alias while that boolean is true and switch it off. The external lookup drops the object and falls back to the leaf captured from committed config, so fields that should disappear or become disabled in the draft can stay editable. The dialog should keep its root visible while continuing to evaluate conditions inside it, as the local compound dialog does.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/visible.ts
- size: function
- cause: external target lookup does not hold the dialog root visible
- confidence: sure

## A resettable section inside a bar loses its reset
- where: packages/labkit/src/controls/ControlBar.tsx:123 (ControlBar)
- scenario: Put a resettable section containing two settings inside an as-bar group and change either setting. The bar flattens the section to a divider-delimited run and emits only the outer group's optional reset, leaving no button that resets just the section. The same section outside a bar gets its own reset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx, packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: run rendering drops subgroup reset actions
- confidence: sure

## Matrix row labels truncate to make room for a help icon that is absent
- where: packages/labkit/src/controls/ControlMatrix.less:120 (.lk-control-matrix__label-text)
- scenario: In a narrow matrix use a row without a description whose label fits the first column with a few pixels left over. Its label still shows an ellipsis because every label reserves 1.4em for a help glyph. Rows without a glyph should use the available label width.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/MatrixRow.tsx
- size: function
- cause: unconditional help-glyph width reservation
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 5 findings, files read: 6 -->
