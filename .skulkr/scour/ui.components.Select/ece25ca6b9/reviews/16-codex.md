## Removing the selected empty-string option leaves a required Select valid
- where: packages/ui/src/components/Select/Select.tsx:185 (Select)
- scenario: A required frequency field has the empty-string “None” option selected. Its options reload without “None” and the trigger shows the placeholder because the key has no row. The wrapper still suppresses native required validation from the stale key, so the form can submit with no available option selected.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: required exception checks the stored key without checking the collection
- confidence: sure

## A read-only Select ignores form reset
- where: packages/ui/src/components/Select/selectKey.ts:32 (useSelectKey)
- scenario: An uncontrolled named Select defaults to Red. Choose Green, then put the form in read-only mode and use its reset button. The key-change handler drops the reset along with user picks, so the trigger and subsequent form data still say Green. A form reset should restore Red even while editing the field is blocked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: form resets and user picks share the hold guard
- confidence: sure

## Form reset cannot restore a disabled default option
- where: packages/ui/src/components/Select/selectKey.ts:32 (useSelectKey)
- scenario: A form opens with a saved legacy option as the uncontrolled default and marks that option disabled so users can only move to supported choices. After choosing a supported option, reset sends back the legacy key, but the held-pick filter rejects it. The same default was accepted on mount and should be restored by reset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/heldItem.ts
- size: design
- cause: form resets go through the disabled-option pick filter
- confidence: sure

## A viewport-wide trigger forces its below popup past the viewport inset
- where: packages/ui/src/components/Select/Select.module.css:131 (below popup styles)
- scenario: Use a fill-width Select in a full-width mobile toolbar with `popup="below"`, or open the default popup before a value is selected. The minimum width is the trigger width, which exceeds the viewport minus the two 12px insets. CSS gives the minimum precedence over the maximum, so the popup cannot fit inside the edges and can clip at the viewport.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: minimum width can exceed the viewport cap
- confidence: sure

## Changing icons on an open list can exhaust or bypass repositioning
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:73 (AlignOverTrigger)
- scenario: Keep a controlled Select open while asynchronously updated option data adds or swaps icon glyphs under the same keys and labels. Inserting an icon can switch the list to a table and widen its icon column without changing its text or selected DOM node. Once four adjustments have been spent, the guard returns before measuring this new layout, leaving the old offset and the selected label displaced from the trigger until another tracked input changes.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: measurement budget is keyed by text and selection identity rather than geometry
- confidence: sure

## An icon and its label cannot both align when the portal reverses their order
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:159 (matchOf)
- scenario: Render an RTL Select in a local `dir="rtl"` panel and send its popup to an LTR portal container. An icon-bearing value puts the icon to the right of its label while the popup table puts it to the left. The alignment code moves the popup as a unit and changes justification without changing column direction, so it cannot land both the icon and its label on the trigger's copy.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/Select/listbox.module.css
- size: function
- cause: table column direction comes from the portal rather than the trigger
- confidence: sure

## A disabled required Select can still block form submission when it has a reason
- where: packages/ui/src/components/Select/Select.tsx:183 (Select)
- scenario: A form has a required Select with no choice yet, and a mode switch disables it with a `disabledReason`. The wrapper removes its submission name and keeps the trigger focusable, but passes required to the still-enabled native form control. An unnamed required select still participates in constraint validation, so the user can be blocked by a field they cannot fill. Disabling the same field without a reason disables the native control and allows submission.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: disabling form submission by removing the name leaves native validation active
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
