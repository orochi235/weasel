## Typing a stop position snaps it to a whole percent, though the field shows and the track sets tenths
- where: packages/ui/src/components/GradientEditor/StopEditor.tsx:36 (StopEditor, position NumberField)
- scenario: The position field uses `style: 'percent'` and passes no `step`. React Aria's number field state falls back to a clamp step of 0.01 for percent and snaps every typed value to it on commit (`snapValueToStep`). Type `12.5%` and the stop moves to 0.13, not 0.125. Type `33.3%` and it moves to 0.33. The field formats one decimal (`maximumFractionDigits: 1`, and the CSS comment says it holds `33.3%`), and the track drags in 0.005 steps, so a 12.5% stop dragged into place reads `12.5%`, but you can't type that value back. It should accept tenths of a percent.
- evidence: read (StopEditor passes no step; kit NumberField.tsx passes no step through; the fallback to 0.01 for percent is React Aria's documented behavior, which I didn't run)
- severity: medium
- fix: packages/ui/src/components/GradientEditor/StopEditor.tsx
- size: line
- cause: no `step` on a percent NumberField
- confidence: likely

## Adding a stop, or a removal that moves the selection, fires onSelectionChange twice
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:62 (focusNext land callback) with :120 (track onFocus)
- scenario: Press on bare track to add a stop with a controlled `selectedStop`. The land callback calls `select(newIndex)`, which reports it. Then `handleEls()[index].focus()` fires the track's `onFocus` synchronously, and that calls `select(newIndex)` again from the same render's closure, where `asked` is still the old index. `onSelectionChange(newIndex)` fires twice. The same happens after removing a stop below the selected one, whenever focus moves to a new handle element. It should report once.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useStopSelection.ts
- size: function
- cause: early-return compares against a stale `asked` from the render's closure
- confidence: likely

## An uncontrolled editor keeps the old stop index when `value` becomes a different gradient
- where: packages/ui/src/components/GradientEditor/useStopSelection.ts:29 (useStopSelection)
- scenario: An inspector keeps one `<GradientEditor>` mounted and swaps `value` when the user selects another node. `own` is seeded once by `useState(order[0])`. If stop 3 was selected on node A, node B's editor opens on node B's stop 3 (any stop, possibly mid-ramp), not on the first stop along the gradient as the doc says ("It starts on the first stop along the gradient"). Only an out-of-range index falls back to `order[0]`.
- evidence: read
- severity: low
- size: function
- cause: selection state not reset when the stop list is replaced
- confidence: likely

## GradientEditor doesn't take `readOnly` / `readOnlyReason`, which the kit's hold contract requires of a value control's container
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:21 (GradientEditorProps extends DisableableProps)
- scenario: `ReadOnlyProps` is documented as "What every kit component that is or holds a value control takes", and `GradientHandles` beside it takes the full `HoldProps`. GradientEditor extends only `DisableableProps` and reads `useReadOnly()` with no own props. So `<GradientEditor readOnly … />` is a type error, and a spread from a held `{...holdProps}` silently drops `readOnly`. The only way to make it read-only is to wrap it in a `<ReadOnly>` scope.
- evidence: read
- severity: low
- size: function
- cause: props interface extends DisableableProps instead of HoldProps
- confidence: sure

## Files read
packages/ui/src/components/GradientEditor/GradientEditor.module.css
packages/ui/src/components/GradientEditor/GradientEditor.stories.tsx
packages/ui/src/components/GradientEditor/GradientEditor.tsx
packages/ui/src/components/GradientEditor/GradientHandles.stories.module.css
packages/ui/src/components/GradientEditor/GradientHandles.stories.tsx
packages/ui/src/components/GradientEditor/GradientHandles.tsx
packages/ui/src/components/GradientEditor/GradientStops.module.css
packages/ui/src/components/GradientEditor/GradientStops.tsx
packages/ui/src/components/GradientEditor/StopEditor.tsx
packages/ui/src/components/GradientEditor/handleOverlay.module.css
packages/ui/src/components/GradientEditor/handleOverlay.tsx
packages/ui/src/components/GradientEditor/index.ts
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts

<!-- done: 4 findings, files read: 14 -->
