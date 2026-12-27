## Form reset leaves an edited Select value in place while it is read-only
- where: packages/ui/src/components/Select/selectKey.ts:32 (useSelectKey)
- scenario: In a named uncontrolled form Select with default Red, choose Green, toggle readOnly while a form-level reset action remains available, then reset the form. The React Aria reset change to Red goes through the same shut gate as keyboard picks and gets dropped. The Select still shows and submits Green after reset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: form reset and user picks share the shut gate
- confidence: sure

## Rich options can omit the text required for type-to-select
- where: packages/ui/src/components/Select/selectItem.tsx:65 (SelectItemProps)
- scenario: Give an explicit item a styled label such as <strong>Green</strong> and omit textValue. The props accept it, but textValueOf yields undefined and React Aria sees wrapper elements as the row children. Typing G misses the visually labeled row. The options-array API accepts the same omission for an element label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/listOption.ts, packages/ui/src/components/Select/optionLabels.tsx
- size: design
- cause: optional search text for element labels
- confidence: sure

## A required Select disabled with a reason can block form submission
- where: packages/ui/src/components/Select/Select.tsx:183 (Select)
- scenario: Put a blank required Select in a form and disable it with disabledReason="Choose a project first". The wrapper removes its name, but the hidden native select is still enabled and required. The form fails native validation on the disabled field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disabled submission and constraint validation handled separately
- confidence: sure

## A controlled Select cannot report form reset to an initially blank value
- where: packages/ui/src/components/Select/selectKey.ts:35 (useSelectKey)
- scenario: Start a named controlled Select with selectedKey={null}, update the key from onSelectionChange when the user picks Green, then reset the form. React Aria reports null for the reset, but the wrapper drops that callback and the parent keeps supplying Green. The equivalent uncontrolled Select clears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: change contract omits clearing a controlled value
- confidence: sure

## A Select cannot reset to a default option that has since been disabled
- where: packages/ui/src/components/Select/selectKey.ts:32 (useSelectKey)
- scenario: Start a named uncontrolled Select at Red, choose Green, then update the options so Red is disabled. Reset the form. React Aria requests the default Red, but the held-item guard rejects it as if the user picked it. Green persists even though a disabled row is valid as a programmatically assigned selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: reset uses interactive option eligibility
- confidence: sure

## An icon list loses label alignment when a right-to-left trigger portals into a left-to-right host
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:159 (matchOf)
- scenario: Put an Arabic Select under a local dir="rtl" and portal its options to a left-to-right overlay host. Give any row an icon. The alignment code matches the right edges of the label boxes and marks the popover as end-aligned, but the icon grid still puts icons on the left and lets its stretched text cells draw text from the left. With a short selected label and a longer sibling, the selected text visibly shifts when the menu opens.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/listbox.module.css, packages/ui/src/components/Select/Select.module.css
- size: design
- cause: icon grid ignores alignment across opposite directions
- confidence: sure

## Async font or icon sizing can leave an open list detached from the selected value
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:64 (AlignOverTrigger)
- scenario: Open an over Select while its custom font is loading and leave it open. If the loaded font changes row or heading heights, the selected label's offset within the list changes. The viewport has not resized and no React render is required for font loading, so the previously computed offset stays in use. The row moves away from the trigger.
- evidence: read
- severity: low
- fix:
- size: function
- cause: alignment measures commits and viewport events only
- confidence: likely

## Form reset while mixed leaves an old uncontrolled choice waiting to reappear
- where: packages/ui/src/components/Select/Select.tsx:188 (Select)
- scenario: Start a named uncontrolled Select blank, choose Green, set mixed=true, and reset the form while it still shows Mixed. React Aria sees null as both the displayed key and the reset target and skips the change callback. When mixed becomes false, the wrapper's saved Green returns instead of the original placeholder.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/selectKey.ts
- size: design
- cause: form reset compares the display key instead of the stored key
- confidence: sure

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

<!-- done: 8 findings, files read: 14 -->
