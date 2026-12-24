## Editing one map entry can silently clamp an untouched dotted key
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:72 (mapAt)
- scenario: A number map has a literal key `foo.bar` whose value is 80. Its dynamic maximum later falls to 30. Editing a different entry copies the map with `foo.bar` unchanged, but the before-value lookup interprets the dot as nesting, so the panel also rewrites the untouched entry to 30.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: path lookup for literal map keys
- confidence: sure

## Bounds on a sibling use its proposed value even when that sibling is clamped
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:90 (objectAt)
- scenario: A panel object has capacity capped at 40 and load capped by capacity. A custom control writes capacity 60 and load 50 together. Capacity stores as 40, but the load cap sees the proposed 60 through recordAfter, so load stores as 50 and violates its bound against the saved record.
- evidence: read
- severity: medium
- fix: same file and callers of recordAfter
- size: design
- cause: bound reads use the raw write overlay
- confidence: sure

## A section reset can leave a bounded field below its reset value
- where: packages/ui/src/components/PanelCells/panelCells.ts:136 (panelResets)
- scenario: A resettable section contains Capacity (default 100, held 40) and Size (default 80, held 40, maxAt Capacity). The preflight drops Size because resetting it in isolation writes 40. The section resets Capacity to 100 but leaves Size at 40. The scene reset writer already retries dependent leaves, but never receives Size from this section.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSections.tsx
- size: function
- cause: independent reset filtering uses old sibling values
- confidence: sure

## An alias row can offer the target schema's reset instead of its own
- where: packages/ui/src/components/PanelCells/panelCells.ts:135 (panelResets)
- scenario: A kind exposes data.size with default 20 and an alias at a distinct key over an external schema whose data.size defaults to 50. At size 30 the alias row's reset collects the target path, so panelSource resolves it to the direct leaf and writes 20. Editing the alias already resolves through its distinct key and schema.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: function
- cause: reset discards alias identity
- confidence: sure

## A custom renderer can leave selection pointing to an empty row
- where: packages/ui/src/components/PanelCells/selection.tsx:168 (panelMarkedPaths)
- scenario: A custom renderer returns null for an optional leaf in a tab that still contains another visible control. Marking the optional leaf still opens that tab and resolves to the absent row, which cannot receive the mark or be scrolled into view. The section renderer removes null cells but selection resolves against the full schema.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSections.tsx, packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
- size: design
- cause: mark resolution uses declared rows before rendering
- confidence: sure

## A surviving paired field loses focus when its first neighbor reappears
- where: packages/ui/src/components/PanelCells/objectFieldRows.tsx:51 (pairedRows)
- scenario: The first of two paired object fields has a conditional custom renderer that currently returns null. A user focuses the second field, then a model update makes the first draw again. The mark already uses the pair's stable first path, but the React row key switches from the second path to the first and remounts the focused control.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: row key follows first rendered field
- confidence: sure

## Array element reads disappear inside a list write's bounds
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:19 (recordAfter)
- scenario: A list of numbers uses the first entry as a limit for its other entries via a read of data.levels.0. The scene record supports indexed reads. While editing the list, the bounds overlay routes that read through prefObjectField, which rejects the array and yields undefined, so the same bound that the UI resolves against the current record is missing during the write.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: overlay traverses only plain objects
- confidence: sure

## Files read

packages/ui/src/components/PanelCells/nodeBounds.ts
packages/ui/src/components/PanelCells/objectField.tsx
packages/ui/src/components/PanelCells/objectFieldRows.tsx
packages/ui/src/components/PanelCells/panelCells.ts
packages/ui/src/components/PanelCells/panelSections.tsx
packages/ui/src/components/PanelCells/panelSource.ts
packages/ui/src/components/PanelCells/renderContext.ts
packages/ui/src/components/PanelCells/renderLeaf.tsx
packages/ui/src/components/PanelCells/sameMeaning.ts
packages/ui/src/components/PanelCells/selection.tsx

<!-- done: 7 findings, files read: 10 -->
