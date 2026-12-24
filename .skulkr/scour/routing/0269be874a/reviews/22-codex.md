## A compound rule silently ignores selector fields on the same node
- where: packages/routing/src/eligibility/rule.ts:189 (evaluate)
- scenario: A caller writes `{ focused: true, all: [{ mode: 'normal' }] }` as a Rule to require both conditions. TypeScript accepts the mixed object, but it passes on an unfocused normal-mode canvas because the all branch never reads focused. The types should reject mixed nodes if the fields are not meant to compose.
- evidence: read
- severity: medium
- fix: packages/routing/src/eligibility/rule.ts
- size: design
- cause: non-exclusive rule union
- confidence: sure

## Menu action overrides disappear when an action has multiple variants
- where: packages/routing/src/menus/resolveMenu.ts:194 (actionRows)
- scenario: A menu author gives a variant-producing action leaf an icon and an activeIf condition. With one resolved variant the row applies both overrides. With two resolved variants both rows fall back to the action metadata and checked state, even though the same leaf still declares the overrides.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: line
- cause: variant expansion drops leaf metadata
- confidence: sure

## Drag previews expose descriptors as fully readable ingest items
- where: packages/routing/src/ingestion/ingestItems.ts:117 (itemTypesFromDataTransfer)
- scenario: On a regular PNG drag, a caller inspecting the advertised IngestItem union sees neither declared kind at runtime. A type-correct visitor that handles the file branch and otherwise uses `item.text.length` throws on the pending file descriptor. The exported return type also lets callers pass the preview straight to code expecting owned files and text. The drop preflight has the same mismatch for pending strings.
- evidence: read
- severity: medium
- fix: packages/routing/src/ingestion/ingestItems.ts, packages/routing/src/interactions/dispatcher/channels/ingest.ts, packages/gestures/src/ui/inputEvent.ts
- size: design
- cause: pending descriptors cast to payload union
- confidence: sure

## Contributions to a shared menu lose their root conditions
- where: packages/routing/src/menus/pickMenu.ts:36 (mergeMenuDefs)
- scenario: An ambient menu contributes general commands and a tool contributes more commands to the same id under a root showIf for a preference. When that preference is false, the tool commands still appear because merging copies just the tool group's children. Conversely, a false condition on the ambient group hides the entire merged menu, including the tool's independent contribution.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/pickMenu.ts
- size: design
- cause: first contribution supplies conditions for all children
- confidence: sure

## Adding a map entry leaves it inaccessible in the open menu
- where: packages/routing/src/menus/compoundRows.ts:146 (mapRows)
- scenario: Open an initially empty map submenu and enter a key in Add. The text control writes the new entry while the menu stays open, but the map rows were built from the original keys and the standard host only redraws on definition changes. The new value cannot be edited or removed until reopening.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts, packages/routing/src/menus/menuHost.ts
- size: design
- cause: structural value changes do not invalidate menu entries
- confidence: sure

## A flattened canvas returns non-finite pointer coordinates
- where: packages/routing/src/viewport/clientToCanvas.ts:125 (clientToCanvasRect)
- scenario: While a canvas wrapper animates from scaleX(0), a client point at its collapsed edge converts to NaN on x, and a point away from that edge converts to infinity. The helper exposes those as ordinary canvas coordinates to callers composing with viewport transforms. A collapsed axis needs a defined fallback or an explicit unmappable result.
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/clientToCanvas.ts
- size: design
- cause: unguarded division by a collapsed axis
- confidence: sure

## Rebuilding the size store while its ref is empty preserves a stale size
- where: packages/routing/src/viewport/useElementSize.ts:73 (elementSizeStore.sync)
- scenario: A component conditionally removes its measured element in the same render that changes beforePaint. The new store starts with the previously rendered nonzero size. Its initial ref and watched element are both null, so neither the layout sync nor subscribing measures the empty ref. The caller keeps the old dimensions until an element appears again.
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/useElementSize.ts
- size: line
- cause: empty ref skipped during initial measurement
- confidence: sure

## A stale union field edit can switch the union back to an old variant
- where: packages/routing/src/menus/compoundRows.ts:181 (unionRows)
- scenario: Open a menu on a union's first variant and start editing a numeric field. While the menu is still open, change the union to its second variant through another control or history. Committing the open field writes the first variant's default plus the edit, replacing the newer variant and losing its values.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: function
- cause: stale field setter falls back to a different variant's defaults
- confidence: sure

## An action settings editor drops the menu row's declared shortcut
- where: packages/routing/src/menus/resolveMenu.ts:146 (settingsOf)
- scenario: A menu author supplies an explicit shortcut display override on an action leaf. A plain action renders it, but adding a settings form to the same action silently discards the override in the submenu row. A shortcut override should be rendered where supported or rejected for that row shape.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts, packages/menu/src/entries.ts
- size: design
- cause: settings submenu omits shortcut metadata
- confidence: sure

## A whitespace-only debug setting overrides the working legacy setting
- where: packages/routing/src/dlog.ts:50 (read)
- scenario: With `weaseldraw.debug` set to `*`, paste spaces into `weasel.debug`. A truly empty value falls through to the legacy setting, but spaces split into zero namespaces and stop the search, disabling all logging. Likewise ` true ` is treated as the literal namespace true despite whitespace being accepted around namespace tokens.
- evidence: read
- severity: low
- fix: packages/routing/src/dlog.ts
- size: line
- cause: inconsistent trimming before parsing and fallback
- confidence: sure

## Files read

packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/menus/MenuHostContext.tsx
packages/routing/src/menus/compoundRows.ts
packages/routing/src/menus/menuHost.ts
packages/routing/src/menus/paths.ts
packages/routing/src/menus/pickMenu.ts
packages/routing/src/menus/resolveMenu.ts
packages/routing/src/menus/separators.ts
packages/routing/src/menus/types.ts
packages/routing/src/menus/valueRows.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 10 findings, files read: 27 -->
