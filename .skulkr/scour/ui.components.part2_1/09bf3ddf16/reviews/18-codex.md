## Resolving a mixed color in live preview changes the picker commit
- where: packages/ui/src/components/ColorField/ColorField.tsx:87 (ColorField)
- scenario: A mixed selection contains two fills with different opacities. The first blue picker tick sends six-digit RGB, and the consumer previews that RGB while preserving each fill's opacity and clears mixed because their RGB now agrees. Closing the same pick now sends eight-digit RGBA using the displayed alpha, so a consumer that preserves opacity only for six-digit edits overwrites both opacities. The gesture should retain its original RGB-only intent.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: live props determine the scope of an in-progress edit
- confidence: sure

## A picker preview can cancel a real mixed-to-black edit
- where: packages/ui/src/components/ColorField/ColorField.tsx:105 (ColorField)
- scenario: An initially mixed field draws the black placeholder. The user previews red and then black, and the consumer clears mixed when previewing a common color. Closing the picker invokes onCancel because ColorChip sees placeholder=false and an RGB equal to its starting placeholder. The edit should commit black to the mixed selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: placeholder status is read at close instead of captured at gesture start
- confidence: sure

## Removing a color field during a picker preview leaves the preview active
- where: packages/ui/src/components/ColorField/ColorField.tsx:109 (ColorField)
- scenario: A fill editor sends live writes through onInput. After a picker tick, the containing inspector unmounts the field while the native picker is still active. The picker listener is removed, with neither a commit nor a restore or cancellation, so the caller can retain a live write or open preview transaction. An interrupted edit should settle the preview as the opacity slider does on unmount.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: picker lifecycle has no unmount cancellation
- confidence: sure

## The color parser comment incorrectly lists OKLCH as unsupported
- where: packages/ui/src/components/ColorField/ColorField.tsx:49 (hex8Of)
- scenario: A maintainer following the parser comment expects `oklch(0.7 0.1 250)` to display black. parseColor supports this syntax and the field displays its converted sRGB value, so the comment misstates which values require fallback.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: outdated parser support example
- confidence: sure

## ComboBox silently ignores React Aria's defaultFilter prop
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:145 (ComboBox)
- scenario: A caller supplies the inherited defaultFilter prop to match aliases such as "grey" for "Gray". With no filter prop, the wrapper spreads the caller's predicate and then replaces it with undefined, so React Aria's ordinary substring filter drops Gray. The accepted predicate should govern the match.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper filter overwrites an inherited prop
- confidence: sure

## Numeric and string option IDs collide as React keys
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:181 (ComboBox)
- scenario: A ComboBox<string | number> receives distinct options for database ID 12 and text code "12". Both children are keyed "12", so updating or reordering the results reconciles them with duplicate keys and can reuse or omit the wrong item. Each row needs a distinct React key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: key stringification discards the ID type
- confidence: sure

## The loading spinner overlaps text in right-to-left fit fields
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:115 (.fit loading input)
- scenario: In a Hebrew or Arabic toolbar, a loading fit-width combo box places the spinner at the left of its input cell because justify-self uses the inline end. The input reserves extra space on the right, leaving the spinner over the visible text when it reaches the left edge. The reserved area should follow the spinner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: physical padding paired with logical grid alignment
- confidence: sure

## The dropdown divider moves to the outside edge in right-to-left fields
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:49 (.openButton)
- scenario: In a right-to-left form, the open button comes before the input visually. Its left border then sits at the outside edge of the frame and the button has no divider against the input. The border should separate the button from the input in either writing direction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical border on a direction-sensitive control
- confidence: sure

## The initially open command palette story starts with no actions
- where: packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx:34 (Demo)
- scenario: Open the Open story directly. The palette snapshots the registry during its first render, before the sibling RegisterActions registers the four actions in an effect. The palette keeps its empty snapshot while open and displays "No matching actions." Closing and reopening reveals the commands that should have appeared at first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial snapshot precedes action registration
- confidence: sure

## Long secondary text can hide the entire command name
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:68 (.label)
- scenario: Open the palette in a narrow viewport with a disabled command whose localized reason contains a long unbroken identifier, or with an action that has several shortcut groups. The secondary spans cannot shrink and can consume the entire flex row, shrinking the ellipsized command label to zero. The user should still be able to identify the command without horizontal scrolling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: secondary text has unconstrained nonshrinking width
- confidence: sure

## A read-only color swatch still exposes an enabled native input
- where: packages/ui/src/components/ColorField/ColorField.tsx:92 (ColorField)
- scenario: A screen reader user tabs to a color field with readOnly set and no reason. The native input is still focusable and has no disabled or read-only state exposed, but activating it does nothing because ColorChip prevents the click. The accessibility state should communicate that the control cannot be edited.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: read-only state is dropped for the native swatch role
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

<!-- done: 11 findings, files read: 15 -->
