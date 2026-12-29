## Native picker listeners survive ref teardown on React 18
- where: packages/ui/src/components/ColorField/usePickerClose.ts:21 (usePickerClose)
- scenario: Mount ColorField on React 18 and retain its native input, for example in an integration test. Unmount the field. React calls the ref with null and ignores its returned cleanup, so dispatching a native change on the retained input still calls the detached field's listener. Detaching should remove both the listener and the finish registration.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: cleanup relies on React 19 ref returns
- confidence: sure

## ComboBox drops its documented input ref on React 18
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:116 (ComboBox)
- scenario: A React 18 form passes a ref to ComboBox to focus an invalid field. React reserves ref and does not pass it to the plain function component, so the ref never receives the input. The package declares React 18 support and the ComboBox API promises the text input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: React 19 ref-as-prop on a React 18 supported component
- confidence: sure

## Explicit ComboBox rows can send keys the callbacks’ types exclude
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:192 (ComboBox)
- scenario: Render a ComboBox with explicit children, including a ComboBoxItem with numeric id 42. With the default string type parameter, a selection handler that calls key?.toUpperCase() typechecks and throws on selection. The explicit item accepts either React Aria key type independently of the parent, while both selection and commit callbacks cast the result to the parent's type.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: explicit children do not constrain the selection key type
- confidence: sure

## ComboBox restores an old label over a controlled empty input
- where: packages/ui/src/components/ComboBox/comboBoxFrame.tsx:66 (ComboBoxFrame)
- scenario: A server-backed ComboBox controls both the selection and query. It has previously shown the selected row. While the input is unfocused, the host clears the query and replaces the results, retaining the selected key, which is absent from the new results. The layout effect calls onInputChange with the cached label and can undo the query reset and start a fresh request. A controlled empty input should keep the text supplied by the host.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: cached label restoration ignores input ownership
- confidence: sure

## An unbroken disabled reason overflows the command palette row
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:93 (.reason)
- scenario: On a narrow viewport, supply a custom disabled reason such as “Select customer_account_verification_configuration before running this command.” The reason's box is capped at half the row but its identifier has no wrap opportunity, so it protrudes into the shortcut area or past the edge of the list. The reason should wrap within its assigned width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bounded flex item lacks long-word wrapping
- confidence: sure

## A failed request reopens a ComboBox the user dismissed
- where: packages/ui/src/components/ComboBox/comboBoxFrame.tsx:77 (ComboBoxFrame)
- scenario: Type into a server-backed ComboBox with stale results still visible, then press Escape while the request is pending. Escape closes the list and leaves focus in the input. When the request fails, the effect opens the list again without further input. A dismissed list should stay closed until the user reopens it or starts another query.
- evidence: read
- severity: low
- fix:
- size: function
- cause: delayed error opening ignores explicit dismissal
- confidence: sure

## A highlighted selection can commit after disabledKeys disables it
- where: packages/ui/src/components/ComboBox/comboBoxFrame.tsx:95 (ComboBoxFrame)
- scenario: Open a ComboBox with a selected option highlighted, then add its key to disabledKeys while it remains highlighted, before pressing Enter. The capture handler checks item props only and arms a repick. React Aria's already-selected commit path also bypasses its selection eligibility check, so either its callback or the kit's fallback emits onCommit for the disabled key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit guard ignores collection-level disabled keys
- confidence: likely

## Files read

packages/ui/src/components/ColorField/ColorField.tsx
packages/ui/src/components/ColorField/index.ts
packages/ui/src/components/ColorField/readHex8.ts
packages/ui/src/components/ColorField/useColorPickBoundary.ts
packages/ui/src/components/ColorField/usePickerClose.ts
packages/ui/src/components/ColorModeControl/ColorModeControl.stories.module.css
packages/ui/src/components/ColorModeControl/ColorModeControl.stories.tsx
packages/ui/src/components/ColorModeControl/ColorModeControl.tsx
packages/ui/src/components/ColorModeControl/colorModes.ts
packages/ui/src/components/ColorModeControl/index.ts
packages/ui/src/components/ComboBox/ComboBox.module.css
packages/ui/src/components/ComboBox/ComboBox.stories.module.css
packages/ui/src/components/ComboBox/ComboBox.stories.tsx
packages/ui/src/components/ComboBox/ComboBox.tsx
packages/ui/src/components/ComboBox/comboBoxFrame.tsx
packages/ui/src/components/ComboBox/index.ts
packages/ui/src/components/CommandPalette/CommandPalette.module.css
packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx

<!-- done: 7 findings, files read: 18 -->
