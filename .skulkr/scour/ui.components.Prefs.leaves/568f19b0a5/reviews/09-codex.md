## Drop targeting can return a mark from a form outside the supplied root
- where: packages/ui/src/components/Prefs/dropTarget.ts:221 (prefDropTargetAt)
- scenario: Pass a subtree within a form as root and hit an element in that subtree. The hit passes the root containment check, but closest finds a form ancestor outside root. The function can return that ancestor's pane or a sibling row selected by snapping, although the supplied root contains no form there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ancestor lookup escapes root boundary
- confidence: sure

## Drop preview reorders numeric schema keys around the placeholder
- where: packages/ui/src/components/Prefs/drop.ts:81 (withDrop)
- scenario: A group has child keys "1" and "2". Preview an insertion before "1". The walk inserts the placeholder first, but Object.fromEntries produces an object whose integer-index keys enumerate first, so the preview draws the placeholder after both rows.
- evidence: read
- severity: low
- fix:
- size: design
- cause: object enumeration overrides insertion order
- confidence: sure

## A disabled map item still allows structural edits to every entry
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:105 (renderLeaf)
- scenario: Set a map item's enableIf to false using a root preference. Entry conditions disable the values, but MapEditor receives only the map leaf's disabled flag, so its key fields, Add, and Remove still rewrite the collection. The plain text list path uses entriesDisabled to lock the collection for the same item-wide condition.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/entry.ts
- size: line
- cause: collection control omits wildcard item disabled state
- confidence: sure

## Compound readouts still expose editing controls
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:85 (renderLeaf)
- scenario: Declare a map or union with readout: true. The map still lets readers add, remove, or edit entries and the union still lets them switch variants. Both bypass prefFieldProps, where the readout flag is applied for scalar controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/MapEditor.tsx, packages/ui/src/components/Prefs/UnionPicker.tsx, packages/ui/src/components/Prefs/ListLeaf.tsx, packages/ui/src/components/Prefs/objectFieldContext.ts
- size: design
- cause: readout applied only when building scalar props
- confidence: sure

## A renderer for a specific string-list entry is bypassed
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:93 (renderLeaf)
- scenario: Set renderers["tags.0"] for the first entry of a string list using the default input control. Only renderers.string is checked before ListLeaf takes its plain-text path, which never calls renderItem. The same explicit path works for an item with control: "textarea".
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/ListLeaf.tsx, packages/ui/src/components/Prefs/unmatchedRenderers.ts
- size: function
- cause: list fast path checks kind renderers only
- confidence: sure

## Renderer validation warns about paths that actually render collection entries
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:22 (pathsAndKinds)
- scenario: Register a renderer at "phases.0.gain" for a field in the first object-list entry. renderNestedLeaf looks up that exact path, but the diagnostic walks the item at "phases" and records "phases.gain", so it warns that a working renderer draws nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: schema walk omits the runtime entry segment
- confidence: sure

## The log scale cache grows with every distinct caller label
- where: packages/ui/src/components/Prefs/prefNumberScale.ts:21 (guardedLog)
- scenario: An application using the exported scale helper supplies each user-created slider's name as the warning label. Even if every domain is valid and the sliders are deleted, each name and factory stays in a module-global Map for the page lifetime.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded cache keyed by caller strings
- confidence: sure

## Unmatched renderer warnings retain arbitrary schema paths for the page lifetime
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:39 (warnUnmatchedRenderers)
- scenario: In a long-lived development schema editor, generated renderer paths become briefly unmatched as schemas are replaced. Each unique unmatched path is retained after its form and schema are gone, so repeated edits keep growing the global Set.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded global diagnostic deduplication
- confidence: sure

## Selection leaves document listeners attached when a press loses its release
- where: packages/ui/src/components/Prefs/selection.ts:177 (useSelectedRow)
- scenario: Press in the form, switch windows before releasing, and unmount the form without any pointerup or pointercancel reaching its document. The document retains the listeners and their closure until a later pointer release reaches it. Repeated interrupted presses can leave multiple pairs attached.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release listeners have no teardown or blur cleanup
- confidence: sure

## Right-click changes the preference selection
- where: packages/ui/src/components/Prefs/selection.ts:180 (useSelectedRow)
- scenario: Right-click an unselected row while several other rows are selected. Pointerdown immediately reports a plain pick and can collapse the selection before the context menu opens. A modified right-click can also toggle or extend it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pointerdown selection ignores pointer button
- confidence: sure

## Number entries ignore value-dependent bounds
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:48 (entryContext)
- scenario: Set maxAt on a list's number item so that it reads a root cap of 10. The number control for an entry allows 11 because entryContext passes the item straight through and prefFieldProps reads only concrete bounds. The same number schema as an object field resolves maxAt through leafAtValues.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: collection entry context skips bound resolution
- confidence: sure

## A disabled alias of an object can leave its fields enabled
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:73 (objectFieldContext)
- scenario: In a form, disable an alias via its own enableIf while the object it points to is enabled. The alias row is disabled, but its fields ask the target's disabledAt, which returns false for them, and the object row delegates disabled handling to its fields. Editing one can still write to the target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsRow.tsx
- size: function
- cause: descendant status loses alias-side conditions
- confidence: sure

## Font fields lose their siblings in standalone object controls
- where: packages/ui/src/components/Prefs/leafField.ts:28 (leafField)
- scenario: Render a standalone PrefControl over an object containing fontFamily and fontWeight. Its record source only holds the whole object at its own path, so the source lookup for the neighboring family's path returns undefined. leafField supplies that result explicitly, preventing fontWeightProps from using the actual family in ctx.siblings.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: explicit source reads mask the sibling record
- confidence: sure

## Gaps between loose rows in list layout have no drop target
- where: packages/ui/src/components/Prefs/dropTarget.ts:187 (hit)
- scenario: Use list layout with two loose leaves, and move a drag into the short CSS gap between their rows. The point lies inside no measured box and there is no rail, so hit returns null before it can snap to a nearby row. An equivalent gap in a measured group uses ROW_SNAP.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsForm.tsx
- size: function
- cause: row snapping requires a containing group box
- confidence: sure

## Drag autoscroll misaligns cached targets under a scaled ancestor
- where: packages/ui/src/components/Prefs/dropTarget.ts:160 (hit)
- scenario: Preview a drop in a pane under transform: scale(0.5), then scroll the pane down 40 CSS pixels while the preview is active. Its rows move 20 client pixels, but hit adds 40 to the client point before testing the measured client rectangles, so the mark can jump to another row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw scroll offsets added to client-space geometry
- confidence: sure

## Selecting an outer fragment leaves rows in an inner fragment unmarked
- where: packages/ui/src/components/Prefs/selection.css:6 (fragment selection selector)
- scenario: Select a fragment that contains another fragment with a visible leaf. The selector highlights the inner fragment element, whose display: contents gives it no box, and never reaches the leaf. A leaf immediately inside the outer fragment receives the visible mark.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/selection.ts
- size: function
- cause: fragment highlight selector only reaches immediate children
- confidence: sure

## Scrollbar tracking leaves the last attribute behind at teardown
- where: packages/ui/src/components/Prefs/scrollbar.ts:18 (markScrollbar)
- scenario: Attach tracking to a pane with a classic scrollbar, then stop tracking while retaining the node. The returned observer cleanup leaves data-scrollbar on the element, so it keeps the tracked padding even if the scrollbar is later removed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cleanup disconnects observer without removing the attribute
- confidence: sure

## A nested form's row can select a path in the outer form
- where: packages/ui/src/components/Prefs/selection.ts:155 (useSelectedRow)
- scenario: A custom renderer mounts another PrefsForm with its own onSelect. Press a row in the inner form. The event bubbles to the outer form, whose closest lookup finds the same inner row and calls its own onSelect with an inner-schema path. The outer form can select the wrong row if both schemas reuse the key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection lookup ignores nested form ownership
- confidence: sure

## A selection arriving before its tab exists never opens that tab
- where: packages/ui/src/components/Prefs/selection.ts:86 (useHeldTab)
- scenario: Keep a tab run mounted with tab A open, then select a field in tab B while B is filtered out. When clearing the filter restores B while retaining that selection, holder becomes B but lead has not changed, so the hook keeps A open and the selected field stays out of view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab follow state observes lead without holder
- confidence: likely

## Files read

packages/ui/src/components/Prefs/UnionPicker.module.css
packages/ui/src/components/Prefs/UnionPicker.stories.tsx
packages/ui/src/components/Prefs/UnionPicker.tsx
packages/ui/src/components/Prefs/actionShortcutText.ts
packages/ui/src/components/Prefs/commitPolicy.ts
packages/ui/src/components/Prefs/compound.ts
packages/ui/src/components/Prefs/drop.ts
packages/ui/src/components/Prefs/dropMotion.ts
packages/ui/src/components/Prefs/dropTarget.ts
packages/ui/src/components/Prefs/entry.ts
packages/ui/src/components/Prefs/fragment.module.css
packages/ui/src/components/Prefs/frames.tsx
packages/ui/src/components/Prefs/groupHeading.tsx
packages/ui/src/components/Prefs/hidden.module.css
packages/ui/src/components/Prefs/hidden.tsx
packages/ui/src/components/Prefs/index.ts
packages/ui/src/components/Prefs/leafAtValues.ts
packages/ui/src/components/Prefs/leafField.ts
packages/ui/src/components/Prefs/objectFieldContext.ts
packages/ui/src/components/Prefs/objectRows.tsx
packages/ui/src/components/Prefs/offTitle.module.css
packages/ui/src/components/Prefs/offTitle.tsx
packages/ui/src/components/Prefs/prefField.tsx
packages/ui/src/components/Prefs/prefLeaf.story.tsx
packages/ui/src/components/Prefs/prefNumberScale.ts
packages/ui/src/components/Prefs/registeredActions.ts
packages/ui/src/components/Prefs/renderContext.ts
packages/ui/src/components/Prefs/renderLeaf.tsx
packages/ui/src/components/Prefs/reset.tsx
packages/ui/src/components/Prefs/schema.ts
packages/ui/src/components/Prefs/scrollbar.ts
packages/ui/src/components/Prefs/selection.css
packages/ui/src/components/Prefs/selection.ts
packages/ui/src/components/Prefs/splitRows.ts
packages/ui/src/components/Prefs/stuckHeading.ts
packages/ui/src/components/Prefs/surfaceControls.ts
packages/ui/src/components/Prefs/unmatchedRenderers.ts
packages/ui/src/components/Prefs/useLeafAction.tsx
packages/ui/src/components/Prefs/useParamsPolicy.ts

<!-- done: 19 findings, files read: 39 -->
