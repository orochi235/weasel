## A mixed color pick starts emitting explicit opacity when its preview clears the mixed state
- where: packages/ui/src/components/ColorField/ColorField.tsx:87 (ColorField)
- scenario: Start with two targets with different RGB and opacity. The first picker tick emits six-digit RGB, and a live preview that makes the displayed RGB uniform clears `mixed`. The next tick or close emits an eight-digit value with the displayed opacity, allowing the caller to overwrite the targets' separate opacities even though the slider never moved.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: composition reads current props instead of the pick's starting state
- confidence: sure

## Removing a color field during a native pick leaves its preview active
- where: packages/ui/src/components/ColorField/ColorField.tsx:109 (ColorField)
- scenario: A consumer previews picker input into its own state, then switches away from the inspector while the picker is open. Removing the focused input provides no picker close or blur to the component. The live color remains applied and an edit transaction opened by the caller receives neither a commit nor a cancellation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: picker draft has no unmount cancellation
- confidence: sure

## ComboBox silently discards a caller's React Aria defaultFilter
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:145 (ComboBox)
- scenario: Pass the inherited `defaultFilter` prop to match only option prefixes, omitting the kit's `filter` prop. Typing "re" still matches "Green" because the wrapper overwrites the supplied predicate with undefined and React Aria uses its built-in substring match.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper overwrites a prop it inherits
- confidence: sure

## A fit ComboBox places the loading spinner over input text in RTL
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:109 (.fit busy frame)
- scenario: Put a fit-width combo box in an Arabic interface with `dir="rtl"`, select an option whose label fills the field, and start loading. The grid puts the spinner on the input's left, but the extra padding is on the right. The option text can run beneath the spinner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: logical spinner alignment paired with physical padding
- confidence: sure

## The fit-width ComboBox story extends past narrow preview frames
- where: packages/ui/src/components/ComboBox/ComboBox.stories.module.css:5 (.rows)
- scenario: Open the FitWidth story in a 375px-wide preview. Its comparison container is still 480px wide, so the preview scrolls horizontally and the tail of the rows can fall outside the viewport.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed comparison width with no container cap
- confidence: sure

## A fit ComboBox input extends into the trigger's grid cell
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:93 (.fit input)
- scenario: Render a fit-width combo box in a host without a global border-box reset. Its text input takes 100% of its track as content width and adds horizontal padding outside that width. The input intrudes into the trigger's cell, so scrolled text or the caret can paint beneath the trigger instead of stopping at its border.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: percentage minimum width with content-box padding
- confidence: sure

## Long disabled reasons can make a command name disappear
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:81 (.reason)
- scenario: In a phone-width palette, give an action a multiword disabled reason such as "Select an unlocked layer before applying this operation". The nonshrinking reason takes its unwrapped width, so the label can shrink to zero and the row overflows horizontally. The action name and reason should remain readable together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-width row metadata takes all available space
- confidence: sure

## The CommandPalette Open story snapshots an empty registry
- where: packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx:39 (Demo)
- scenario: Load the Open story directly. The palette starts open and reads the registry during its first render. The sibling `RegisterActions` registers its actions in effects, after that snapshot. The dialog displays "No matching actions" until the reader closes and reopens it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial open precedes action registration
- confidence: sure

## A native color pick can commit after the field becomes read-only
- where: packages/ui/src/components/ColorField/ColorField.tsx:113 (ColorField)
- scenario: Open the picker and move it once. While it remains open, switch the field to `readOnly`, for example when a lock arrives from another editor. Further input is refused, but closing the picker still passes the held draft to the field's unconditional `onChange`, writing a color after the lock took effect.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: picker close ignores the current hold state
- confidence: sure

## Files read

packages/ui/src/components/ColorField/ColorField.tsx
packages/ui/src/components/ColorField/index.ts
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
packages/ui/src/components/ComboBox/index.ts
packages/ui/src/components/CommandPalette/CommandPalette.module.css
packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx

<!-- done: 9 findings, files read: 15 -->
