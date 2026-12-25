## ActionTable drops alternative keys within a single binding
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: An action declares a key binding for both Delete and Backspace, using the same key array supported by the pen fixture. Both fire the action, but the table shows only Delete because keySpecShortcut takes the first chip.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ActionTable.tsx
- size: function
- cause: single-shortcut projection
- confidence: sure

## ActionTable hides forbidden modifiers on bindings rendered as keycaps
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: A binding for k with alt explicitly false renders the same as one with alt unspecified, although Alt+k is permitted by the second spec and forbidden by the first. The keycap path returns before collecting forbidden modifiers.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ActionTable.tsx
- size: line
- cause: lossy keycap fast path
- confidence: sure

## ToolTable omits alternate tool switch keys
- where: packages/devtools/src/toolkit/ToolTable.tsx:30 (ToolTable)
- scenario: ToolsApi.shortcuts supplies two keys that switch to the same tool. The Switch column displays only the first even though both remain in force.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/ToolTable.tsx
- size: function
- cause: first shortcut selected from array
- confidence: sure

## Reflected routes and conflicts use the losing entry when slots share an ID
- where: packages/devtools/src/toolkit/useToolReflection.ts:55 (slottedTools)
- scenario: A mounted registry tool and an ambient entry share an ID and have different bindings. Reflection keeps the registry entry and builds its route and conflict data from it. The live canvas uses routedEntries, which keeps the ambient entry ahead of a contribution or registry tool, so the tables omit the actual bindings and show displaced ones.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/useToolReflection.ts
- size: function
- cause: reflected slot precedence diverges from dispatcher
- confidence: sure

## The standalone resolver can choose a preset entry over a same-ID ambient entry
- where: packages/devtools/src/toolkit/ResolutionView.tsx:113 (ResolutionView)
- scenario: Supply the reflection hook's bindingTools, with an ambient entry and a preset contribution sharing an ID. The catalog's last-write-wins Map keeps the contribution, while the live canvas keeps the ambient entry. The catalog resolves the wrong binding set. The picker catalog can still offer choices from both.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionView.tsx, packages/devtools/src/toolkit/useToolReflection.ts
- size: design
- cause: slot precedence lost when assembling the catalog
- confidence: sure

## Live verdicts can stay stale after canvas context changes
- where: packages/devtools/src/toolkit/ResolutionView.tsx:99 (ResolutionView)
- scenario: In ToolkitBuilder, choose an input that matches an action requiring selection, then select or deselect a node on the canvas while keeping the active tool and picker input unchanged. The stable resolve callback can read the latest context from canvasRef, but the effect has no selection or context dependency, so the old disabled or fires verdict can persist.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionView.tsx, apps/draw/src/dev/ToolkitBuilder.tsx
- size: design
- cause: cached live query lacks context invalidation
- confidence: likely

## The target picker cannot exercise chrome named only by a predicate
- where: packages/devtools/src/toolkit/resolutionInput.ts:162 (targetOptionsFor)
- scenario: Inspect the selection resize binding or path edit bendSegment binding, which declares its chrome target through kindOf. Without another binding naming that chrome as a string, the picker can never synthesize a hit for it. The row also never appears to carry the approximation badge.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/resolutionInput.ts, packages/devtools/src/toolkit/ResolutionControls.tsx
- size: design
- cause: selectable chrome kinds come solely from literal targets
- confidence: sure

## Resolution cannot reproduce the physical-code fallback on non-US layouts
- where: packages/devtools/src/toolkit/resolutionInput.ts:99 (synthesizeInput)
- scenario: A tool option step binds BracketRight as well as the character ]. On a layout that reports a different character from the physical BracketRight position, the canvas still matches the code. The picker offers only key strings and the synthetic event carries no code, so the actual keystroke cannot be inspected.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/resolutionInput.ts, packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: keyboard synthesis models only event.key
- confidence: sure

## Resolution cannot inspect held-key bindings
- where: packages/devtools/src/toolkit/resolutionInput.ts:25 (RESOLUTION_GESTURES)
- scenario: Try to inspect the space-held offhand action. The only keyboard picker synthesizes kind key, which the matcher always rejects for keyHeld, so the held action cannot appear even though its binding is in the canvas.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/resolutionInput.ts, packages/devtools/src/toolkit/ResolutionControls.tsx
- size: design
- cause: held key event missing from supported gesture picks
- confidence: sure

## RouteTable renders routes to different actions and views as identical
- where: packages/devtools/src/toolkit/RouteTable.tsx:31 (RouteTable)
- scenario: A tool declares an otherwise identical drag for a minimap view and for the main surface, with different actions. RegistryEntry carries both actionId and views, but the rendered table hides both. The duplicate-looking rows cannot explain which action each route fires or where it applies.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/RouteTable.tsx
- size: function
- cause: row projection drops action and view
- confidence: sure

## ActionTable labels eligibility failures using a different context from the state it displays
- where: packages/devtools/src/toolkit/ActionTable.tsx:31 (ActionTable)
- scenario: An action is ineligible in the actions registry's active scope but eligible in the table's nearest dep registry, or the table is mounted outside any dep registry. useActionStates returns a disabled state without a reason from the active scope. The table then reads eligibility from the local context and can label the row disabled instead of ineligible.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ActionTable.tsx, packages/ui/src/components/ActionBar/useActionStates.ts
- size: function
- cause: eligibility evaluated independently against another scope
- confidence: sure

## The resolution stories open on inputs that do not show their advertised candidates
- where: packages/devtools/src/toolkit/ResolutionView.stories.tsx:14 (Default, PenActive, HotkeyHeld)
- scenario: Default synthesizes a primary drag, so the fixture's middle-button ambient pan never appears below move. PenActive and HotkeyHeld also open on selected-body with no affordance, so the pen's anchor predicate cannot match and neither story demonstrates the pen winning on load.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/ResolutionView.stories.tsx, packages/devtools/src/toolkit/toolkit.fixtures.ts
- size: function
- cause: story inputs differ from fixture match conditions
- confidence: sure

## Files read

packages/devtools/src/toolkit/ActionTable.module.css
packages/devtools/src/toolkit/ActionTable.stories.tsx
packages/devtools/src/toolkit/ActionTable.tsx
packages/devtools/src/toolkit/ConflictTable.stories.tsx
packages/devtools/src/toolkit/ConflictTable.tsx
packages/devtools/src/toolkit/ResolutionControls.tsx
packages/devtools/src/toolkit/ResolutionView.module.css
packages/devtools/src/toolkit/ResolutionView.stories.tsx
packages/devtools/src/toolkit/ResolutionView.tsx
packages/devtools/src/toolkit/RouteTable.stories.tsx
packages/devtools/src/toolkit/RouteTable.tsx
packages/devtools/src/toolkit/ToolTable.stories.tsx
packages/devtools/src/toolkit/ToolTable.tsx
packages/devtools/src/toolkit/gridCells.tsx
packages/devtools/src/toolkit/resolutionInput.ts
packages/devtools/src/toolkit/tables.module.css
packages/devtools/src/toolkit/toolkit.fixtures.ts
packages/devtools/src/toolkit/useToolReflection.ts

<!-- done: 12 findings, files read: 18 -->
