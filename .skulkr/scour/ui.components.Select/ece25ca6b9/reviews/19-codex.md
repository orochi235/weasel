## Children can send a numeric key to a callback declared to receive a string
- where: packages/ui/src/components/Select/selectKey.ts:35 (useSelectKey)
- scenario: Use the documented children form with the default Select type, put a numeric id on SelectItem, and write onSelectionChange={key => key.toUpperCase()}. The JSX typechecks because SelectItem's id is independent of Select's type parameter. Choosing the row calls the handler with a number and throws. The children form needs either a callback type that reflects its possible keys or an enforced key contract.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/Select/selectItem.tsx
- size: design
- cause: children keys are cast to the parent generic
- confidence: sure

## A required Select held disabled for a reason can block form submission
- where: packages/ui/src/components/Select/Select.tsx:183 (Select)
- scenario: Render an initially blank required Select in a form and disable it with disabledReason="Choose a document first". The hold keeps it focusable and removes its form name, but React Aria still receives isRequired without isDisabled. Removing a native control's name does not exempt it from constraint validation, so the user can be blocked by a required field they cannot fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: submission name and form validation use different disabled states
- confidence: likely

## Choosing a valid empty-string key removes the field's required state
- where: packages/ui/src/components/Select/Select.tsx:185 (Select)
- scenario: Use required with the form test's Frequency options, where None has key "". Selecting None forces isRequired=false on the entire React Aria Select, removing the required semantics from the component while that option is selected. The field remains required and its valid selection should satisfy that requirement without changing its semantics.
- evidence: read
- severity: low
- fix:
- size: design
- cause: native placeholder workaround clears component-wide required state
- confidence: sure

## Form reset drops a default selection that has since become disabled
- where: packages/ui/src/components/Select/selectKey.ts:32 (useSelectKey)
- scenario: Start a named uncontrolled Select on Red, choose Green, then disable the Red option when an external condition changes. Reset the form. React Aria requests the default Red key, but pick drops a disabled key outside arrow navigation. The Select keeps Green instead of restoring its default, even though the same disabled Red can still be displayed when supplied as the initial selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: reset uses the user-pick filter
- confidence: likely

## A below-trigger popup can exceed its viewport width cap
- where: packages/ui/src/components/Select/Select.module.css:132 (.popover:not([data-align]))
- scenario: Put a fill-width Select with popup="below" in an edge-to-edge row on a phone. The popup's min-width becomes the full trigger width, which wins over max-inline-size: calc(100vw - 24px). The popup cannot fit between the viewport insets even when its content is short. The same rule applies to an over popup with nothing selected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: trigger-width minimum overrides viewport maximum
- confidence: sure

## A visual viewport pan leaves the over-trigger popup clamped to the old viewport
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:166 (useViewportResizes)
- scenario: Pinch-zoom, open a controlled over-trigger Select with a late option near the visual viewport's top edge, then pan the zoomed viewport vertically without changing the zoom level. The clamp depends on visualViewport.offsetTop, but only resize events invalidate it. The popup keeps the offset computed for the previous viewport and can sit above the new inset or farther below it than necessary while open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: viewport offset changes can emit scroll without resize
- confidence: likely

## Open popup alignment does not react to an icon resizing after it loads
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:63 (AlignOverTrigger)
- scenario: Open an over-trigger Select whose selected option has a small fixed icon and another option has a wider image icon that is still loading. The image can widen the list's shared icon column after opening and move the selected row's label while the trigger's label stays put. React Aria can reposition its popover, but the custom crossOffset still uses the previous column width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom geometry is measured on renders without observing element size
- confidence: likely

## Files read

packages/ui/src/components/Select/Select.fontOptions.stories.module.css
packages/ui/src/components/Select/Select.fontOptions.stories.tsx
packages/ui/src/components/Select/Select.module.css
packages/ui/src/components/Select/Select.stories.module.css
packages/ui/src/components/Select/Select.stories.tsx
packages/ui/src/components/Select/Select.tsx
packages/ui/src/components/Select/alignOverTrigger.tsx
packages/ui/src/components/Select/collectionRows.tsx
packages/ui/src/components/Select/index.ts
packages/ui/src/components/Select/listbox.module.css
packages/ui/src/components/Select/optionLabels.tsx
packages/ui/src/components/Select/selectItem.tsx
packages/ui/src/components/Select/selectKey.ts
packages/ui/src/components/Select/selectOpen.ts

<!-- done: 7 findings, files read: 14 -->
