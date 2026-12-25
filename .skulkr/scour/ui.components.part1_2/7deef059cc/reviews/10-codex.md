## A read-only checkbox still participates in native required validation
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:102 (Checkbox)
- scenario: A form renders a required unchecked checkbox while its value is read-only. The component refuses every attempted change, but required still blocks submission, leaving the user unable to satisfy the constraint.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: required and held states are applied independently
- confidence: sure

## Native form reset can leave Checkbox's state out of sync with its input
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:80 (Checkbox)
- scenario: Mount a named checkbox with defaultSelected false inside a form, check it, then press the form's reset button. The browser can restore the input's initial unchecked state without a change event. The component retains true in its state and can put the check back on its next render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native reset bypasses the controlled input's state update
- confidence: likely

## A disabled checkbox with a reason can block submission of a required field
- where: packages/ui/src/components/Checkbox/Checkbox.tsx:102 (Checkbox)
- scenario: An unchecked required checkbox has disabled set. Adding a disabledReason keeps it focusable by replacing native disabled with aria-disabled. It now fails native required validation even though the component still rejects all edits. The same disabled field without a reason is excluded from validation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tooltip reachability changes native validation eligibility
- confidence: sure

## A comment before a default key makes it look like a keyword
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:39 (Prism grammar registration)
- scenario: Highlight `const opts = { /* initial setting */ default: true };` as TypeScript. The comment between the opening brace and default prevents the property rule from matching, so the key takes the keyword color.
- evidence: read
- severity: low
- fix:
- size: function
- cause: property detection assumes only whitespace between the delimiter and key
- confidence: sure

## A canceled color pick can swallow the first tick of the next pick
- where: packages/ui/src/components/ColorField/ColorChip.tsx:72 (ColorChip)
- scenario: Start a pick, change the chip to read-only so useControlEdits cancels the edit, and re-enable before a native change or blur is delivered. The chip still holds the closed Edit in pick.current. The next input updates that closed edit and sends no preview, and closing a pick with only that input sends no commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation closes the edit without clearing the pick ref
- confidence: sure

## Forced-colors mode can hide focus on the color swatch
- where: packages/ui/src/components/ColorField/ColorField.module.css:32 (.color:focus-visible)
- scenario: Tab to the swatch in a forced-colors theme. Forced colors remove the box shadow and remap the border color, while the swatch explicitly supplies a transparent outline. The swatch can look the same focused and unfocused.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus indication relies on colors overridden by forced-colors mode
- confidence: likely

## Files read

packages/ui/src/components/Callout/Callout.tsx
packages/ui/src/components/Callout/CalloutBody.tsx
packages/ui/src/components/Callout/index.ts
packages/ui/src/components/Callout/useEscapeDismissal.ts
packages/ui/src/components/Caret.tsx
packages/ui/src/components/Checkbox/Checkbox.module.css
packages/ui/src/components/Checkbox/Checkbox.stories.tsx
packages/ui/src/components/Checkbox/Checkbox.tsx
packages/ui/src/components/Checkbox/box.module.css
packages/ui/src/components/Checkbox/index.ts
packages/ui/src/components/CheckboxGroup/CheckboxGroup.module.css
packages/ui/src/components/CheckboxGroup/CheckboxGroup.stories.tsx
packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx
packages/ui/src/components/CheckboxGroup/index.ts
packages/ui/src/components/Code/Code.module.css
packages/ui/src/components/Code/Code.stories.module.css
packages/ui/src/components/Code/Code.stories.tsx
packages/ui/src/components/Code/Code.tsx
packages/ui/src/components/Code/index.ts
packages/ui/src/components/Code/variantIcons.ts
packages/ui/src/components/CodeBlock/CodeBlock.module.css
packages/ui/src/components/CodeBlock/CodeBlock.stories.tsx
packages/ui/src/components/CodeBlock/CodeBlock.tsx
packages/ui/src/components/CodeBlock/index.ts
packages/ui/src/components/ColorField/ClearColor.tsx
packages/ui/src/components/ColorField/ColorChip.tsx
packages/ui/src/components/ColorField/ColorField.module.css
packages/ui/src/components/ColorField/ColorField.stories.tsx
packages/ui/src/components/ColorField/ColorField.tsx

<!-- done: 6 findings, files read: 29 -->
