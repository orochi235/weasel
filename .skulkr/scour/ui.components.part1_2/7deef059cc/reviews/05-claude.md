## A ColorField held disabled for a reason draws as enabled: `.color` dims only on `:disabled`
- where: packages/ui/src/components/ColorField/ColorField.module.css:26 (.color:disabled)
- scenario: `<ColorField disabled disabledReason="Locked by the theme" …/>` → `useNativeHold` (packages/ui/src/components/Disabled/nativeHold.ts:39) gives a reachable hold `aria-disabled="true"` + `data-disabled` and no native `disabled`, so the chip keeps full opacity, no disabled filter and a pointer cursor while every pick is refused. Checkbox's skin covers this (`box.module.css`: `:is(:disabled, [aria-disabled='true'])`); the color chip should too (and skip the pointer cursor).
- evidence: read
- severity: medium
- size: line
- cause: selector misses aria-disabled hold
- confidence: sure

## A programmatic Callout inside another trigger's overlay closes that outer overlay from its close button
- where: packages/ui/src/components/Callout/Callout.tsx:207 (CalloutDialog), packages/ui/src/components/Callout/useEscapeDismissal.ts:37
- scenario: a `<Callout open onOpenChange anchorRect={…}>` (or `triggerRef`) rendered inside the content of a React Aria `DialogTrigger`/`MenuTrigger` (e.g. a tip callout inside a settings dialog). `useEscapeDismissal` reads the *outer* trigger's `OverlayTriggerStateContext`, wraps it as `watched`, and provides it around the Popover; the Popover itself uses local state because `isOpen` is set. The close button's `onClose` calls `close()` first, which in `CalloutDialog` (non-modal: `trigger?.close()`) or RACDialog's render prop (modal) resolves to that outer state, so pressing "Close callout" dismisses the enclosing dialog/menu as well as the callout. The code's own comment assumes `close()` is a no-op in triggerRef/anchorRect modes, which holds only when no trigger is above. Fix: only use the context state when the popover is in composed mode (no `isOpen`/`defaultOpen`/`triggerRef`/`anchorRect`), e.g. provide `null` otherwise.
- evidence: read (RAC's Popover not installed in this tree; that it does not re-provide the context to its children is from memory of its source)
- severity: medium
- size: function
- cause: composed-mode detection by context presence
- confidence: likely

## CheckboxGroup's items each take the surrounding Field's description and error, repeating them on every box
- where: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:58 (CheckboxGroup)
- scenario: `<Field label="Overlays" description="Shown while editing" error="Pick one"><CheckboxGroup items={…}/></Field>` → the group div takes the field's name, description and error, and each `Checkbox`/`Switch` inside also calls `useFieldControl`, which (labeled or not) adds the field's `describedBy` and `aria-invalid` (fieldSemantics.tsx:89–91). A screen reader reads the description and error on the group and again on every item, and every box is drawn red as invalid. `fieldSemantics` says a control made of several sets `FieldScope value={null}` around its parts; CheckboxGroup doesn't.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx
- size: line
- cause: missing FieldScope null around items
- confidence: sure

## CodeBlock re-adds `literal-property` to TypeScript/TSX, which Prism removes on purpose; its comment misstates why
- where: packages/ui/src/components/CodeBlock/CodeBlock.tsx:24 (module-level grammar patch)
- scenario: the bundled Prism (prism-react-renderer 2.4.1, `dist/index.mjs`) already has `literal-property` in javascript/jsx (so the loop skips them), and its typescript and tsx grammars `delete …['literal-property']` deliberately, since in TS the rule catches annotations. The patch puts it back on ts/tsx, so `function f(a: number, b: string)` colors `b` as a property and leaves `a` plain, and `(x: A, y: B) =>` likewise. The comment ("predates its literal-property rule") is wrong about the cause.
- evidence: read
- severity: low
- size: function
- cause: misdiagnosed upstream grammar
- confidence: sure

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
packages/ui/src/components/ColorField/ColorChip.tsx
packages/ui/src/components/ColorField/ColorField.module.css
packages/ui/src/components/ColorField/ColorField.stories.tsx

<!-- done: 4 findings, files read: 27 -->
