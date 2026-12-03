## GradientEditor takes no `readOnly` prop; only a `ReadOnly` scope makes it read-only
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:22 (GradientEditorProps), :87 (GradientEditor)
- scenario: `<GradientEditor value={g} onChange={…} readOnly readOnlyReason="Locked" />` — `GradientEditorProps` extends only `DisableableProps`, and the body calls `useReadOnly()` with no props, so the prop is a type error, and through a spread (`{...props}`) it is dropped silently: the kind switch, space switch, stop track, color field and remove button all stay editable. `ReadOnlyProps` is documented as what "every kit component that is or holds a value control takes", and the sibling `MeshEditor` and `GradientHandles` both extend `HoldProps`. It should extend `HoldProps`, read `useReadOnly(props)`, and put a `ReadOnly` scope around the body (e.g. `holdScope`) so the inner controls refuse edits too.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx
- size: function
- cause: props interface missing ReadOnlyProps; useReadOnly called without own props
- confidence: sure

## Overlay handles carry `aria-readonly` on `role="button"` when read-only
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:81 (HandleOverlay), :187 (DragPoint)
- scenario: `<GradientHandles readOnly … />` (or one under a `ReadOnly` scope): `HandleOverlay` calls `useControlHold(props.hold ?? {})` with the default `readonlyRole: true`, so `hold.focus` holds `aria-readonly: true`, and every `DragPoint` spreads it onto a `<circle role="button">`. `button` does not support `aria-readonly`; `useControlHold`'s own doc says "`aria-readonly` is left off where the role does not take it", and every other button-role target (SwatchGrid, Timeline, PageTabs, Transport, …) passes `{ readonlyRole: false }`. The shared hold fixture asserts a button-role target never carries it. The same overlay serves `MeshHandles`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: line
- cause: useControlHold called without readonlyRole: false for button-role targets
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

<!-- done: 2 findings, files read: 14 -->
